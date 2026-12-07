// fix-96 N1 몬테카를로 — 풀죽음 비율: Showdown(실제 PRNG, 시드 i) vs 엔진(시드 PRNG mulberry(i)). L13-mc.mjs와 같은 하네스.
// node fix96-review-mc.mjs <SD 빌드> <저장소> [N]
import { createRequire } from "node:module";
const [SDDIR, ROOT, NARG] = process.argv.slice(2);
const N = Number(NARG ?? 3000);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const mon = (sp, ab, item, moves) => ({ slot: { pokemonId: sp, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: { ...pts, atk: 32, spe: 32, hp: 2 } }, moves: moves.map((m) => data.getMove(m)) });
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const setStr = (m) => `${m.sd[0]}${m.sd[2] ? " @ " + m.sd[2] : ""}\nAbility: ${m.sd[1]}\nLevel: 50\nEVs: 2 HP / 32 Atk / 32 Spe\n${m.sd[3].map((x) => "- " + x).join("\n")}`;
const M = (ko, sd) => ({ ko, sd });
const flinchSD = (b) => b.log.some((l) => l.includes("|cant|") && l.includes("flinch"));
const flinchEN = (o) => o.result.actions.some((x) => x.actor === "b" && x.blockedReason === "flinch");
const S = [];
const NO = ["먹보", "Thick Fat"], KR = ["왕의징표석", "King's Rock"], ST = ["악취", "Stench"];
const G = (ab, it, mv, mvEn, sp = ["한카리아스", "Garchomp"]) => M([sp[0], ab[0], it?.[0] ?? null, mv], [sp[1], ab[1], it?.[1] ?? null, mvEn]);
const SN = () => M(["잠만보", "먹보", null, ["칼춤"]], ["Snorlax", "Thick Fat", null, ["Swords Dance"]]);
const add = (name, a, extra = {}) => S.push({ name, a, d: extra.d ?? SN(), ...extra });
add("① 에어슬래시 + 왕의징표석", G(NO, KR, ["에어슬래시"], ["Air Slash"]));
add("② 에어슬래시 + 악취", G(ST, null, ["에어슬래시"], ["Air Slash"]));
add("③ 지진 + 악취 + 왕의징표석", G(ST, KR, ["지진"], ["Earthquake"]));
add("④ 지진 + 왕의징표석", G(NO, KR, ["지진"], ["Earthquake"]));
add("⑤ 불꽃엄니(화상10·풀죽음10) + 왕의징표석", G(NO, KR, ["불꽃엄니"], ["Fire Fang"]));
add("⑥ 우격다짐 + 에어슬래시 + 왕의징표석", G(["우격다짐", "Sheer Force"], KR, ["에어슬래시"], ["Air Slash"]));
add("⑦ 우격다짐 + 지진 + 왕의징표석", G(["우격다짐", "Sheer Force"], KR, ["지진"], ["Earthquake"]));
add("⑧ 스킬링크 + 스케일샷(5타) + 왕의징표석", G(["스킬링크", "Skill Link"], KR, ["스케일샷"], ["Scale Shot"]));
add("⑨ 스케일샷(2~5타) + 왕의징표석", G(NO, KR, ["스케일샷"], ["Scale Shot"]));
add("⑩ 왕의징표석 지진 → 대타", G(NO, KR, ["지진"], ["Earthquake"]), { prep: { sd: (b) => b.p2.active[0].addVolatile("substitute"), en: (s) => { s.b.volatile = { active: { ...s.b.volatile.active } }; s.b.substituteHp = Math.floor(s.b.maxHp / 4); } } });
add("⑪ 왕의징표석 + 변화기(칼춤)", G(NO, KR, ["칼춤"], ["Swords Dance"]));
const out = [];
for (const sc of S) {
  let sd = 0, en = 0;
  for (let i = 0; i < N; i++) {
    const b = new Battle({ formatid: "gen9championsbssregmc", seed: [i + 1, 7, 11, 13] });
    b.setPlayer("p1", { name: "p1", team: Teams.import(setStr(sc.a)) });
    b.setPlayer("p2", { name: "p2", team: Teams.import(setStr(sc.d)) });
    if (b.requestState === "teampreview") b.makeChoices("default", "default");
    sc.prep?.sd?.(b);
    b.makeChoices("move 1", "move 1");
    if (flinchSD(b)) sd++;
    const A = mon(...sc.a.ko), D = mon(...sc.d.ko);
    const st = state.createBattleState({ a: { slots: [A.slot], movesList: [A.moves] }, b: { slots: [D.slot], movesList: [D.moves] } });
    sc.prep?.en?.(st);
    const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: D.moves[0] }, mulberry(i + 1));
    if (flinchEN(o)) en++;
  }
  out.push({ name: sc.name, sd: +(sd * 100 / N).toFixed(1), en: +(en * 100 / N).toFixed(1) });
}
console.log(JSON.stringify({ N, out }));
await server.close();
