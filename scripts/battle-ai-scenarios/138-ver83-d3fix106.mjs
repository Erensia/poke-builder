// 8.3 D3-fix-106 — 거대해머 연속 금지는 "직전 기술" 기준, 비장의무기의 사용 기록은 "고른 기술"·교체 시 초기화.
// 설계 `8.3-D3-fix106-거대해머비장의무기설계.md` §2, 장면은 검수 §1(Showdown 965a535 실측).
export default async function ({ server, mon, battle, pts, check, ev, ai }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const bs = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rules = await server.ssrLoadModule("/src/components/battleLog/battleRules.ts");
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const TINK = (moves, item = null) => mon("두드리짱", moves, "마이페이스", item, pts());
  const LAX = (moves) => mon("잠만보", moves, "두꺼운지방", null, pts());
  const KLEF = (moves) => mon("클레피", moves, "짓궂은마음", null, pts());
  const CORV = () => mon("아머까오", ["칼춤"], "통찰", null, pts());

  // 행동: 기술 이름 | "발버둥" | 교체할 슬롯 번호. 매 턴 HP를 되채운다.
  const game = (aMons, bMons, prep = {}) => {
    let st = battle(aMons, bMons);
    if (prep.sleep) st.a.status = { condition: "sleep", turnsElapsed: 2 };
    const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: v === "발버둥" ? bs.STRUGGLE_MOVE : data.getMove(v) });
    const view = () => {
      const r = rules.battleRules(st, { a: aMons.map((m) => m.slot), b: bMons.map((m) => m.slot) });
      return { ui: r.isStruggling("a") ? "발버둥" : r.selectableMoveIds("a").join("/"), ai: ev.selectableMoves(st, st.a, st.b).map((m) => m.id).join("/") };
    };
    const turn = (a, b) => {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, act(a), act(b), () => 0.999);
      st = o.nextState;
      st.a.currentHp = st.a.maxHp; st.b.currentHp = st.b.maxHp;
      const x = o.result.actions.find((v) => v.actor === "a");
      return x ? { move: x.move.id, blocked: x.blockedReason ?? null } : null;
    };
    return { turn, view, get st() { return st; } };
  };
  const OK = (move) => ({ move, blocked: null });
  const FAIL = (move) => ({ move, blocked: "usageCondition" });
  const hammer = () => game([TINK(["거대해머", "칼춤"]), LAX(["칼춤"])], [KLEF(["칼춤", "앙코르"])]);

  let g = hammer();
  g.turn("거대해머", "칼춤");
  const view1 = g.view();
  eq("D3-fix106 1: 거대해머 연속은 2·3번째 모두 실패, 화면·AI 후보에서 제외", [view1, g.turn("거대해머", "칼춤"), g.turn("거대해머", "칼춤")], [{ ui: "칼춤", ai: "칼춤" }, FAIL("거대해머"), FAIL("거대해머")]);
  g = hammer();
  g.turn("거대해머", "칼춤"); g.turn("칼춤", "칼춤");
  eq("D3-fix106 1b: 사이에 다른 기술을 쓰면 성공", g.turn("거대해머", "칼춤"), OK("거대해머"));

  g = game([TINK(["잠꼬대", "거대해머"])], [KLEF(["칼춤"])], { sleep: true });
  g.turn("잠꼬대", "칼춤");
  eq("D3-fix106 2: 잠꼬대로 부른 거대해머는 잠그지 않는다", g.turn("거대해머", "칼춤"), OK("거대해머"));

  g = game([TINK(["거대해머", "칼춤"])], [KLEF(["칼춤"]), KLEF(["속이기", "칼춤"])]);
  g.turn("거대해머", 1); g.turn("칼춤", "속이기");
  eq("D3-fix106 3: 행동을 못 한 턴이 끼어도 직전 기술은 거대해머", g.turn("거대해머", "칼춤"), FAIL("거대해머"));

  g = hammer();
  g.turn("거대해머", "칼춤");
  eq("D3-fix106 4: 같은 턴에 앙코르가 강제하면 나간다", g.turn("칼춤", "앙코르"), OK("거대해머"));
  eq("D3-fix106 4b: 다음 턴은 화면·AI 모두 발버둥", g.view(), { ui: "발버둥", ai: "" });
  g.turn("발버둥", "칼춤");
  eq("D3-fix106 4b: 발버둥 뒤 거대해머는 성공", g.turn("거대해머", "칼춤"), OK("거대해머"));
  g = hammer();
  g.turn("거대해머", "칼춤"); g.turn("칼춤", "앙코르");
  eq("D3-fix106 S-b: 턴 시작부터 앙코르면 직접 넘겨도 실패", g.turn("거대해머", "칼춤"), FAIL("거대해머"));

  g = hammer();
  g.turn("거대해머", "칼춤"); g.turn(1, "칼춤"); g.turn(0, "칼춤");
  eq("D3-fix106 5: 교체 후 복귀하면 성공", g.turn("거대해머", "칼춤"), OK("거대해머"));

  const lastResort = (moves, plan, prep) => {
    const x = game([LAX(moves), LAX(["칼춤"])], [CORV()], prep);
    for (const a of plan) x.turn(a, "칼춤");
    return x.turn("비장의무기", "칼춤");
  };
  eq("D3-fix106 6: 잠꼬대가 부른 기술은 사용이 아니다", lastResort(["비장의무기", "잠꼬대", "하이퍼보이스"], ["잠꼬대"], { sleep: true }), FAIL("비장의무기"));
  eq("D3-fix106 6b: 부른 잠꼬대는 사용으로 남고, 뒤에 직접 쓰면 성공", lastResort(["비장의무기", "잠꼬대", "하이퍼보이스"], ["잠꼬대", "하이퍼보이스"], { sleep: true }), OK("비장의무기"));
  eq("D3-fix106 7: 기습 실패도 사용으로 친다", lastResort(["비장의무기", "기습"], ["기습"]), OK("비장의무기"));
  eq("D3-fix106 8: 교체하면 사용 기록이 지워진다", lastResort(["비장의무기", "하이퍼보이스"], ["하이퍼보이스", 1, 0]), FAIL("비장의무기"));
  eq("D3-fix106 9: 기술이 비장의무기 하나면 실패", lastResort(["비장의무기"], []), FAIL("비장의무기"));
  eq("D3-fix106 대조: 다른 기술을 모두 쓴 뒤에는 성공", lastResort(["비장의무기", "하이퍼보이스"], ["하이퍼보이스"]), OK("비장의무기"));

  g = game([TINK(["거대해머", "칼춤"], "구애스카프")], [KLEF(["칼춤"])]);
  g.turn("거대해머", "칼춤");
  eq("D3-fix106 10: 구애로 고정된 거대해머 다음 턴은 발버둥", g.view().ui, "발버둥");

  // S-a: 고를 수는 있지만 실패하는 기술만 남으면 AI는 그 기술을 낸다(예비 없음)
  const pick = (A, prep) => {
    const x = game([A], [CORV()]);
    prep?.(x);
    return ai.chooseAiAction(x.st, "a", 0.5).action.move?.id;
  };
  eq("D3-fix106 S-a: 깨어 있는 잠꼬대만 있으면 잠꼬대", pick(LAX(["잠꼬대"])), "잠꼬대");
  eq("D3-fix106 S-a: 비장의무기 하나면 발버둥(8.5 B7, bbd68c4f)", pick(LAX(["비장의무기"])), bs.STRUGGLE_MOVE.id);
  eq("D3-fix106 S-a 대조: 연속 금지 거대해머만 남으면 발버둥", pick(TINK(["거대해머"]), (x) => x.turn("거대해머", "칼춤")), bs.STRUGGLE_MOVE.id);
}
