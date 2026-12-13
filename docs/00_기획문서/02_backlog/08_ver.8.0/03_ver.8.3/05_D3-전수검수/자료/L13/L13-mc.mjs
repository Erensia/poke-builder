// L13 몬테카를로 대조: 같은 장면을 Showdown(실제 PRNG)·엔진(시드 PRNG)에서 N번 돌려 발생 빈도를 비교한다.
// 사용: node mc.mjs <SD 빌드> <프로젝트 루트> [N] [필터]
import { createRequire } from "node:module";
import { createServer } from "vite";
const [SDDIR, ROOT, NARG, FILTER] = process.argv.slice(2);
const N = Number(NARG ?? 3000);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const mon = (sp, ab, item, moves) => ({ slot: { pokemonId: sp, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: { ...pts, atk: 32, spe: 32, hp: 2 } }, moves: moves.map((m) => data.getMove(m)) });
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const setStr = (m) => `${m.sd[0]}${m.sd[2] ? " @ " + m.sd[2] : ""}\nAbility: ${m.sd[1]}\nLevel: 50\n${m.sd[3].map((x) => "- " + x).join("\n")}`;
// m = { ko:[종,특성,도구,[기술]], sd:[species,ability,item,[moves]] }
const M = (ko, sd) => ({ ko, sd });
const ST = { slp: "sleep", par: "paralysis", psn: "poison", brn: "burn", frz: "freeze", tox: "badly-poisoned", "": "none" };
// 측정: sd(b) / en(out, st) → 문자열
const meas = {
  flinch: { sd: (b) => String(b.log.some((l) => l.includes("|cant|") && l.includes("flinch"))), en: (o) => String(o.result.actions.some((x) => x.actor === "b" && x.blockedReason === "flinch")) },
  survived: { sd: (b) => String(b.p2.active[0].hp > 0), en: (o) => String(o.nextState.b.currentHp > 0) },
  aFirst: { sd: (b) => String(b.log.findIndex((l) => l.startsWith("|move|p1a")) < b.log.findIndex((l) => l.startsWith("|move|p2a"))), en: (o) => String(o.result.actions[0]?.actor === "a") },
  bStatus: { sd: (b) => ST[b.p2.active[0].status] ?? b.p2.active[0].status, en: (o) => o.nextState.b.status.condition ?? "none" },
  aStatus: { sd: (b) => ST[b.p1.active[0].status] ?? b.p1.active[0].status, en: (o) => o.nextState.a.status.condition ?? "none" },
  hits: { sd: (b) => { const l = b.log.find((x) => x.startsWith("|-hitcount|")); return l ? l.split("|")[3] : "1"; }, en: (o) => String(o.result.actions.find((x) => x.actor === "a")?.hitCount ?? 1) },
  crit: { sd: (b) => String(b.log.some((l) => l.startsWith("|-crit|"))), en: (o) => String(o.result.actions.find((x) => x.actor === "a")?.critical === true) },
};
const run = (sc) => {
  const sdCount = {}, enCount = {};
  const { a, d, aMove, dMove, measure, prep } = sc;
  for (let i = 0; i < N; i++) {
    const b = new Battle({ formatid: "gen9championsbssregmc", seed: [i + 1, 7, 11, 13] });
    b.setPlayer("p1", { name: "p1", team: Teams.import(setStr(a)) });
    b.setPlayer("p2", { name: "p2", team: Teams.import(setStr(d)) });
    if (b.requestState === "teampreview") b.makeChoices("default", "default");
    prep?.sd?.(b);
    b.makeChoices("move 1", "move 1");
    const k = meas[measure].sd(b); sdCount[k] = (sdCount[k] ?? 0) + 1;
    const st = state.createBattleState({ a: { slots: [mon(...a.ko).slot], movesList: [mon(...a.ko).moves] }, b: { slots: [mon(...d.ko).slot], movesList: [mon(...d.ko).moves] } });
    prep?.en?.(st);
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(aMove ?? a.ko[3][0]) }, { kind: "move", move: data.getMove(dMove ?? d.ko[3][0]) }, mulberry(i + 1));
    const e = meas[measure].en(o, st); enCount[e] = (enCount[e] ?? 0) + 1;
  }
  return { sdCount, enCount };
};
const pct = (c) => Object.fromEntries(Object.entries(c).sort().map(([k, v]) => [k, +(v * 100 / N).toFixed(1)]));
const S = [];
const G = (ab, it, mv, mvEn) => M(["한카리아스", ab[0], it?.[0] ?? null, mv], ["Garchomp", ab[1], it?.[1] ?? null, mvEn]);
const SN = (ab, it, mv, mvEn) => M(["잠만보", ab[0], it?.[0] ?? null, mv], ["Snorlax", ab[1], it?.[1] ?? null, mvEn]);
const NO = ["먹보", "Thick Fat"]; // 무관한 특성
const KR = ["왕의징표석", "King's Rock"], FB = ["기합의머리띠", "Focus Band"], QC = ["선제공격손톱", "Quick Claw"];
const add = (name, a, d, measure, extra = {}) => S.push({ name, a, d, measure, ...extra });
// 풀죽음: 공격측이 빠르고 상대는 느린 잠만보(칼춤)
const defSlow = () => SN(NO, null, ["칼춤"], ["Swords Dance"]);
add("풀죽음: 에어슬래시(30%) — 도구 없음", G(NO, null, ["에어슬래시"], ["Air Slash"]), defSlow(), "flinch");
add("풀죽음: 에어슬래시(30%) + 왕의징표석", G(NO, KR, ["에어슬래시"], ["Air Slash"]), defSlow(), "flinch");
add("풀죽음: 에어슬래시(30%) + 악취", G(["악취", "Stench"], null, ["에어슬래시"], ["Air Slash"]), defSlow(), "flinch");
add("풀죽음: 지진(없음) + 왕의징표석", G(NO, KR, ["지진"], ["Earthquake"]), defSlow(), "flinch");
add("풀죽음: 지진(없음) + 악취", G(["악취", "Stench"], null, ["지진"], ["Earthquake"]), defSlow(), "flinch");
add("풀죽음: 지진 + 왕의징표석 + 악취", G(["악취", "Stench"], KR, ["지진"], ["Earthquake"]), defSlow(), "flinch");
add("풀죽음: 변화기(칼춤) + 왕의징표석(걸리면 안 됨)", G(NO, KR, ["칼춤"], ["Swords Dance"]), defSlow(), "flinch");
// 기합의머리띠(기절 피해일 때만): 상대 HP 1
add("기합의머리띠: 치명 피해에서 버팀(10%)", G(NO, null, ["지진"], ["Earthquake"]), SN(NO, FB, ["칼춤"], ["Swords Dance"]), "survived", { prep: { sd: (b) => b.p2.active[0].sethp(1), en: (s) => { s.b.currentHp = 1; } } });
add("기합의머리띠: 치명 아닌 피해(대조 — 기절 안 함)", G(NO, null, ["스톤에지"], ["Stone Edge"]), SN(NO, FB, ["칼춤"], ["Swords Dance"]), "survived");
// 선제공격손톱·퀵드로: 느린 쪽(a 잠만보)이 먼저
const fastDef = () => G(NO, null, ["칼춤"], ["Swords Dance"]);
add("선제공격손톱(20%)", SN(NO, QC, ["지진"], ["Earthquake"]), fastDef(), "aFirst");
add("퀵드로(30%) + 공격기", SN(["퀵드로", "Quick Draw"], null, ["지진"], ["Earthquake"]), fastDef(), "aFirst");
add("퀵드로 + 변화기(칼춤) — 발동 없음", SN(["퀵드로", "Quick Draw"], null, ["칼춤"], ["Swords Dance"]), fastDef(), "aFirst");
add("퀵드로 + 선제공격손톱", SN(["퀵드로", "Quick Draw"], QC, ["지진"], ["Earthquake"]), fastDef(), "aFirst");
// 접촉 특성(공격측 한카리아스의 접촉기 드래곤클로)
const contactDef = (ab) => SN(ab, null, ["칼춤"], ["Swords Dance"]);
add("포자 30% (접촉기)", G(NO, null, ["드래곤클로"], ["Dragon Claw"]), contactDef(["포자", "Effect Spore"]), "aStatus");
add("정전기 30%", G(NO, null, ["드래곤클로"], ["Dragon Claw"]), contactDef(["정전기", "Static"]), "aStatus");
add("불꽃몸 30%", G(NO, null, ["드래곤클로"], ["Dragon Claw"]), contactDef(["불꽃몸", "Flame Body"]), "aStatus");
add("독가시 30%", G(NO, null, ["드래곤클로"], ["Dragon Claw"]), contactDef(["독가시", "Poison Point"]), "aStatus");
add("독가시: 비접촉기(지진)는 발동 안 함", G(NO, null, ["지진"], ["Earthquake"]), contactDef(["독가시", "Poison Point"]), "aStatus");
add("독수 30% (공격측 특성, 접촉기)", G(["독수", "Poison Touch"], null, ["드래곤클로"], ["Dragon Claw"]), contactDef(NO), "bStatus");
add("탈피 33%: 화상 상태에서 턴 종료", SN(NO, null, ["칼춤"], ["Swords Dance"]), SN(["탈피", "Shed Skin"], null, ["칼춤"], ["Swords Dance"]), "bStatus", { prep: { sd: (b) => b.p2.active[0].setStatus("brn"), en: (s) => { s.b.status = { condition: "burn", turnsElapsed: 1 }; } } });
// 연속기
add("연속기 타수: 씨기관총(2~5)", G(NO, null, ["씨기관총"], ["Bullet Seed"]), SN(NO, null, ["칼춤"], ["Swords Dance"]), "hits");
add("연속기 타수: 씨기관총 + 스킬링크", G(["스킬링크", "Skill Link"], null, ["씨기관총"], ["Bullet Seed"]), SN(NO, null, ["칼춤"], ["Swords Dance"]), "hits");
// 급소(공격기: 지진=0단계, 베어가르기=+1단계)
const SI = () => SN(NO, null, ["칼춤"], ["Swords Dance"]);
add("급소: 지진(0단계 1/24)", G(NO, null, ["지진"], ["Earthquake"]), SI(), "crit");
add("급소: 베어가르기(+1 1/8)", G(NO, null, ["베어가르기"], ["Slash"]), SI(), "crit");
add("급소: 대운 + 지진(+1)", G(["대운", "Super Luck"], null, ["지진"], ["Earthquake"]), SI(), "crit");
add("급소: 초점렌즈 + 지진(+1)", G(NO, ["초점렌즈", "Scope Lens"], ["지진"], ["Earthquake"]), SI(), "crit");
add("급소: 초점렌즈 + 베어가르기(+2 1/2)", G(NO, ["초점렌즈", "Scope Lens"], ["베어가르기"], ["Slash"]), SI(), "crit");
add("급소: 대운 + 초점렌즈 + 베어가르기(+3 필중)", G(["대운", "Super Luck"], ["초점렌즈", "Scope Lens"], ["베어가르기"], ["Slash"]), SI(), "crit");
add("급소: 파오리 + 대파 + 지진(+2 1/2)", M(["파오리", "먹보", "대파", ["지진"]], ["Farfetch’d", "Thick Fat", "Leek", ["Earthquake"]]), SI(), "crit");
const only = FILTER ? S.filter((s) => s.name.includes(FILTER)) : S;
const out = [];
for (const sc of only) { const r = run(sc); out.push({ name: sc.name, sd: pct(r.sdCount), en: pct(r.enCount) }); }
console.log(JSON.stringify({ N, out }, null, 1));
await server.close();
