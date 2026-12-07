// fix-97 검수: Showdown 965a535 vs 엔진 runTurn 한 타 피해. 공격 포인트 0~32 × 장면. node fix97-review-run.mjs <SD 빌드> <저장소>
// SD 실능은 엔진 realStats를 그대로 덮어써 같은 값으로 맞춘다. 최대 난수·급소 없음.
import { createRequire } from "node:module";
const [SDDIR, ROOT] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const { createServer } = await import("file:///" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const mon = (sp, ab, moves, item) => ({ sp: sp.split("|"), ab: ab.split("|"), moves: moves.map((m) => m.split("|")), item: item?.split("|") });
const IDLE = "칼춤|Swords Dance";
const foe = (ab = "불면|Insomnia") => mon("잠만보|Snorlax", ab, [IDLE]);
const FAT = "두꺼운지방|Thick Fat";
const G = (m) => mon("괴력몬|Machamp", "근성|Guts", [m]);
const H = (m) => mon("애프룡|Flapple", "의욕|Hustle", [m]);
const F = (m) => mon("윈디|Arcanine", "타오르는불꽃|Flash Fire", [m]);
const M = (m, item) => mon("마릴리|Azumarill", "천하장사|Huge Power", [m], item);
const SC = [
  ["타오르는불꽃 발동 → 교체 → 복귀 화염방사", F("화염방사|Flamethrower"), foe(), { ff: true, re: true }],
  ["근성 화상 지진", G("지진|Earthquake"), foe(), { st: "brn" }],
  ["근성 독 불꽃펀치 vs 두꺼운지방", G("불꽃펀치|Fire Punch"), foe(FAT), { st: "psn" }],
  ["근성 화상 바디프레스", G("바디프레스|Body Press"), foe(), { st: "brn" }],
  ["근성 화상 속임수", G("속임수|Foul Play"), foe(), { st: "brn" }],
  ["의욕 지진", H("지진|Earthquake"), foe(), {}],
  ["의욕 냉동펀치 vs 두꺼운지방", H("냉동펀치|Ice Punch"), foe(FAT), {}],
  ["타오르는불꽃 화염방사", F("화염방사|Flamethrower"), foe(), { ff: true }],
  ["타오르는불꽃 플레어드라이브 vs 두꺼운지방", F("플레어드라이브|Flare Blitz"), foe(FAT), { ff: true }],
  ["천하장사 폭포오르기(단독)", M("폭포오르기|Waterfall"), foe(), {}],
  ["천하장사 폭포오르기 + 신비의물방울", M("폭포오르기|Waterfall", "신비의물방울|Mystic Water"), foe(), {}],
  ["천하장사 냉동펀치 vs 두꺼운지방", M("냉동펀치|Ice Punch"), foe(FAT), {}],
  ["잠복 교체 대상 깨물어부수기", mon("마피티프|Mabosstiff", "잠복|Stakeout", ["깨물어부수기|Crunch"]), foe(), { sw: true }],
  ["잠복 교체 대상 불꽃엄니 vs 두꺼운지방", mon("마피티프|Mabosstiff", "잠복|Stakeout", ["불꽃엄니|Fire Fang"]), foe(FAT), { sw: true }],
];
const setStr = (m) => `${m.sp[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
const bench = () => mon("나무킹|Sceptile", "심록|Overgrow", [IDLE]);
function run(sc, pt) {
  const [, a, d, o] = sc;
  const A = [a, bench()], D = o.sw ? [bench(), d] : [d, bench()];
  const mk = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: { hp: 0, atk: pt, def: pt, spa: pt, spd: 0, spe: 0 } }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const EA = A.map(mk), ED = D.map(mk);
  for (const m of [...EA, ...ED]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId + " " + m.slot.moves);
  const rnd = () => 0.999;
  let st = state.createBattleState({ a: { slots: EA.map((m) => m.slot), movesList: EA.map((m) => m.moves) }, b: { slots: ED.map((m) => m.slot), movesList: ED.map((m) => m.moves) } }, rnd);
  st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
  const stats = [st.a.realStats, st.b.realStats];
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import(A.map(setStr).join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import(D.map(setStr).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (x) => x;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const put = (p, s) => { for (const k of ["atk", "def", "spa", "spd", "spe"]) p.storedStats[k] = s[k]; };
  put(b.p1.active[0], stats[0]);
  const tgt = o.sw ? b.p2.pokemon[1] : b.p2.active[0];
  const enStats = o.sw ? state.createBattleState({ a: { slots: [ED[1].slot], movesList: [ED[1].moves] }, b: { slots: [EA[0].slot], movesList: [EA[0].moves] } }, rnd).a.realStats : stats[1];
  put(tgt, enStats);
  if (o.st) { b.p1.active[0].setStatus(o.st); st.a.status = { condition: o.st === "brn" ? "burn" : "poison", turnsElapsed: 1 }; }
  if (o.ff) { b.p1.active[0].addVolatile("flashfire"); st.a.ownMoveTypeBoosts = { 불꽃: 1.5 }; }
  if (o.re) for (let i = 0; i < 2; i++) { b.makeChoices("switch 2", "move 1"); st = rt.runTurn(st, { kind: "switch", toIndex: i ? 0 : 1 }, { kind: "move", move: ED[0].moves[0] }, rnd).nextState; }
  const hp0 = tgt.hp;
  b.makeChoices("move 1", o.sw ? "switch 2" : "move 1");
  const sd = hp0 - tgt.hp;
  const r = rt.runTurn(st, { kind: "move", move: EA[0].moves[0] }, o.sw ? { kind: "switch", toIndex: 1 } : { kind: "move", move: ED[0].moves[0] }, rnd);
  const en = r.result.actions.find((x) => x.actor === "a" && x.move)?.damage;
  return { sd, en };
}
for (const sc of SC) {
  try {
    let diff = 0, max = 0, ex = "";
    for (let pt = 0; pt <= 32; pt++) { const { sd, en } = run(sc, pt); if (sd !== en) { diff++; max = Math.max(max, Math.abs(sd - en)); ex ||= `pt${pt} SD ${sd}/EN ${en}`; } }
    console.log(sc[0].padEnd(24), `불일치 ${diff}/33`, `최대 ${max}`, ex);
  } catch (e) { console.log(sc[0], "ERR", e.message.slice(0, 200)); }
}
await server.close();
