// fix-108 검수 — SD(965a535) vs 엔진 runTurn. node fix108-review-run.mjs <SD 빌드> <저장소...>
// 최대 난수(엔진 0.999, SD randomizer = 최댓값), 급소 없음. a = 막말내뱉기 사용자, b = 대상(반사 장면은 매직미러 쪽). 교체 선택은 양쪽 모두 2번 슬롯.
// 경로에 "pb-design"이면 "설계", "pb-rec"이면 "권고", 그 밖은 "기준"(dev + fix-105 권고안). prep.aStages / prep.bStages: 시작 전 랭크.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const P = (ko, en) => [ko, en];
const M = { 막말: P("막말내뱉기", "Parting Shot"), 명상: P("명상", "Calm Mind"), 회복: P("HP회복", "Recover"), 방어: P("방어", "Protect") };
const SP = { 오롱털: P("오롱털", "Grimmsnarl"), 부란다: P("부란다", "Pangoro"), 에브이: P("에브이", "Espeon"), 브리무음: P("브리무음", "Hatterene"), 아머까오: P("아머까오", "Corviknight"), 잠만보: P("잠만보", "Snorlax"), 칼라마네로: P("칼라마네로", "Malamar") };
const AB = { 통찰: P("통찰", "Frisk"), 매직: P("매직미러", "Magic Bounce"), 미러: P("미러아머", "Mirror Armor"), 클바: P("클리어바디", "Clear Body"), 승기: P("승기", "Competitive"), 오기: P("오기", "Defiant"), 지방: P("두꺼운지방", "Thick Fat"), 틀깨기: P("틀깨기", "Mold Breaker"), 심술: P("심술꾸러기", "Contrary") };
const IT = { 하양: P("하양허브", "White Herb") };
const S = [];
const add = (id, a, b, prep = {}) => S.push({ id, a, b, prep });
const A0 = { s: SP.오롱털, a: AB.통찰, moves: [M.막말] };
const AMB = { s: SP.부란다, a: AB.틀깨기, moves: [M.막말] };
const T = (o) => ({ s: SP.잠만보, a: AB.지방, moves: [M.회복], ...o });
const MIR = T({ s: SP.아머까오, a: AB.미러 });
const FAST = { s: SP.에브이, a: AB.매직, moves: [M.명상] }, SLOW = { s: SP.브리무음, a: AB.매직, moves: [M.명상] };
const m6 = { atk: -6, spa: -6 }, p6 = { atk: 6, spa: 6 };

// 직접 경로 — 설계 §2
add("D1 대상 미러아머 + 사용자 −6(§2-1, S-a)", A0, MIR, { aStages: m6 });
add("D1b 대상 미러아머(보통)", A0, MIR);
add("D2 대상 하양허브(§2-2, S-b)", A0, T({ item: IT.하양 }));
add("D3 대상 승기 + 공격 −6(§2-3, S-b)", A0, T({ a: AB.승기 }), { bStages: { atk: -6 } });
add("D3b 대상 오기 + 특공 −6", A0, T({ a: AB.오기 }), { bStages: { spa: -6 } });
add("C1 대조: 대상 클리어바디", A0, T({ a: AB.클바 }));
add("C2 대조: 대상 공격·특공 −6(미러아머 아님)", A0, T(), { bStages: m6 });
add("C3 대조: 대상 미러아머 + 방어", A0, T({ s: SP.아머까오, a: AB.미러, moves: [M.방어] }));
add("C4 대조: 보통", A0, T());
// Q1 — 틀깨기
add("Q1a 틀깨기 사용자 vs 미러아머", AMB, MIR);
add("Q1b 틀깨기 사용자 vs 미러아머 + 대상 −6", AMB, MIR, { bStages: m6 });
// Q2 — 심술꾸러기
add("Q2a 대상 심술꾸러기", A0, T({ s: SP.칼라마네로, a: AB.심술 }));
add("Q2b 대상 심술꾸러기 + 공격·특공 +6", A0, T({ s: SP.칼라마네로, a: AB.심술 }), { bStages: p6 });
// 반사 경로 — 설계 §2-4 (a = 원래 사용자 = 반사된 기술의 대상, b = 반사한 쪽)
add("R1 사용자 미러아머 + 반사한 쪽(느림) −6", { ...A0, s: SP.아머까오, a: AB.미러 }, SLOW, { bStages: m6 });
add("R2 사용자 하양허브", { ...A0, item: IT.하양 }, FAST);
add("R3 사용자 승기 + 공격 −6", { ...A0, a: AB.승기 }, FAST, { aStages: { atk: -6 } });
add("R4 사용자 심술꾸러기", { ...A0, s: SP.칼라마네로, a: AB.심술 }, FAST);
add("RC 대조: 사용자 공격·특공 −6", A0, FAST, { aStages: m6 });

const filler = { s: SP.잠만보, a: AB.지방, moves: [M.회복] };
function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: 0 HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([sc.a, filler].map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([sc.b, filler].map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  Object.assign(b.p1.active[0].boosts, sc.prep.aStages ?? {});
  Object.assign(b.p2.active[0].boosts, sc.prep.bStages ?? {});
  const n0 = b.log.length;
  b.makeChoices("move 1", "move 1");
  const req = [];
  for (let g = 0; b.requestState === "switch" && g < 3; g++) {
    const need = [b.p1, b.p2].map((s) => !!s.activeRequest?.forceSwitch);
    req.push(need.map((x, i) => (x ? (i ? "b" : "a") : "")).join(""));
    b.makeChoices(need[0] ? "switch 2" : "default", need[1] ? "switch 2" : "default");
  }
  const log = b.log.slice(n0).filter((l) => /^\|(move|-fail|-activate|-boost|-unboost|-ability|-enditem|-clearnegativeboost)\|/.test(l)).map((l) => l.replace(/p[12]a: /g, "")).join(" ");
  const aa = b.p1.active[0], dd = b.p2.active[0];
  return `교체=${req.join(",") || "-"} a=${aa.species.name}(${aa.boosts.atk},${aa.boosts.spa}) b=${dd.species.name}(${dd.boosts.atk},${dd.boosts.spa}) :: ${log}`;
}

const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => E.data.getMove(x[0])) });
  const A = [sc.a, filler].map(mk), D = [sc.b, filler].map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  Object.assign(st.a.stages, sc.prep.aStages ?? {});
  Object.assign(st.b.stages, sc.prep.bStages ?? {});
  st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
  let o = E.rt.runTurn(st, { kind: "move", move: A[0].moves[0] }, { kind: "move", move: D[0].moves[0] }, rnd);
  const req = [], acts = [];
  for (let g = 0; "awaitingSelfSwitch" in o && g < 4; g++) {
    req.push(o.awaitingSelfSwitch.side);
    o = E.rt.resumeTurn(o._ctx, 1);
  }
  (o.result ?? o.partialResult)?.actions?.forEach((x) => acts.push(`${x.actor}:${x.move?.name}${x.bouncedMoveName ? "[반사]" : ""}${x.blockedReason ? "[" + x.blockedReason + "]" : ""}${x.targetStatLowered ? "[변화]" : ""}${x.targetMirrorArmor ? "[미러]" : ""}`));
  st = o.nextState;
  const who = (side) => side.party ? side.party[side.activeIndex] : side;
  const aa = who(st.a), bb = who(st.b);
  return `교체=${req.join(",") || "-"} a=${aa.slot?.pokemonId}(${aa.stages.atk},${aa.stages.spa}) b=${bb.slot?.pokemonId}(${bb.stages.atk},${bb.stages.spa}) :: ${acts.join(" ")}`;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { console.log(`  SD   ${runSD(sc)}`); } catch (e) { console.log("  SD ERR " + e.stack.slice(0, 300)); }
  for (const E of engines) {
    const tag = /pb-design/.test(E.root) ? "설계" : /pb-rec/.test(E.root) ? "권고" : "기준";
    try { console.log(`  ${tag} ${runEN(E, sc)}`); } catch (e) { console.log(`  ${tag} ERR ` + e.stack.slice(0, 400)); }
  }
}
for (const E of engines) await E.server.close();
