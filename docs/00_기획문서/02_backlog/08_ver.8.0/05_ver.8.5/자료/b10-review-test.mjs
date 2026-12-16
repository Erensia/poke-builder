// 8.5 B10 검수 추가 시험 — scripts/battle-ai-scenarios/162-ver85-b10.mjs에 합쳐 쓴다. 기대값은 Showdown bbd68c4f 실행 결과(b10-review-scenes.mjs).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B10 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const FP = "힘껏펀치";
  // [막힌 이유(없으면 null), 남은 PP, 안내 줄] — turns = [[a 기술, b 기술], …], 마지막 턴 기준
  const play = (turns, { sp = "루카리오", ab = "불굴의마음", item = null, bItem = null, bMoves = [], aMoves = [FP, "칼춤"], bAb = "짓궂은마음", sub, low, set } = {}) => {
    const bench = () => mon("잠만보", ["칼춤"], "먹보", null, pts());
    let st = battle([mon(sp, aMoves, ab, item, pts()), bench()], [mon("엘풍", [...bMoves, "칼춤"], bAb, bItem, pts()), bench()]);
    st.a.accuracyStages.accuracy = st.b.accuracyStages.accuracy = 6;
    if (sub) st.a.substituteHp = sub; set?.(st);
    let o, first;
    for (const [x, y] of turns) {
      o = rt.runTurn(st, { kind: "move", move: data.getMove(x) }, { kind: "move", move: data.getMove(y) }, () => (low ? 0 : 0.999));
      first = o.result ?? o.partialResult;
      for (let i = 0; i < 3 && o.awaitingSelfSwitch; i++) o = rt.resumeTurn(o._ctx, 1);
      st = o.nextState;
    }
    const a = st.sideA.party[0], act = o.result.actions.find((z) => z.actor === "a");
    return { st, a, act, r: [act?.blockedReason ?? null, a.remainingPp[FP]], ann: first.turnStartAnnouncements };
  };
  // 필수 정정 R1
  guard("R1 일루전이면 위장한 이름으로 안내(정체가 드러나지 않음)", ["잠만보는 정신을 집중하고 있다!"], () => play([[FP, "칼춤"]], { sp: "히스이조로아크", ab: "일루전" }).ann);
  // 권고 R2
  guard("R2 둘 다 힘껏펀치: 빠른 쪽부터 안내, 느린 쪽이 실패", [["엘풍", "루카리오"], "focusLost"], () => { const p = play([[FP, FP]], { bMoves: [FP] }); return [p.ann.map((s) => s.replace(/[은는] .*/, "")), p.r[0]]; });
  // 맞는 경로
  guard("H1 유턴에 맞으면 상대가 교체된 뒤에도 실패", ["focusLost", 20], () => play([[FP, "유턴"]], { bMoves: ["유턴"] }).r);
  guard("H2 고정 피해도 실패", ["focusLost", 20], () => play([[FP, "지구던지기"]], { bMoves: ["지구던지기"] }).r);
  guard("H3 연속기가 대타를 깨고 본체에 닿으면 실패", ["focusLost", 20], () => play([[FP, "트리플악셀"]], { bMoves: ["트리플악셀"], sub: 5 }).r);
  guard("H4 소리 기술은 대타를 통과해 실패", ["focusLost", 20], () => play([[FP, "하이퍼보이스"]], { bMoves: ["하이퍼보이스"], sub: 60 }).r);
  guard("H5 상대가 반동으로 쓰러져도 '집중' 실패", ["focusLost", 20], () => play([[FP, "이판사판태클"]], { bMoves: ["이판사판태클"], set: (s) => { s.b.currentHp = 1; } }).r);
  guard("N1 축전으로 흡수하면 유지", [null, 19], () => play([[FP, "볼부비부비"]], { sp: "빠르모트", ab: "축전", bMoves: ["볼부비부비"] }).r);
  guard("N2 실패한 죽기살기면 유지", [null, 19], () => play([[FP, "죽기살기"]], { bMoves: ["죽기살기"], set: (s) => { s.a.currentHp = 60; } }).r);
  // 풀죽음을 거는 나머지 두 경로
  guard("F1 왕의징표석: 풀죽음 없이 집중 실패", ["focusLost", 0], () => { const p = play([[FP, "지구던지기"]], { bMoves: ["지구던지기"], bItem: "왕의징표석", low: 1 }); return [p.r[0], p.a.stages.spe]; });
  guard("F2 내던지기(왕의징표석): 풀죽음 없이 집중 실패", ["focusLost", 0], () => { const p = play([[FP, "내던지기"]], { bMoves: ["내던지기"], bItem: "왕의징표석" }); return [p.r[0], p.a.stages.spe]; });
  guard("F3 (대조) 다른 기술을 골랐으면 속이기에 풀죽고 불굴의마음 +1", ["flinch", 1], () => { const p = play([["칼춤", "속이기"]], { bMoves: ["속이기"] }); return [p.r[0], p.a.stages.spe]; });
  // 순서와 기록
  guard("O1 마비로 못 움직인 턴은 마비가 먼저", ["status", 20], () => play([[FP, "지구던지기"]], { bMoves: ["지구던지기"], low: 1, set: (s) => { s.a.status = { condition: "paralysis", turnsElapsed: 0, isRestSleep: false }; } }).r);
  guard("M1 실패하면 구애스카프에 잠기지 않음", undefined, () => play([[FP, "누르기"]], { bMoves: ["누르기"], item: "구애스카프" }).a.choiceLockedMoveId);
  guard("M2 실패한 힘껏펀치는 쓴 것으로 치지 않음(비장의무기)", "usageCondition", () => play([[FP, "누르기"], ["비장의무기", "칼춤"]], { aMoves: [FP, "비장의무기"], bMoves: ["누르기"] }).act.blockedReason);
  guard("M3 실패한 다음 턴은 다시 나감", [null, 19], () => play([[FP, "누르기"], [FP, "칼춤"]], { bMoves: ["누르기"] }).r);
}
