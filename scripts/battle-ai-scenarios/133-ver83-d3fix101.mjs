// 8.3 D3-fix-101 — 앙코르·사슬묶기의 실패 조건과 "직전에 고른 기술"의 기록 시점.
// 설계 `8.3-D3-fix101-앙코르실패조건설계.md` §2. 기대값은 Showdown 965a535 실측(최대 난수·급소 없음).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ai = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const la = await server.ssrLoadModule("/src/lib/battle/lockedAction.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  // a = 팬텀(빠름), b = 잠만보. plan = [a 기술 번호, b 기술 번호][]
  const run = (aMoves, bMoves, plan, p = {}) => {
    const A = mon("팬텀", aMoves, "부유", null, pts()), B = mon("잠만보", bMoves, "두꺼운지방", p.item ?? null, pts());
    let st = battle([A], [B]);
    for (const [k, v] of Object.entries(p.pp ?? {})) st.b.remainingPp[k] = v;
    if (p.last) st.b.lastMoveId = p.last;
    let acts = [];
    for (const [ai_, bi] of plan) {
      if (p.sleep) st.b.status = { condition: "sleep", turnsElapsed: 0 };
      st.a.currentHp = st.a.maxHp;
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[ai_] }, { kind: "move", move: B.moves[bi] }, () => 0.999);
      st = o.nextState;
      acts = o.result.actions;
    }
    const of = (k) => acts.find((x) => x.actor === k);
    return { st, a: of("a"), b: of("b"), enc: of("a")?.setEncoreMoveName ?? (of("a")?.encoreSetFailed ? "실패" : null), dis: of("a")?.setDisabledMoveName ?? (of("a")?.disableSetFailed ? "실패" : null) };
  };
  const SCARF = "구애스카프";

  eq("D3-fix101 1: 잠꼬대(→칼춤) 뒤 앙코르는 실패", run(["칼춤", "앙코르"], ["잠꼬대", "칼춤"], [[0, 0], [1, 0]], { sleep: true }).enc, "실패");
  eq("D3-fix101 2: 흉내쟁이(→칼춤) 뒤 앙코르는 실패", run(["칼춤", "앙코르"], ["흉내쟁이", "칼춤"], [[0, 0], [1, 1]]).enc, "실패");
  eq("D3-fix101 3: 직전 기술이 앙코르면 실패", run(["방어", "앙코르"], ["앙코르", "칼춤"], [[0, 0], [1, 1]]).enc, "실패");
  eq("D3-fix101 4: 직전 기술 PP 0이면 앙코르 실패", run(["방어", "앙코르"], ["칼춤", "깨물어부수기"], [[0, 0], [1, 1]], { pp: { 칼춤: 1 } }).enc, "실패");
  const e5 = run(["방어", "앙코르"], ["칼춤", "깨물어부수기"], [[0, 0], [1, 0]], { pp: { 칼춤: 2 } });
  eq("D3-fix101 5: 앙코르 중 PP 0이 되면 그 턴 끝에 해제", [e5.enc, e5.st.b.remainingPp["칼춤"], e5.st.b.volatile.active.encore ?? null], ["칼춤", 0, null]);

  eq("D3-fix101 6: 잠꼬대 뒤 사슬묶기는 잠꼬대를 봉인", run(["칼춤", "사슬묶기"], ["잠꼬대", "칼춤"], [[0, 0], [1, 0]], { sleep: true }).dis, "잠꼬대");
  eq("D3-fix101 7: 트집 상태에서 잠꼬대는 연속으로 못 쓴다", run(["트집", "칼춤"], ["잠꼬대", "칼춤"], [[0, 0], [1, 0]], { sleep: true }).b.moveRestrictionKind ?? null, "torment");
  eq("D3-fix101 8: 구애스카프 잠꼬대는 잠꼬대에 고정", run(["칼춤"], ["잠꼬대", "칼춤"], [[0, 0]], { sleep: true, item: SCARF }).st.b.choiceLockedMoveId, "잠꼬대");

  eq("D3-fix101 9: 메트로놈 도구 연속은 부른 기술 기준(2회)", run(["방어", "칼춤"], ["잠꼬대", "깨물어부수기"], [[1, 0], [1, 0]], { sleep: true, item: "메트로놈" }).st.b.lastMoveStreak, 2);
  eq("D3-fix101 10: 흉내쟁이는 잠꼬대가 부른 기술을 따라 한다", run(["방어", "흉내쟁이"], ["잠꼬대", "칼춤"], [[0, 0], [1, 0]], { sleep: true }).st.a.stages.atk, 2);
  eq("D3-fix101 11: 직전 기술이 발버둥이면 앙코르 실패", run(["앙코르"], ["칼춤"], [[0, 0]], { last: "발버둥" }).enc, "실패");

  const sucker = [[0, 0], [0, 1], [1, 0]];
  eq("D3-fix101 12: 기습 실패 뒤 앙코르는 기습에 건다", run(["칼춤", "앙코르"], ["칼춤", "기습"], sucker).enc, "기습");
  eq("D3-fix101 13: 구애스카프 기습 실패도 기습에 고정", run(["칼춤"], ["기습", "칼춤"], [[0, 0]], { item: SCARF }).st.b.choiceLockedMoveId, "기습");
  eq("D3-fix101 14: 솔라빔 모으는 턴 뒤 앙코르는 솔라빔에 건다", run(["칼춤", "앙코르"], ["칼춤", "솔라빔"], [[0, 0], [0, 1], [1, 1]]).enc, "솔라빔");
  eq("D3-fix101 15: 흉내쟁이 실패 뒤 앙코르는 실패", run(["칼춤", "방어", "앙코르"], ["칼춤", "흉내쟁이"], [[0, 0], [1, 1], [2, 0]]).enc, "실패");
  eq("D3-fix101 16: 직전 기술 PP 0·발버둥 뒤 사슬묶기는 실패", [
    run(["방어", "사슬묶기"], ["칼춤", "깨물어부수기"], [[0, 0], [1, 1]], { pp: { 칼춤: 1 } }).dis,
    run(["사슬묶기"], ["칼춤"], [[0, 0]], { last: "발버둥" }).dis,
  ], ["실패", "실패"]);
  const recharge = run(["암석포"], ["흉내쟁이"], [[0, 0]]);
  eq("D3-fix101 17: 흉내쟁이가 부른 암석포의 반동 턴 기술은 암석포", la.forcedLockedAction(recharge.st.b)?.move.id, "암석포");

  const ctrl = (move) => run(["방어", move], ["칼춤", "깨물어부수기"], [[0, 0], [1, 1]]);
  eq("D3-fix101 대조: PP가 남은 칼춤에는 앙코르·사슬묶기 성공", [ctrl("앙코르").enc, ctrl("사슬묶기").dis], ["칼춤", "칼춤"]);

  const aiFails = (move, last, pp) => {
    const st = battle([mon("팬텀", [move], "부유")], [mon("잠만보", ["앙코르", "칼춤"], "두꺼운지방")]);
    st.b.lastMoveId = last;
    if (pp !== undefined) st.b.remainingPp[last] = pp;
    return ai.effectMoveFails(st, "a", data.getMove(move));
  };
  eq("D3-fix101 AI: 앙코르(직전 앙코르·PP 0)·사슬묶기(PP 0)는 실패로 본다", [aiFails("앙코르", "앙코르"), aiFails("앙코르", "칼춤", 0), aiFails("사슬묶기", "칼춤", 0), aiFails("앙코르", "칼춤")], [true, true, true, false]);
}
