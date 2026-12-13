// 8.3 D3-fix-98 (S8·S12, 검수 R1~R5) 원격의 접촉 제거(잠꼬대·평가기·AI), 부른 기술의 송전·오라휠 타입, 매직가드 × 해감액(씨뿌리기·AI).
// 설계 `8.3-D3-fix98-원격매직가드설계.md` §2. 기대값은 Showdown 965a535 실측(자료/fix98-검수/fix98-review-run.mjs, 전 능력 포인트 0·최대 난수).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const tr = await server.ssrLoadModule("/src/lib/battle/ai/turnRates.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const P0 = pts();
  const rnd = () => 0.999;
  const mk = ([sp, ab, moves, item]) => mon(sp, moves, ab, item ?? null, P0);
  const BENCH = ["나무킹", "먹보", ["칼춤"]];
  // plan: [a, b] — 숫자 = 기술 번호, "s" = 교체, "m0" = 메가진화 + 기술 0. 반환 = 마지막 턴의 [b 손실, a 손실]
  const run = (a, b, plan = [[0, 0]], { sleep, hangry, bBench = BENCH } = {}) => {
    const A = [a, BENCH].map(mk), B = [b, bBench].map(mk);
    let st = battle(A, B);
    if (sleep) st.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true };
    if (hangry) st.a.hungerMode = "hangry";
    let lost;
    for (const [ac, bc] of plan) {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const act = (c, side, list) => c === "s" ? { kind: "switch", toIndex: side.activeIndex === 0 ? 1 : 0 }
        : { kind: "move", move: list[side.activeIndex].moves[typeof c === "string" ? +c.slice(1) : c], ...(typeof c === "string" ? { mega: true } : {}) };
      const a0 = st.a.currentHp, b0 = st.b.currentHp, idx = st.sideB.activeIndex;
      st = rt.runTurn(st, act(ac, st.sideA, A), act(bc, st.sideB, B), rnd).nextState;
      lost = [st.sideB.activeIndex === idx ? b0 - st.b.currentHp : st.b.maxHp - st.b.currentHp, a0 - st.a.currentHp];
    }
    return lost;
  };
  const D = (ab, moves = ["리프블레이드"]) => ["모크나이퍼", ab, moves];
  const TALK = (ab) => D(ab, ["잠꼬대", "리프블레이드"]);
  const FLUFFY = ["묘두기", "복슬복슬", ["칼춤"]];
  const LUCA = ["루카리오", "정의의마음", ["칼춤"], "루카리오나이트Z"];

  eq("D3-fix98 1: 원격 직접 vs 복슬복슬 / 심록 대조", [run(D("원격"), FLUFFY)[0], run(D("심록"), FLUFFY)[0]], [64, 32]);
  eq("D3-fix98 2: 원격 잠꼬대 → 리프블레이드 vs 복슬복슬·파동의방호(메가Z)",
    [run(TALK("원격"), FLUFFY, [[0, 0]], { sleep: true })[0], run(TALK("원격"), LUCA, [[0, "m0"]], { sleep: true })[0]], [64, 42]);
  eq("D3-fix98 3: 원격 잠꼬대는 울퉁불퉁멧·까칠한피부·니들가드 반동이 없다", [
    run(TALK("원격"), ["잠만보", "먹보", ["칼춤"], "울퉁불퉁멧"], [[0, 0]], { sleep: true })[1],
    run(TALK("원격"), ["샤크니아", "까칠한피부", ["칼춤"]], [[0, 0]], { sleep: true })[1],
    run(TALK("원격"), ["잠만보", "먹보", ["니들가드"]], [[0, 0]], { sleep: true })[1],
  ], [0, 0, 0]);

  const slot = (sp, ability, item = null) => ({ pokemonId: sp, ability, item, nature: null, points: P0, moves: [null, null, null, null] });
  const evalMax = (def) => {
    const r = me.evaluateSlotMatchup(slot("모크나이퍼", "원격"), data.getMove("리프블레이드"), def, { skipVerdict: true });
    return Math.max(...df.damageRollTotals(r.damageParts, r.defenseStat));
  };
  eq("D3-fix98 4: 평가기 = 엔진(원격 vs 복슬복슬·파동의방호)", [evalMax(slot("묘두기", "복슬복슬")), evalMax(slot("루카리오", "파동의방호", "루카리오나이트Z"))], [64, 42]);

  const est = (a, b, move) => {
    const st = battle([mk(a)], [mk(b)]);
    return md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove(move)).selfHpRate;
  };
  eq("D3-fix98 5: AI 접촉 반동 — 원격 vs 울퉁불퉁멧·까칠한피부는 0", [
    est(D("원격"), ["잠만보", "먹보", ["칼춤"], "울퉁불퉁멧"], "리프블레이드"), est(D("원격"), ["샤크니아", "까칠한피부", ["칼춤"]], "리프블레이드"),
  ].map((v) => Math.abs(v ?? 0)), [0, 0]);

  const FAIRY = (ab, moves = ["씨뿌리기"]) => ["픽시", ab, moves];
  const OOZE = ["꿀꺽몬", "해감액", ["칼춤"]];
  eq("D3-fix98 6: 씨뿌리기 × 해감액 — 매직가드는 손실 0, 다른 특성은 21", [run(FAIRY("매직가드"), OOZE)[1], run(FAIRY("헤롱헤롱바디"), OOZE)[1]], [0, 21]);
  eq("D3-fix98 6b: 매직가드 흉내쟁이 → 씨뿌리기(교체해 온 해감액)도 손실 0",
    run(FAIRY("매직가드", ["칼춤", "흉내쟁이"]), ["잠만보", "먹보", ["씨뿌리기"]], [[0, 0], [1, "s"]], { bBench: OOZE })[1], 0);
  eq("D3-fix98 7: AI 흡수기 × 해감액 — 매직가드 0 / 아니면 손해",
    [Math.abs(est(FAIRY("매직가드", ["드레인키스"]), OOZE, "드레인키스") ?? 0), est(FAIRY("헤롱헤롱바디", ["드레인키스"]), OOZE, "드레인키스") > 0], [0, true]);
  const seeded = battle([mk(FAIRY("매직가드"))], [mk(OOZE)]);
  seeded.a.accuracyStages.accuracy = 6;
  const after = rt.runTurn(seeded, { kind: "move", move: data.getMove("씨뿌리기") }, { kind: "move", move: data.getMove("칼춤") }, rnd).nextState;
  eq("D3-fix98 8: AI 씨뿌리기 잔여 — 매직가드가 뿌린 해감액은 피해로 세지 않는다", tr.turnsToKo(0, after.b, after.a) === Infinity, true);

  const MORPEKO = (moves) => ["모르페코", "꼬르륵스위치", moves];
  eq("D3-fix98 9: 배고픈 모양 잠꼬대 → 오라휠도 악 타입(직접 사용과 같음)", [
    run(MORPEKO(["오라휠"]), FLUFFY, [[0, 0]], { hangry: true })[0], run(MORPEKO(["잠꼬대", "오라휠"]), FLUFFY, [[0, 0]], { sleep: true, hangry: true })[0],
  ], [144, 144]);
  eq("D3-fix98 10: 송전 맞은 뒤 잠꼬대로 부른 공격기도 전기 타입", run(TALK("심록"), ["나무킹", "먹보", ["송전"]], [[0, 0]], { sleep: true })[0], 30);
}
