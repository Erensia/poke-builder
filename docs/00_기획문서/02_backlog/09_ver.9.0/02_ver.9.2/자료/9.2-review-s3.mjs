// 9.2 검수: 샘플 실제 배분으로 역산이 정답을 남기는 비율·범위 폭. 사용: cd <저장소> && node <경로>/9.2-review-s3.mjs [시행 수]
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const root = process.cwd(), T = Number(process.argv[2] ?? 200);
const { createServer } = await import(pathToFileURL(createRequire(root + "/package.json").resolve("vite")).href);
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const L = (p) => server.ssrLoadModule(p);
const data = await L("/src/lib/data.ts"), D = await L("/src/lib/defenseInference.ts"), A = await L("/src/lib/attackInference.ts"), ev = await L("/src/lib/matchupEvaluator.ts"), S = await L("/src/lib/statCalculator.ts"), P = await L("/src/lib/pokemonForm.ts"), F = await L("/src/lib/damageFormula.ts");
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32), pick = (a) => a[Math.floor(rnd() * a.length)];
const presets = createRequire(root + "/x.js")("./src/data/samplePartyPresets.json");
const uniq = new Map(); for (const s of presets.flatMap((p) => p.slots)) uniq.set(s.pokemonId + JSON.stringify(s.points) + s.nature, { ...s, activeMegaForm: undefined, item: /나이트[XYZ]?$/.test(s.item ?? "") ? null : s.item });
const pool = [...uniq.values()];
const real = (s) => S.computeRealStats(P.getEffectiveForm(data.getPokemon(s.pokemonId), s).baseStats, s.points, s.nature);
const plain = (m) => m && m.category && m.category !== "status" && m.power > 0 && !D.multiHitRange(m) && !m.usesTargetAttackStat && !m.offensiveStatOverride && !m.userHpScaledPower && !m.dynamicCategoryByHigherDamage && !m.alwaysCrit && !m.conditionalDoublePower && !m.powerPerFaintedAlly && !m.targetItemPowerMultiplier;
const mk = () => ({ n: 0, ok: 0, range: 0, c80: 0, w: 0, wc: 0, edge: 0, edgeC: 0, k: 0 });
const add = (t, r, stats) => { t.n++; if (r?.status !== "ok") return; t.ok++; let all = true;
  for (const [range, cen, truth] of stats) { if (!range) continue; t.k++; const i = range.min <= truth && truth <= range.max; if (!i) all = false; const c = cen.lo <= truth && truth <= cen.hi; t.c80 += c; t.w += range.max - range.min + 1; t.wc += cen.hi - cen.lo + 1; if (truth === 0 || truth === 32) { t.edge++; t.edgeC += c; } } t.range += all; };
const pc = (a, b) => (b ? ((a / b) * 100).toFixed(1) + "%" : "-");
for (const dir of ["방어 역산(HP·방어·특방)", "공격 역산(공격·특공)"]) for (const nObs of [1, 2, 3]) {
  const R = { "특성·도구를 맞게 가정": mk(), "모름(둘 다 없음)": mk() };
  for (let t = 0, g = 0; t < T && g < T * 40; g++) {
    const opp = pick(pool), me = pick(pool), def = dir[0] === "방", [u, d] = def ? [me, opp] : [opp, me];
    const ms = u.moves.map((x) => data.getMove(x)).filter(plain); if (!ms.length) continue;
    const dr = real(d), obs = []; let hp = dr.hp, consumed = false;
    for (let i = 0; i < nObs; i++) {
      const m = pick(ms), r = ev.evaluateSlotMatchup(u, m, d, { defenderHpIsFull: hp === dr.hp, defenderItemConsumed: consumed, skipVerdict: true });
      if (!r?.damageParts || r.damageParts.typeEffectiveness === 0) break;
      const dmg = F.integerTotalDamage(r.damageParts, r.defenseStat, (85 + Math.floor(rnd() * 16)) / 100);
      if (r.berryBulkMultiplier > 1) consumed = true; if (dmg >= hp) break;
      obs.push(def ? { move: m, critical: false, before: D.displayPercent(hp, dr.hp), after: D.displayPercent(hp - dmg, dr.hp) } : { move: m, critical: false, hpBefore: hp, hpAfter: hp - dmg }); hp -= dmg;
    }
    if (obs.length < nObs) continue; t++;
    for (const [k, slot] of [["특성·도구를 맞게 가정", opp], ["모름(둘 다 없음)", { ...opp, ability: null, item: null }]]) {
      const o = { ...slot, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, q = opp.points;
      if (def) { const r = D.inferDefense({ attacker: me, defender: o, observations: obs }, false); add(R[k], r, [[r?.hp, r?.hpCentral, q.hp], [r?.def, r?.defCentral, q.def], [r?.spd, r?.spdCentral, q.spd]]); }
      else { const r = A.inferAttack({ attacker: o, defender: me, observations: obs }, false); add(R[k], r, [[r?.atk, r?.atkCentral, q.atk], [r?.spa, r?.spaCentral, q.spa]]); }
    }
  }
  console.log(`\n${dir} 관측 ${nObs}개`); for (const [k, x] of Object.entries(R)) console.log(`  ${k}: n=${x.n} 모순 ${pc(x.n - x.ok, x.n)} · 정답이 전체 범위 안 ${pc(x.range, x.n)} · 스탯별 중심80% 적중 ${pc(x.c80, x.k)}(정답이 0·32일 때 ${pc(x.edgeC, x.edge)}) · 폭 전체 ${(x.w / x.k).toFixed(1)} / 중심 ${(x.wc / x.k).toFixed(1)} (33칸 중)`);
}
await server.close();
