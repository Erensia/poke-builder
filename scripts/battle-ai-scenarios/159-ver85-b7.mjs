// 8.5 B7 비장의무기: 다른 기술을 다 쓰기 전에는 고를 수 없고, 고를 것이 없으면 발버둥이다.
// 기대 선택지는 검수의 Showdown bbd68c4f(gen9championsbssregmd) 실측. 불려 나온 비장의무기의 실패는 136·138·141이 본다.
export default async function ({ server, data, mon, battle, pts, check, ev, ai }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const bs = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rules = await server.ssrLoadModule("/src/components/battleLog/battleRules.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const LR = "비장의무기", HV = "하이퍼보이스", SW = "칼춤";
  const LAX = (...moves) => mon("잠만보", moves, "두꺼운지방", null, pts());
  const KLEF = (move) => mon("클레피", [SW, move], "짓궂은마음", null, pts());
  const CORV = () => mon("아머까오", [SW], "통찰", null, pts());

  // 행동: 기술 이름 | 교체할 슬롯 번호. 매 턴 HP를 되채운다.
  const game = (aMons, b = CORV()) => {
    let st = battle(aMons, [b]);
    const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: data.getMove(v) });
    const rule = () => rules.battleRules(st, { a: aMons.map((m) => m.slot), b: [b.slot] });
    const sorted = (list) => list.sort().join("/") || "발버둥";
    return {
      turn(a, bm = SW) {
        st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
        st = rt.runTurn(st, act(a), act(bm), () => 0.999).nextState;
        st.a.currentHp = st.a.maxHp; st.b.currentHp = st.b.maxHp;
      },
      // [화면 선택지, AI 선택지]
      view: () => [rule().isStruggling("a") ? "발버둥" : sorted(rule().selectableMoveIds("a")), sorted(ev.choosableMoves(st, st.a, st.b).map((m) => m.id))],
      message: () => rule().moveRestrictionMessage("a", LR),
      aiMove: () => ai.chooseAiAction(st, "a", 0.5).action.move?.id,
      get st() { return st; },
    };
  };
  const both = (list) => [list, list];

  let g = game([LAX(LR, HV, SW)]);
  const first = g.view();
  g.turn(HV);
  eq("8.5 B7 1: 다른 기술을 다 쓰기 전에는 선택지에 없다(시작 / 하나만 씀)", [first, g.view()], [both("칼춤/하이퍼보이스"), both("칼춤/하이퍼보이스")]);
  g = game([LAX(LR, HV), LAX(SW)]);
  g.turn(HV);
  const open = g.view();
  g.turn(1); g.turn(0);
  eq("8.5 B7 2: 다 쓰면 열리고, 교체하고 돌아오면 다시 막힌다", [open, g.view()], [both("비장의무기/하이퍼보이스"), both("하이퍼보이스")]);
  g = game([LAX(LR)]);
  eq("8.5 B7 3: 비장의무기 하나면 발버둥(화면·AI 행동)", [g.view(), g.aiMove()], [both("발버둥"), bs.STRUGGLE_MOVE.id]);
  g = game([LAX(LR, SW)], KLEF("도발"));
  g.turn(SW, "도발");
  eq("8.5 B7 6: 남은 기술이 변화기뿐인데 도발이면 발버둥", [g.view(), g.aiMove()], [both("발버둥"), bs.STRUGGLE_MOVE.id]);
  g = game([LAX(LR, HV)], KLEF("사슬묶기"));
  g.turn(HV); g.turn(HV, "사슬묶기");
  eq("8.5 B7 7: 유일한 다른 기술이 사슬묶기여도 비장의무기는 열려 있다", g.view(), both("비장의무기"));
  g = game([LAX(LR, HV)], KLEF("앙코르"));
  g.turn(HV); g.turn(LR); g.turn(LR, "앙코르");
  eq("8.5 B7 8: 비장의무기 성공 뒤 앙코르", g.view(), both("비장의무기"));
  g = game([mon("메타몽", ["변신"], "괴짜", null, pts())], LAX(LR, HV));
  const copied = g.view();
  g.turn(HV, HV);
  eq("8.5 B7 9: 괴짜로 복사하면 처음부터 다시 센다", [copied, g.view()], [both("하이퍼보이스"), both("비장의무기/하이퍼보이스")]);
  g = game([LAX(LR, HV, SW)]);
  g.turn(HV);
  g.st.a.remainingPp[SW] = 0;
  eq("8.5 B7 10: 안 쓴 기술의 PP가 0이면 계속 막힌다", g.view(), both("하이퍼보이스"));
  g = game([LAX(LR, HV)]);
  const locked = g.message();
  g.turn(HV);
  eq("8.5 B7 11: 막힌 이유 문구 / 열리면 없음", [locked, g.message()], ["잠만보는 다른 기술을 모두 쓰기 전에는 비장의무기를 쓸 수 없다!", null]);
}
