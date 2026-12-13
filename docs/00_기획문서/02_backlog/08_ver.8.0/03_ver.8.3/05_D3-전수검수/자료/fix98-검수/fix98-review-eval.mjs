// fix-98 검수 — 평가기(evaluateSlotMatchup 정수 조각, 최대 난수) = 엔진 피해, AI 자기 HP 변화(selfHpRate)·턴 종료 잔여(turnsToKo)
// node fix98-review-eval.mjs <저장소>
const [ROOT] = process.argv.slice(2);
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
const tr = await server.ssrLoadModule("/src/lib/battle/ai/turnRates.ts");
const rnd = () => 0.999;
const slot = (id, ab, mv, item, p) => ({ pokemonId: id, moves: [...mv, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: { hp: p, atk: p, def: p, spa: p, spd: p, spe: p } });
const mk = (aSlot, dSlot) => state.createBattleState({ a: { slots: [aSlot], movesList: [aSlot.moves.filter(Boolean).map(data.getMove)] }, b: { slots: [dSlot], movesList: [dSlot.moves.filter(Boolean).map(data.getMove)] } }, rnd);

console.log("## 평가기 = 엔진 (리프블레이드, 33포인트)");
for (const [id, aab, dp, dab, ditem, dmega] of [
  ["원격 vs 복슬복슬", "원격", "묘두기", "복슬복슬", null, false],
  ["심록 vs 복슬복슬(대조)", "심록", "묘두기", "복슬복슬", null, false],
  ["원격 vs 파동의방호(메가Z, 슬롯 특성 = 파동의방호)", "원격", "루카리오", "파동의방호", "루카리오나이트Z", true],
  ["심록 vs 파동의방호(메가Z, 대조)", "심록", "루카리오", "파동의방호", "루카리오나이트Z", true],
]) {
  let mis = 0, ex = "";
  for (let p = 0; p <= 32; p++) {
    const move = data.getMove("리프블레이드");
    const aSlot = slot("모크나이퍼", aab, ["리프블레이드"], null, p), dSlot = slot(dp, dab, ["칼춤"], ditem, p);
    let st = mk(aSlot, dSlot);
    st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
    const o = rt.runTurn(st, { kind: "move", move }, { kind: "move", move: data.getMove("칼춤"), mega: dmega || undefined }, rnd);
    const en = st.b.maxHp - o.nextState.b.currentHp;
    const r = ev.evaluateSlotMatchup(aSlot, move, dSlot, { skipVerdict: true });
    const evd = r?.damageParts ? Math.max(...df.damageRollTotals(r.damageParts, r.defenseStat)) : null;
    if (evd !== en) { mis++; if (!ex) ex = `p${p}: 평가기 ${evd} / 엔진 ${en}`; }
    if (p === 0 && !ex) ex = `p0: ${evd} / ${en}`;
  }
  console.log(`${id}\t${mis}/33\t${ex}`);
}

console.log("## AI selfHpRate (한 번 쓸 때 자기 HP 변화, 최대 HP 대비)");
for (const [id, ap, aab, mv, dp, dab, ditem] of [
  ["원격 리프블레이드 vs 울퉁불퉁멧", "모크나이퍼", "원격", "리프블레이드", "잠만보", "먹보", "울퉁불퉁멧"],
  ["심록 리프블레이드 vs 울퉁불퉁멧(대조)", "모크나이퍼", "심록", "리프블레이드", "잠만보", "먹보", "울퉁불퉁멧"],
  ["원격 리프블레이드 vs 까칠한피부", "모크나이퍼", "원격", "리프블레이드", "샤크니아", "까칠한피부", null],
  ["매직가드 드레인키스 vs 해감액", "픽시", "매직가드", "드레인키스", "꿀꺽몬", "해감액", null],
  ["헤롱헤롱바디 드레인키스 vs 해감액(대조)", "픽시", "헤롱헤롱바디", "드레인키스", "꿀꺽몬", "해감액", null],
]) {
  const st = mk(slot(ap, aab, [mv], null, 16), slot(dp, dab, ["칼춤"], ditem, 16));
  const e = md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove(mv));
  console.log(`${id}\t${(e?.selfHpRate ?? NaN).toFixed(4)}`);
}

console.log("## AI turnsToKo — 씨를 뿌린 쪽(대상)의 턴 종료 잔여만(공격 0)");
for (const [id, ab] of [["매직가드 픽시가 씨 뿌림, 상대 해감액", "매직가드"], ["헤롱헤롱바디 픽시(대조)", "헤롱헤롱바디"]]) {
  let st = mk(slot("픽시", ab, ["씨뿌리기"], null, 16), slot("꿀꺽몬", "해감액", ["칼춤"], null, 16));
  st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
  st = rt.runTurn(st, { kind: "move", move: data.getMove("씨뿌리기") }, { kind: "move", move: data.getMove("칼춤") }, rnd).nextState;
  console.log(`${id}\t턴 ${tr.turnsToKo(0, st.b, st.a)}`);
}
await server.close();
