// fix-102 검수 — SD(965a535) vs 엔진 runTurn. node fix102-review-run.mjs <SD 빌드> <저장소...>
// a = 잠만보(느림, 우격다짐 등), b = 후딘(빠름). 효과 비교는 확률 전부 성공(SD randomChance, 엔진 난수 0.05, 급소 없음), "피해" 장면은 최대 난수.
// 경로에 f102-rec / f102-ext가 있으면 "설계" / "권고"로 표시한다.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const toID = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const P = (k, e) => [k, e];
const MV = Object.fromEntries([["물거품아리아","Sparkling Aria"],["트라이어택","Tri Attack"],["페이탈클로","Dire Claw"],["질투의불꽃","Burning Jealousy"],["섬뜩한주문","Eerie Spell"],["비검천중파","Ceaseless Edge"],["암석액스","Stone Axe"],["스케일샷","Scale Shot"],["열탕","Scald"],["열사의대지","Scorching Sands"],["고속스핀","Rapid Spin"],["킬러스핀","Mortal Spin"],["일렉트로빔","Electro Shot"],["칼춤","Swords Dance"],["대타출동","Substitute"],["방어","Protect"],["불꽃펀치","Fire Punch"]].map(([k,e])=>[k,P(k,e)]));
const AB = { 우격: P("우격다짐","Sheer Force"), 없음: P("면역","Immunity"), 인분: P("인분","Shield Dust"), 정신: P("정신력","Inner Focus"), 틀깨: P("틀깨기","Mold Breaker") };
const IT = { 구슬: P("생명의구슬","Life Orb"), 방울: P("조개껍질방울","Shell Bell") };
const SEVEN = ["물거품아리아","트라이어택","페이탈클로","질투의불꽃","섬뜩한주문","비검천중파","암석액스"];
const S = [];
const add = (id, move, o = {}) => S.push({ id, move, a: "우격", b: "정신", bMove: "칼춤", ...o });
const prepOf = (m) => (m === "물거품아리아" ? { bStatus: "brn" } : {});
for (const m of SEVEN) add(`SF ${m}`, m, prepOf(m));
for (const m of SEVEN) add(`대조(면역 특성) ${m}`, m, { a: "없음", ...prepOf(m) });
for (const m of SEVEN) add(`인분 ${m}`, m, { a: "없음", b: "인분", ...prepOf(m) });
add("SF 스케일샷", "스케일샷");
for (const m of ["열탕","열사의대지"]) for (const a of ["우격","없음"]) add(`${a === "우격" ? "SF" : "대조"} ${m} → 얼음 상대(공격자가 먼저)`, m, { a, bStatus: "frz", aSp: ["후딘","Alakazam"], bSp: ["잠만보","Snorlax"] });
add("인분 열탕 → 얼음 상대(공격자가 먼저)", "열탕", { a: "없음", b: "인분", bStatus: "frz", aSp: ["후딘","Alakazam"], bSp: ["잠만보","Snorlax"] });
add("SF 불꽃펀치 + 조개껍질방울", "불꽃펀치", { item: "방울", aHp: 100 });
add("대조 불꽃펀치 + 조개껍질방울", "불꽃펀치", { a: "없음", item: "방울", aHp: 100 });
add("SF 고속스핀 + 내 편 스텔스록", "고속스핀", { aRocks: true });
add("SF 킬러스핀 + 내 편 스텔스록", "킬러스핀", { aRocks: true });
add("대조 고속스핀 + 내 편 스텔스록", "고속스핀", { a: "없음", aRocks: true });
add("SF 암석액스 + 생명의구슬", "암석액스", { item: "구슬" });
add("SF 암석액스 + 조개껍질방울", "암석액스", { item: "방울", aHp: 100 });
add("SF 일렉트로빔(2턴) + 생명의구슬", "일렉트로빔", { item: "구슬", turns: 2 });
add("대조 일렉트로빔(2턴) + 생명의구슬", "일렉트로빔", { a: "없음", item: "구슬", turns: 2 });
for (const m of ["암석액스","비검천중파"]) {
  add(`대조 ${m} → 대타`, m, { a: "없음", bMove: "대타출동" });
  add(`대조 ${m} → 방어`, m, { a: "없음", bMove: "방어" });
  add(`대조 ${m} → 빗나감`, m, { a: "없음", miss: true });
}
add("틀깨기 × 인분 트라이어택", "트라이어택", { a: "틀깨", b: "인분" });
for (const m of ["스케일샷","암석액스","트라이어택","열탕","고속스핀","일렉트로빔"]) for (const a of ["우격","없음"]) add(`피해 ${a === "우격" ? "SF" : "대조"} ${m}`, m, { a, dmg: true, turns: m === "일렉트로빔" ? 2 : 1 });

function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (s, ab, item, moves) => `${s}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n${moves.map((x) => "- " + x).join("\n")}`;
  const bench = t("Snorlax", "Immunity", null, ["Swords Dance"]);
  b.setPlayer("p1", { team: Teams.import([t(sc.aSp?.[1] ?? "Snorlax", AB[sc.a][1], sc.item && IT[sc.item][1], [MV[sc.move][1]]), bench].join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([t(sc.bSp?.[1] ?? "Alakazam", AB[sc.b][1], null, [MV[sc.bMove][1]]), bench].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.random = sc.dmg ? (m, n) => (m === undefined ? 0.999 : n === undefined ? m - 1 : n - 1) : (m, n) => (m === undefined ? 0 : n === undefined ? 0 : m);
  b.randomChance = sc.miss ? () => false : sc.dmg ? (n, m) => m === 100 : (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 5));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (sc.bStatus) { d.setStatus(sc.bStatus, a); if (sc.bStatus === "frz") d.statusState.time = 9; }
  if (sc.aRocks) b.p1.addSideCondition("stealthrock", d);
  if (sc.aHp) a.sethp(sc.aHp);
  const dmg = []; const n0 = b.log.length;
  for (let i = 0; i < (sc.turns ?? 1); i++) { const h = d.hp; b.makeChoices("move 1", "move 1"); dmg.push(h - d.hp); }
  if (sc.dmg) return `피해=${dmg.at(-1)}`;
  const st = (x) => Object.entries(x.boosts).filter(([, v]) => v).map(([k, v]) => k + (v > 0 ? "+" : "") + v).join(",") || "-";
  const hz = (s) => ["stealthrock", "spikes"].filter((k) => s.sideConditions[k]).join(",") || "-";
  const cure = b.log.slice(n0).filter((l) => /^\|-curestatus\|p2a/.test(l)).map((l) => l.split("|").slice(3).join("|")).join(";");
  return `${cure ? "[b치료 " + cure + "] " : ""}b상태=${d.status || "-"} b편설치=${hz(b.p2)} a편설치=${hz(b.p1)} a랭크=${st(a)} bPP=${d.moveSlots[0].pp}/${d.moveSlots[0].maxpp} a HP감소=${a.maxhp - a.hp}`;
}
const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const mk = (s, ab, item, moves) => ({ slot: { pokemonId: s, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: moves.map((m) => { const x = E.data.getMove(m); if (!x) throw new Error("기술 없음 " + m); return x; }) });
  const bench = () => mk("잠만보", "면역", null, ["칼춤"]);
  const A = [mk(sc.aSp?.[0] ?? "잠만보", AB[sc.a][0], sc.item ? IT[sc.item][0] : null, [sc.move]), bench()], B = [mk(sc.bSp?.[0] ?? "후딘", AB[sc.b][0], null, [sc.bMove]), bench()];
  const rnd = () => (sc.dmg || sc.miss ? 0.999 : 0.05);
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } }, rnd);
  if (sc.bStatus) st.b.status = { condition: { brn: "burn", frz: "freeze" }[sc.bStatus], turnsElapsed: 0 };
  if (sc.aRocks) st.sideA.hazards.stealthRock = true;
  if (sc.aHp) st.a.currentHp = sc.aHp;
  if (!sc.miss) st.a.accuracyStages.accuracy = 6;
  let last;
  for (let i = 0; i < (sc.turns ?? 1); i++) {
    const o = E.rt.runTurn(st, { kind: "move", move: A[0].moves[0] }, { kind: "move", move: B[0].moves[0] }, rnd);
    st = o.nextState ?? o.partialResult; last = o.result?.actions.find((x) => x.actor === "a");
  }
  if (sc.dmg) return `피해=${last?.damage ?? 0}${last?.sheerForceAbilityName ? " [우격 문구]" : ""}`;
  const stg = Object.entries({ ...st.a.stages, ...st.a.accuracyStages, accuracy: 0 }).filter(([, v]) => v).map(([k, v]) => k + (v > 0 ? "+" : "") + v).join(",") || "-";
  const hz = (s) => [s.hazards.stealthRock && "stealthrock", s.hazards.spikesLayers && "spikes"].filter(Boolean).join(",") || "-";
  const bm = B[0].moves[0];
  const cure = last?.curedStatusTarget === "opponent" ? `[a가 b 치료 ${last.curedStatus}] ` : "";
  return `${cure}b상태=${st.b.status.condition ?? "-"} b편설치=${hz(st.sideB)} a편설치=${hz(st.sideA)} a랭크=${stg} bPP=${st.b.remainingPp[bm.id]}/${bm.pp} a HP감소=${st.a.maxHp - st.a.currentHp}${last?.sheerForceAbilityName ? " [우격 문구]" : ""}`;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { console.log(`  SD   ${runSD(sc)}`); } catch (e) { console.log("  SD ERR " + e.message.slice(0, 200)); }
  for (const E of engines) {
    const tag = /f102-ext/.test(E.root) ? "권고" : /f102-rec/.test(E.root) ? "설계" : "기준";
    try { console.log(`  ${tag} ${runEN(E, sc)}`); } catch (e) { console.log(`  ${tag} ERR ` + e.stack.slice(0, 300)); }
  }
}
for (const E of engines) await E.server.close();
