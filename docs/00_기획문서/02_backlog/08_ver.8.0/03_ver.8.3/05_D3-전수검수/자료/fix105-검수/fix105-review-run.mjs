// fix-105 검수 — SD(965a535) vs 엔진 runTurn. node fix105-review-run.mjs <SD 빌드> <저장소...>
// 최대 난수(엔진 0.999, SD randomizer = 최댓값), 급소 없음. a = 막말내뱉기 사용자, b = 매직미러 쪽. 교체 선택은 양쪽 모두 2번 슬롯.
// 경로에 "f105-rec"가 있으면 "설계", "f105-ext"면 "권고". prep.aStages / prep.bStages: 시작 전 랭크. solo: b 예비 없음.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const P = (ko, en) => [ko, en];
const M = { 막말: P("막말내뱉기", "Parting Shot"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance") };
const SP = { 오롱털: P("오롱털", "Grimmsnarl"), 에브이: P("에브이", "Espeon"), 브리무음: P("브리무음", "Hatterene"), 아머까오: P("아머까오", "Corviknight"), 잠만보: P("잠만보", "Snorlax") };
const AB = { 통찰: P("통찰", "Frisk"), 매직: P("매직미러", "Magic Bounce"), 미러: P("미러아머", "Mirror Armor"), 방음: P("방음", "Soundproof"), 클바: P("클리어바디", "Clear Body"), 승기: P("승기", "Competitive"), 지방: P("두꺼운지방", "Thick Fat") };
const IT = { 하양: P("하양허브", "White Herb") };
const S = [];
const add = (id, a, b, prep = {}) => S.push({ id, a, b, prep });
const A0 = { s: SP.오롱털, a: AB.통찰, moves: [M.막말] };
const FAST = { s: SP.에브이, a: AB.매직, moves: [M.명상] }, SLOW = { s: SP.브리무음, a: AB.매직, moves: [M.명상] };
const m6 = { atk: -6, spa: -6 };

add("1 §0 반사한 쪽(빠름)이 이미 행동 / 양쪽 예비", A0, FAST);
add("2 반사한 쪽(느림)이 아직 행동 전", A0, SLOW);
add("3 사용자 공격·특공 −6", A0, FAST, { aStages: m6 });
add("3b 사용자 공격만 −6(특공은 떨어짐)", A0, FAST, { aStages: { atk: -6 } });
add("4 반사한 쪽 예비 없음", A0, FAST, { solo: true });
add("5 사용자 미러아머", { ...A0, s: SP.아머까오, a: AB.미러 }, FAST);
add("5b 사용자 미러아머 + 반사한 쪽 공격·특공 −6", { ...A0, s: SP.아머까오, a: AB.미러 }, FAST, { bStages: m6 });
add("5c 사용자 미러아머, 반사한 쪽(느림) 행동 전", { ...A0, s: SP.아머까오, a: AB.미러 }, SLOW);
add("6 사용자 방음(반사된 소리 기술)", { ...A0, a: AB.방음 }, FAST);
add("7 사용자 클리어바디", { ...A0, a: AB.클바 }, FAST);
add("8 사용자 승기", { ...A0, a: AB.승기 }, FAST);
add("8b 사용자 승기 + 공격 −6(특공 하락이 승기로 상쇄)", { ...A0, a: AB.승기 }, FAST, { aStages: { atk: -6 } });
add("9 사용자 하양허브", { ...A0, item: IT.하양 }, FAST);
add("5d 사용자 미러아머 + 반사한 쪽(느림) 공격·특공 −6", { ...A0, s: SP.아머까오, a: AB.미러 }, SLOW, { bStages: m6 });
add("8n 별건 확인: 반사 없음, 상대 승기", A0, { s: SP.잠만보, a: AB.승기, moves: [M.칼춤] });
add("9n 별건 확인: 반사 없음, 상대 하양허브", A0, { s: SP.잠만보, a: AB.지방, item: IT.하양, moves: [M.칼춤] });
add("대조 반사 없음", A0, { s: SP.잠만보, a: AB.지방, moves: [M.칼춤] });
add("대조2 반사 없음, 상대 미러아머 + 사용자 −6(기존 경로)", A0, { s: SP.아머까오, a: AB.미러, moves: [M.칼춤] }, { aStages: m6 });

const filler = { s: SP.잠만보, a: AB.지방, moves: [M.칼춤] };
function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: 0 HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([sc.a, filler].map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import((sc.prep.solo ? [sc.b] : [sc.b, filler]).map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const a = b.p1.active[0], d = b.p2.active[0];
  Object.assign(a.boosts, sc.prep.aStages ?? {});
  Object.assign(d.boosts, sc.prep.bStages ?? {});
  const n0 = b.log.length;
  b.makeChoices("move 1", "move 1");
  const req = [];
  for (let g = 0; b.requestState === "switch" && g < 3; g++) {
    const need = [b.p1, b.p2].map((s) => !!s.activeRequest?.forceSwitch);
    req.push(need.map((x, i) => (x ? (i ? "b" : "a") : "")).join(""));
    b.makeChoices(need[0] ? "switch 2" : "default", need[1] ? "switch 2" : "default");
  }
  const log = b.log.slice(n0).filter((l) => /^\|(move|-fail|cant|-activate|-boost|-unboost|-immune|-ability|switch|-enditem|-clearnegativeboost)\|/.test(l)).map((l) => l.replace(/p[12]a: /g, "").replace(/\|\d+\/\d+.*$/, "")).join(" ");
  const aa = b.p1.active[0], dd = b.p2.active[0];
  return `교체요청=${req.join(",") || "-"} a=${aa.species.name}(atk${aa.boosts.atk},spa${aa.boosts.spa}) b=${dd.species.name}(atk${dd.boosts.atk},spa${dd.boosts.spa}) :: ${log}`;
}

const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => E.data.getMove(x[0])) });
  const A = [sc.a, filler].map(mk), D = (sc.prep.solo ? [sc.b] : [sc.b, filler]).map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  Object.assign(st.a.stages, sc.prep.aStages ?? {});
  Object.assign(st.b.stages, sc.prep.bStages ?? {});
  st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
  let o = E.rt.runTurn(st, { kind: "move", move: A[0].moves[0] }, { kind: "move", move: D[0].moves[0] }, rnd);
  const req = [], acts = [];
  const dump = (r) => (r?.actions ?? []).forEach((x) => acts.push(`${x.actor}:${x.move?.name}${x.bouncedMoveName ? "[반사]" : ""}${x.blockedReason ? "[" + x.blockedReason + "]" : ""}${x.opponentStatDrops?.length ? "[하락" + x.opponentStatDrops.map((d) => d.stat ?? d).join("/") + "]" : ""}${x.reflectedStatDrops?.length ? "[반사하락" + x.reflectedStatDrops.map((d) => d.stat ?? d).join("/") + "]" : ""}`));
  for (let g = 0; "awaitingSelfSwitch" in o && g < 4; g++) {
    req.push(o.awaitingSelfSwitch.side);
    o = E.rt.resumeTurn(o._ctx, 1);
  }
  dump(o.result ?? o.partialResult);
  const sw = (o.result?.switches ?? []).map((s) => `${s.side}:${s.outPokemonId}→${s.inPokemonId ?? s.toIndex}`).join(" ");
  st = o.nextState;
  const who = (side) => side.party ? side.party[side.activeIndex] : side;
  const aa = who(st.a), bb = who(st.b);
  return `교체요청=${req.join(",") || "-"} a=${aa.slot?.pokemonId}(atk${aa.stages.atk},spa${aa.stages.spa}) b=${bb.slot?.pokemonId}(atk${bb.stages.atk},spa${bb.stages.spa}) :: ${acts.join(" ")} | 교체 ${sw || "-"}`;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { console.log(`  SD   ${runSD(sc)}`); } catch (e) { console.log("  SD ERR " + e.stack.slice(0, 300)); }
  for (const E of engines) {
    const tag = /f105-rec/.test(E.root) ? "설계" : /f105-ext/.test(E.root) ? "권고" : "기준";
    try { console.log(`  ${tag} ${runEN(E, sc)}`); } catch (e) { console.log(`  ${tag} ERR ` + e.stack.slice(0, 400)); }
  }
}
for (const E of engines) await E.server.close();
