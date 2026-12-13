// 8.3 D3-fix-103 — 페인트·고스트다이브의 방어 해제, 상성 무효 기술은 대타에 닿지 않는다.
// 설계 `8.3-D3-fix103-방어해제설계.md` §3. 규칙은 Showdown 965a535 실측(검수서 §2).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  // turns = [[a 기술 번호, b 기술 번호], …]. 난수 0.999라 연속 방어는 카운터가 남아 있으면 실패한다.
  const run = (aMoves, bName, bMoves, turns, p = {}) => {
    const A = mon("잠만보", aMoves, "두꺼운지방", null, pts()), B = mon(bName, bMoves, "정신력", null, pts());
    let st = battle([A], [B]);
    if (p.ownRock) st.sideA.hazards.stealthRock = true;
    if (p.bHp) st.b.currentHp = p.bHp;
    const log = turns.map(([i, j], t) => {
      st.a.accuracyStages.accuracy = p.miss && t === 0 ? -6 : 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[i] }, { kind: "move", move: B.moves[j] }, () => 0.999);
      st = o.nextState;
      return o.result.actions.find((x) => x.actor === "a");
    });
    return { st, log };
  };
  // 첫 턴 [해제한 방어, 피해 있음] + 다음 턴 방어 성공(= 후속 악의파동 피해 0)
  const feint = (guard, bName = "후딘", p, follow = guard) => {
    const { log } = run(["페인트", "악의파동"], bName, [guard, follow], [[0, 0], [1, 1]], p);
    return [log[0].brokeProtectMoveName ?? null, log[0].damage > 0, log[1].damage === 0];
  };
  eq("D3-fix103 1: 페인트 → 방어·킹실드 해제, 다음 턴 성공", [feint("방어"), feint("킹실드")], [["방어", true, true], ["킹실드", true, true]]);
  eq("D3-fix103 2: 페인트 → 패스트가드 해제", feint("패스트가드", "후딘", {}, "방어"), ["패스트가드", true, true]);
  const endured = run(["페인트", "악의파동"], "후딘", ["버티기", "방어"], [[0, 0]], { bHp: 5 });
  eq("D3-fix103 3: 버티기는 남는다(HP 1, 카운터 유지)", [endured.st.b.currentHp, feint("버티기", "후딘", {}, "방어")], [1, [null, true, false]]);
  eq("D3-fix103 4: 빗나가면 해제 없음", feint("방어", "후딘", { miss: true }), [null, false, false]);
  eq("D3-fix103 5: 고스트의 방어(노말 무효)는 해제 없음", feint("방어", "팬텀"), [null, false, false]);
  const dive = (guard, bName = "밀로틱", follow = guard) => {
    const { st, log } = run(["고스트다이브", "악의파동"], bName, ["칼춤", guard, follow], [[0, 0], [0, 1], [1, 2]]);
    return [log[1].brokeProtectMoveName ?? null, log[1].damage > 0, log[2].damage === 0, st.a.stages.atk];
  };
  eq("D3-fix103 6: 고스트다이브 → 방어·패스트가드·킹실드 해제", [dive("방어"), dive("패스트가드", "밀로틱", "방어"), dive("킹실드")],
    [["방어", true, true, 0], ["패스트가드", true, true, 0], ["킹실드", true, true, 0]]);
  eq("D3-fix103 7: 고스트다이브 → 노말의 방어는 해제 없음", dive("방어", "잠만보").slice(0, 3), [null, false, false]);
  const sub = (move, bName) => run([move], bName, ["대타출동"], [[0, 0]], { ownRock: true });
  const spin = (bName) => {
    const { st, log } = sub("고속스핀", bName);
    return [st.a.stages.spe, st.sideA.hazards.stealthRock, !!log[0].hitSubstitute, log[0].blockedBySubstituteMoveName ?? null];
  };
  eq("D3-fix103 8: 대타를 둔 고스트에게 고속스핀은 무효 / 대조 노말은 대타를 맞힌다", [spin("팬텀"), spin("잠만보")], [[0, true, false, null], [1, false, true, null]]);
  eq("D3-fix103 9: 대타를 둔 고스트에게 무릎차기 — 반동", sub("무릎차기", "팬텀").log[0].crashDamage > 0, true);
  // 난수 0 = 급소. 상성 무효면 대타 유무와 상관없이 분노의경혈이 발동하지 않는다.
  const anger = (guardMove) => {
    const A = mon("잠만보", ["파괴광선"], "두꺼운지방", null, pts()), B = mon("팬텀", [guardMove], "분노의경혈", null, pts());
    return rt.runTurn(battle([A], [B]), { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0).nextState.b.stages.atk;
  };
  eq("D3-fix103 10: 무효 급소는 분노의경혈을 부르지 않는다(대타·본체)", [anger("대타출동"), anger("칼춤") <= 2], [0, true]);
  eq("D3-fix103 대조: 방어 없으면 해제 기록 없음", run(["페인트"], "후딘", ["칼춤"], [[0, 0]]).log[0].brokeProtectMoveName ?? null, null);
}
