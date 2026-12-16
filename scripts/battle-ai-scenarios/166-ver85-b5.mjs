// 8.5 B5 독폭주 — 독·맹독일 때 물리 기술 위력 2배(Showdown champions). 엔진·매치업·결정력·AI 네 경로.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B5 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const ratio = (x, y) => Math.round((x / y) * 10) / 10;

  const setup = (status, move, ability = "독폭주", foe = "잠만보") => {
    const st = battle([mon("쟝고", [move], ability, null, pts())], [mon(foe, ["칼춤"], "먹보", null, pts())]);
    st.a.accuracyStages.accuracy = 6;
    if (status) st.a.status = { condition: status, turnsElapsed: 0 };
    return st;
  };
  const dmg = (status, move, ability, foe) => {
    const st = setup(status, move, ability, foe);
    const before = st.b.currentHp;
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(move) }, { kind: "move", move: data.getMove("칼춤") }, () => 0.999);
    return before - o.nextState.sideB.party[0].currentHp;
  };
  const vs = (status, move, ability) => ratio(dmg(status, move, ability), dmg(status, move, "면역"));

  guard("1 독·맹독 물리 2배", [2, 2], () => [vs("poison", "누르기"), vs("badly-poisoned", "누르기")]);
  guard("2 상태 없음·마비·화상은 1배", [1, 1, 1], () => [vs(null, "누르기"), vs("paralysis", "누르기"), vs("burn", "누르기")]);
  guard("3 특수기·고정 데미지는 1배", [1, 1], () => [vs("poison", "파도타기"), vs("poison", "지구던지기")]);
  // 객기는 상태이상이면 위력 2배 — 독폭주 2배가 따로 곱해진다. 4배는 내림이 없는 결정력으로 잰다(피해량은 공식의 +2 때문에 4배가 안 된다)
  guard("4 독 객기: 결정력 4배, 엔진 피해도 독폭주 2배가 따로 걸림", [4, 2], () => {
    const raw = (status, ability) => me.computeSoloOffensePower(mon("쟝고", ["객기"], ability, null, pts()).slot, data.getMove("객기"), { attackerStatus: status });
    return [ratio(raw("poison", "독폭주"), raw(null, "면역")), ratio(dmg("poison", "객기", undefined, "레지락"), dmg("poison", "객기", "면역", "레지락"))];
  });

  const slot = (ability, move) => mon("쟝고", [move], ability, null, pts()).slot;
  const def = mon("잠만보", ["칼춤"], "먹보", null, pts()).slot;
  const matchup = (status, ability) => me.evaluateSlotMatchup(slot(ability, "누르기"), data.getMove("누르기"), def, { attackerStatus: status }).rawOffensePower;
  guard("5 매치업 상태 토글: 독이면 결정력 2배, 없으면 그대로", [2, 1], () => [ratio(matchup("poison", "독폭주"), matchup("poison", "면역")), ratio(matchup(null, "독폭주"), matchup(null, "면역"))]);
  guard("6 상대 없는 결정력(computeSoloOffensePower)", 2, () => ratio(
    me.computeSoloOffensePower(slot("독폭주", "누르기"), data.getMove("누르기"), { attackerStatus: "poison" }),
    me.computeSoloOffensePower(slot("면역", "누르기"), data.getMove("누르기"), { attackerStatus: "poison" })));
  guard("7 AI 예상 피해", 2, () => {
    const est = (ability) => { const st = setup("poison", "누르기", ability); return md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove("누르기")).damageFraction; };
    return ratio(est("독폭주"), est("면역"));
  });
}
