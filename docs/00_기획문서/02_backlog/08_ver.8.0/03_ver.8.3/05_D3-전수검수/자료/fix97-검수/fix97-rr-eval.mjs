// fix-97 재검수 — 평가기(evaluateSlotMatchup 정수 조각, 최대 난수) vs 엔진 runTurn 한 타 피해, p=0..32. 결정력(solo) 근성 비율도 본다.
// node fix97-rr-eval.mjs <저장소>
const [ROOT] = process.argv.slice(2);
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
const sc = await server.ssrLoadModule("/src/lib/statusConditions.ts");
const ENST = { brn: "burn", psn: "poison" };
const S = [
  ["근성 화상 지진", "괴력몬", "근성", "지진", "잠만보", "먹보", "brn"],
  ["근성 독 불꽃펀치 vs 두꺼운지방", "괴력몬", "근성", "불꽃펀치", "잠만보", "두꺼운지방", "psn"],
  ["근성 화상 바디프레스", "괴력몬", "근성", "바디프레스", "잠만보", "먹보", "brn"],
  ["근성 화상 속임수", "괴력몬", "근성", "속임수", "잠만보", "먹보", "brn"],
  ["의욕 지진", "애프룡", "의욕", "지진", "잠만보", "먹보", null],
  ["의욕 냉동펀치 vs 두꺼운지방", "애프룡", "의욕", "냉동펀치", "잠만보", "두꺼운지방", null],
  ["천하장사 냉동펀치 vs 두꺼운지방", "마릴리", "천하장사", "냉동펀치", "잠만보", "두꺼운지방", null],
];
for (const [id, ap, aab, mv, dp, dab, stt] of S) {
  let mis = 0, max = 0, ex = "";
  for (let p = 0; p <= 32; p++) {
    const pts = { hp: p, atk: p, def: p, spa: p, spd: p, spe: p };
    const move = data.getMove(mv);
    const aSlot = { pokemonId: ap, moves: [mv, null, null, null], ability: aab, item: null, nature: null, points: pts };
    const dSlot = { pokemonId: dp, moves: ["칼춤", null, null, null], ability: dab, item: null, nature: null, points: pts };
    const rnd = () => 0.999;
    let st = state.createBattleState({ a: { slots: [aSlot], movesList: [[move]] }, b: { slots: [dSlot], movesList: [[data.getMove("칼춤")]] } }, rnd);
    st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
    if (stt) st.a.status = { condition: ENST[stt], turnsElapsed: 1 };
    const d0 = st.b.currentHp;
    const o = rt.runTurn(st, { kind: "move", move }, { kind: "move", move: data.getMove("칼춤") }, rnd);
    const en = d0 - o.nextState.b.currentHp;
    const opts = {
      attackerStatus: stt ? ENST[stt] : null,
      extraAttackStatMultiplier: sc.statusedAttackBoost(stt ? ENST[stt] : null, move.category, data.getAbility(aab)?.physicalAttackMultiplierWhenStatused),
      extraOffenseMultiplier: sc.statusedAttackBoost(stt ? ENST[stt] : null, move.category, data.getAbility(aab)?.physicalAttackMultiplierWhenStatused), // 기준 코드용(새 옵션을 모르면 이 값만 읽힌다)
      finalOffenseMultiplier: sc.burnDamageMultiplier(stt ? ENST[stt] : null, move.category, sc.ignoresBurnAttackPenalty(aab, move.id)),
      skipVerdict: true,
    };
    // 기준 코드는 extraAttackStatMultiplier를 모르고, 패치 코드는 extraOffenseMultiplier에 근성을 넣지 않아야 한다 — 패치 여부로 하나만 남긴다
    if (globalThis.PATCHED ??= ev.computeSoloOffensePower.toString().includes("extraAttackStatMultiplier")) delete opts.extraOffenseMultiplier; else delete opts.extraAttackStatMultiplier;
    const r = ev.evaluateSlotMatchup(aSlot, move, dSlot, opts);
    const evd = r?.damageParts ? Math.max(...df.damageRollTotals(r.damageParts, r.defenseStat)) : null;
    if (evd !== en) { mis++; max = Math.max(max, Math.abs(evd - en)); if (!ex) ex = `p${p}: 평가기 ${evd} / 엔진 ${en}`; }
  }
  console.log(`${id}\t${mis}/33\tmax ${max}\t${ex}`);
}
// 결정력(상대 없음): 근성 화상 / 상태이상 없음 비율
const slot = { pokemonId: "괴력몬", moves: ["지진", null, null, null], ability: "근성", item: null, nature: null, points: { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 0 } };
const mv = data.getMove("지진");
const g = sc.statusedAttackBoost("burn", "physical", 1.5);
const base = ev.computeSoloOffensePower(slot, mv, {});
const withG = ev.computeSoloOffensePower(slot, mv, globalThis.PATCHED ? { attackerStatus: "burn", extraAttackStatMultiplier: g } : { attackerStatus: "burn", extraOffenseMultiplier: g });
const val = (x) => (typeof x === "number" ? x : x?.value ?? x?.offensePower ?? JSON.stringify(x));
console.log(`결정력(상대 없음) 근성 화상 / 없음: ${val(withG)} / ${val(base)}`);
await server.close();
