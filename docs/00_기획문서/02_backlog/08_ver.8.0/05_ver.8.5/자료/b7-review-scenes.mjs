// 8.5 B7 검수 — SD(bbd68c4f) vs 엔진. node b7-review-scenes.mjs <SD 빌드> <기준 저장소> <시험 구현 저장소>
// 턴마다 "다음 턴 선택지"를 비교: SD request / 화면 battleRules / AI choosableMoves / AI 실제 행동(교체 불가일 때).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const EN = { 비장의무기: "Last Resort", 하이퍼보이스: "Hyper Voice", 칼춤: "Swords Dance", 도발: "Taunt", 앙코르: "Encore", 사슬묶기: "Disable", 트집: "Torment", 흉내쟁이: "Copycat", 잠꼬대: "Sleep Talk", 하품: "Yawn", 저주: "Curse", 방어: "Protect", 누르기: "Body Slam", 변신: "Transform", 봉인: "Imprison", 기습: "Sucker Punch" };
const SP = { 잠만보: ["Snorlax", "두꺼운지방", "Thick Fat"], 클레피: ["Klefki", "짓궂은마음", "Prankster"], 아머까오: ["Corviknight", "통찰", "Frisk"], 메타몽: ["Ditto", "괴짜", "Imposter"], 메타몽유연: ["Ditto", "유연", "Limber"] };
const m = (s, moves, item) => ({ s, moves, item });
const LR = "비장의무기", HV = "하이퍼보이스", SW = "칼춤";
const C = () => [m("아머까오", [SW])], K = (...x) => [m("클레피", x)];
const S = [
  ["1 시작", [m("잠만보", [LR, HV, SW])], C(), []],
  ["1b 하나만 씀", [m("잠만보", [LR, HV, SW])], C(), [[HV, SW]]],
  ["2 다 씀", [m("잠만보", [LR, HV, SW])], C(), [[HV, SW], [SW, SW]]],
  ["2b 비장의무기를 쓴 다음 턴도 가능", [m("잠만보", [LR, HV])], C(), [[HV, SW], [LR, SW]]],
  ["2c 교체 후 복귀", [m("잠만보", [LR, HV]), m("잠만보", [SW])], C(), [[HV, SW], [2, SW], [1, SW]]],
  ["3 비장의무기 하나", [m("잠만보", [LR])], C(), []],
  ["6 도발 + 남은 기술이 변화기뿐", [m("잠만보", [LR, SW])], K(SW, "도발"), [[SW, "도발"]]],
  ["6b 도발 + 변화기 미사용", [m("잠만보", [LR, SW, HV])], K(SW, "도발"), [[HV, "도발"]]],
  ["7 사슬묶기로 유일한 다른 기술이 막힘", [m("잠만보", [LR, HV])], K(SW, "사슬묶기"), [[HV, SW], [HV, "사슬묶기"]]],
  ["7b 사슬묶기 + 안 쓴 기술 남음", [m("잠만보", [LR, HV, SW])], K(SW, "사슬묶기"), [[HV, SW], [HV, "사슬묶기"]]],
  ["8 비장의무기에 앙코르", [m("잠만보", [LR, HV])], K(SW, "앙코르"), [[HV, SW], [LR, SW], [LR, "앙코르"]]],
  ["9 트집 + 비장의무기 잠김", [m("잠만보", [LR, HV, SW])], K(SW, "트집"), [[HV, "트집"]]],
  ["10 구애스카프", [m("잠만보", [LR, HV], "구애스카프")], C(), [[HV, SW]]],
  ["11 괴짜로 복사", [m("메타몽", ["변신"])], [m("잠만보", [LR, HV])], []],
  ["11b 괴짜로 복사 후 다른 기술 사용", [m("메타몽", ["변신"])], [m("잠만보", [LR, HV])], [[HV, HV]]],
  ["11c 변신으로 복사", [m("메타몽유연", ["변신"])], [m("잠만보", [LR, HV])], [["변신", HV]]],
  ["12 안 쓴 다른 기술의 PP 0", [m("잠만보", [LR, HV, SW])], C(), [[HV, SW]], { pp0: SW }],
  ["12b 쓴 다른 기술의 PP 0", [m("잠만보", [LR, HV])], C(), [[HV, SW]], { pp0: HV }],
  ["4 흉내쟁이가 부름(안 배움)", [m("잠만보", ["흉내쟁이", SW])], [m("잠만보", [LR, HV])], [[SW, HV], ["흉내쟁이", LR, "후공"]]],
  ["4b 잠꼬대가 부름(다른 기술 미사용)", [m("잠만보", ["잠꼬대", SW, LR])], C(), [["잠꼬대", SW]], { sleep: true }],
  ["4c 잠꼬대가 부름(다른 기술 다 씀)", [m("잠만보", ["잠꼬대", LR])], C(), [["잠꼬대", SW]], { sleep: true }],
];
const ENG = (k) => Dex.moves.get(EN[k]).id;
const KO = Object.fromEntries(Object.entries(EN).map(([k, v]) => [Dex.moves.get(v).id, k]));
function sd(sc) {
  const [, A, B, turns, prep = {}] = sc;
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => `${SP[x.s][0]}${x.item ? " @ Choice Scarf" : ""}\nAbility: ${SP[x.s][2]}\nLevel: 50\n${x.moves.map((y) => "- " + EN[y]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import(A.map(t).join("\n\n")) }); b.setPlayer("p2", { team: Teams.import(B.map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, d) => !(n === 1 && (d === 24 || d === 8));
  const s0 = b.sample.bind(b); b.sample = (arr) => arr.find((x) => (x.id ?? x) === "lastresort") ?? s0(arr);
  const a = () => b.p1.active[0];
  if (prep.sleep) { a().setStatus("slp"); a().statusState.time = a().statusState.startTime = 2; }
  let res = "";
  const pick = (side, k) => { if (typeof k === "number") return "switch 2"; const i = side.activeRequest.active[0].moves.findIndex((x) => x.id === ENG(k)); const mv = side.activeRequest.active[0].moves[i]; if (!mv || mv.disabled) throw new Error("SD 선택불가 " + k); return `move ${i + 1}`; };
  for (const [x, y] of turns) { const n = b.log.length; b.makeChoices(pick(b.p1, x), pick(b.p2, y)); for (const p of [a(), b.p2.active[0]]) p.sethp(p.maxhp);
    res = b.log.slice(n).some((l) => /^\|move\|p1a.*Last Resort/.test(l)) ? (b.log.slice(n).some((l) => /^\|-fail\|p1a/.test(l)) ? "비장의무기 실패" : "비장의무기 성공") : ""; }
  if (prep.pp0) { a().moveSlots.find((x) => x.id === ENG(prep.pp0)).pp = 0; b.makeRequest("move"); }
  const l = b.p1.activeRequest.active[0].moves.filter((x) => !x.disabled && !(x.pp === 0)).map((x) => (x.id === "struggle" ? "발버둥" : KO[x.id]));
  return [l.sort().join("/"), res];
}
const E = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const s = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "silent", cacheDir: "/tmp/vite-" + E.length });
  const L = (p) => s.ssrLoadModule(p);
  E.push({ s, data: await L("/src/lib/data.ts"), st: await L("/src/lib/battle/state.ts"), rt: await L("/src/lib/battle/runTurn.ts"), rules: await L("/src/components/battleLog/battleRules.ts"), ev: await L("/src/lib/battle/ai/evaluator.ts"), ai: await L("/src/lib/battle/ai/index.ts") });
}
function en(e, sc) {
  const [, A, B, turns, prep = {}] = sc;
  const mk = (x) => ({ pokemonId: x.s.replace("유연", ""), moves: [...x.moves, null, null, null, null].slice(0, 4), ability: SP[x.s][1], item: x.item ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } });
  const sl = { a: A.map(mk), b: B.map(mk) }; const rnd = () => 0.999;
  const side = (k, l) => ({ slots: sl[k], movesList: l.map((x) => x.moves.map((y) => e.data.getMove(y))) });
  let st = e.st.createBattleState({ a: side("a", A), b: side("b", B) }, rnd);
  if (prep.sleep) st.a.status = { condition: "sleep", turnsElapsed: 2 };
  const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v - 1 } : { kind: "move", move: e.data.getMove(v) });
  let res = "";
  for (const [x, y] of turns) { st.a.accuracyStages.accuracy = st.b.accuracyStages.accuracy = 6; let first = true;
    const o = e.rt.runTurn(st, act(x), act(y), rnd); st = o.nextState; st.a.currentHp = st.a.maxHp; st.b.currentHp = st.b.maxHp;
    const r = o.result.actions.find((q) => q.actor === "a"); const id = r && (r.copycatCalledMoveName ?? r.sleepTalkCalledMoveName ?? r.move?.name);
    res = id === LR ? (r.blockedReason ? "비장의무기 실패" : "비장의무기 성공") : ""; }
  if (prep.pp0) st.a.remainingPp[prep.pp0] = 0;
  const r = e.rules.battleRules(st, sl);
  const ui = r.isStruggling("a") ? "발버둥" : r.selectableMoveIds("a").sort().join("/");
  const ch = e.ev.choosableMoves(st, st.a, st.b).map((x) => x.id).sort().join("/") || "발버둥";
  const a = A.length === 1 ? e.ai.chooseAiAction(st, "a", 0.5).action.move?.name : "-";
  return [ui, ch, a, res, r.moveRestrictionMessage("a", LR)];
}
let bad = 0;
for (const sc of S) {
  let s; try { s = sd(sc); } catch (x) { s = ["ERR " + x.message, ""]; }
  console.log(`\n## ${sc[0]}\n  SD   ${s.join(" | ")}`);
  E.forEach((e, i) => { let r; try { r = en(e, sc); } catch (x) { r = ["ERR " + x.message]; }
    const ok = r[0] === s[0] && r[1] === s[0] && (r[3] ?? "") === s[1]; if (i && !ok) bad++;
    console.log(`  ${i ? "시험" : "기준"} ${ok ? "○" : "×"} 화면=${r[0]} | AI 선택지=${r[1]} | AI 행동=${r[2]} | ${r[3]} | ${r[4]}`); });
}
console.log("\n시험 구현 불일치", bad);
for (const e of E) await e.s.close();
process.exit(0);
