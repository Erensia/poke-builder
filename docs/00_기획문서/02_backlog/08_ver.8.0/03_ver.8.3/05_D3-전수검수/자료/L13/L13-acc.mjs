// L13 명중 보정 결정적 대조: SD가 randomChance(accuracy, 100)에 넘기는 정수 vs 엔진 computeBattleHitChance
import { createRequire } from "node:module";
import { createServer } from "vite";
const [SDDIR, ROOT] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const hc = await server.ssrLoadModule("/src/lib/battle/hitChance.ts");
const vol = await server.ssrLoadModule("/src/lib/volatileConditions.ts");
const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const mon = (sp, ab, item, moves) => ({ slot: { pokemonId: sp, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: { ...pts, atk: 32, spe: 32, hp: 2 } }, moves: moves.map((m) => data.getMove(m)) });
const MV = [["노래하기", "Sing", 55], ["최면술", "Hypnosis", 60], ["저리가루", "Stun Spore", 75], ["도깨비불", "Will-O-Wisp", 85], ["전기자석파", "Thunder Wave", 90]];
const setStr = (sp, ab, item, mv) => `${sp}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n- ${mv}`;
// 시나리오: a(공격측)·d(방어측) 특성·도구, 날씨, 혼란, 명중/회피 랭크, 공격측이 느림
const SC = [
  { n: "보정 없음" },
  { n: "복안", a: { ab: ["복안", "Compound Eyes"] } },
  { n: "광각렌즈", a: { it: ["광각렌즈", "Wide Lens"] } },
  { n: "포커스렌즈(느릴 때)", a: { it: ["포커스렌즈", "Zoom Lens"] }, slow: true },
  { n: "포커스렌즈(빠를 때 — 보정 없음)", a: { it: ["포커스렌즈", "Zoom Lens"] } },
  { n: "반짝가루(방어측)", d: { it: ["반짝가루", "Bright Powder"] } },
  { n: "모래숨기 + 모래바람", d: { ab: ["모래숨기", "Sand Veil"] }, weather: ["모래바람", "sandstorm"] },
  { n: "눈숨기 + 눈", d: { ab: ["눈숨기", "Snow Cloak"] }, weather: ["눈", "snowscape"] },
  { n: "갈지자걸음 + 혼란", d: { ab: ["갈지자걸음", "Tangled Feet"] }, confused: true },
  { n: "복안 + 광각렌즈", a: { ab: ["복안", "Compound Eyes"], it: ["광각렌즈", "Wide Lens"] } },
  { n: "복안 + 반짝가루", a: { ab: ["복안", "Compound Eyes"] }, d: { it: ["반짝가루", "Bright Powder"] } },
  { n: "복안 + 모래숨기 + 광각렌즈", a: { ab: ["복안", "Compound Eyes"], it: ["광각렌즈", "Wide Lens"] }, d: { ab: ["모래숨기", "Sand Veil"] }, weather: ["모래바람", "sandstorm"] },
  { n: "회피 +1", eva: 1 }, { n: "회피 +2", eva: 2 }, { n: "회피 −1", eva: -1 }, { n: "명중 −1", acc: -1 }, { n: "명중 +1", acc: 1 },
  { n: "명중 +2 · 회피 +1 · 복안", a: { ab: ["복안", "Compound Eyes"] }, acc: 2, eva: 1 },
  { n: "중력", gravity: true },
  { n: "중력 + 복안", gravity: true, a: { ab: ["복안", "Compound Eyes"] } },
];
const rows = [];
for (const sc of SC) for (const [ko, en, base] of MV) {
  // SD
  const A = sc.slow ? ["Snorlax", "Thick Fat"] : ["Garchomp", "Rough Skin"], D = sc.slow ? ["Garchomp", "Rough Skin"] : ["Snorlax", "Thick Fat"];
  const a = sc.a ?? {}, d = sc.d ?? {};
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import(setStr(A[0], a.ab?.[1] ?? A[1], a.it?.[1], en)) });
  b.setPlayer("p2", { name: "p2", team: Teams.import(setStr(D[0], d.ab?.[1] ?? D[1], d.it?.[1], "Swords Dance")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  if (sc.weather) b.field.setWeather(sc.weather[1], b.p2.active[0]);
  if (sc.gravity) b.field.addPseudoWeather("gravity", b.p2.active[0]);
  if (sc.confused) b.p2.active[0].addVolatile("confusion");
  if (sc.eva) b.p2.active[0].boosts.evasion = sc.eva;
  if (sc.acc) b.p1.active[0].boosts.accuracy = sc.acc;
  const calls = [];
  b.randomChance = (n, m) => { calls.push([n, m]); return true; };
  b.makeChoices("move 1", "move 1");
  const sdAcc = (calls.find(([, m]) => m === 100) ?? [null])[0];
  // 엔진
  const aSp = sc.slow ? "잠만보" : "한카리아스", dSp = sc.slow ? "한카리아스" : "잠만보";
  const st = state.createBattleState({ a: { slots: [mon(aSp, a.ab?.[0] ?? null, a.it?.[0] ?? null, [ko]).slot], movesList: [mon(aSp, null, null, [ko]).moves] }, b: { slots: [mon(dSp, d.ab?.[0] ?? null, d.it?.[0] ?? null, ["칼춤"]).slot], movesList: [mon(dSp, null, null, ["칼춤"]).moves] } });
  if (sc.weather) st.weather = sc.weather[0];
  if (sc.gravity) st.gravityTurnsRemaining = 5;
  if (sc.confused) st.b.volatile = vol.inflictVolatile(st.b.volatile, "confusion", () => 0.5);
  if (sc.eva) st.b.accuracyStages.evasion = sc.eva;
  if (sc.acc) st.a.accuracyStages.accuracy = sc.acc;
  const r = hc.computeBattleHitChance({ state: st, attacker: st.a, defender: st.b, move: data.getMove(ko), attackerAbility: a.ab ? data.getAbility(a.ab[0]) : undefined, defenderAbility: d.ab ? data.getAbility(d.ab[0]) : undefined, attackerItem: a.it ? data.getItem(a.it[0]) : undefined, defenderItem: d.it ? data.getItem(d.it[0]) : undefined, attackerMovesSecond: !!sc.slow });
  rows.push({ n: sc.n, base, sd: sdAcc, en: r === null ? null : Math.round(r * 100) });
}
const diffs = rows.filter((r) => r.sd !== r.en);
console.log(JSON.stringify({ total: rows.length, diffCount: diffs.length, diffs, sample: rows.filter((r) => r.base === 60).map((r) => `${r.n}: SD ${r.sd} / EN ${r.en}`) }, null, 1));
await server.close();
