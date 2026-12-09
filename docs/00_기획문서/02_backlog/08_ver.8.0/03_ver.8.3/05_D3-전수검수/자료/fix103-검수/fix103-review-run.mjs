// fix-103 검수 — SD(965a535) vs 엔진 runTurn. node fix103-review-run.mjs <SD 빌드> <저장소...>
// 난수는 "0.999"로 맞춘다: SD randomChance(n,m)는 n>=m일 때만 참, random은 최대값 / 엔진 난수 0.999(급소·추가효과 없음, 피해 최대).
// 매 턴: a·b 피해, b 방어 상태(엔진 activeProtect / SD 해당 volatile·sideCondition), b 연속 카운터(엔진 protectStreak / SD stall counter), 해제 로그.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const MV = { 페인트: "Feint", 고스트다이브: "Phantom Force", 악의파동: "Dark Pulse", 방어: "Protect", 판별: "Detect", 킹실드: "King's Shield", 니들가드: "Spiky Shield", 토치카: "Baneful Bunker", 패스트가드: "Quick Guard", 버티기: "Endure", 칼춤: "Swords Dance" };
const SP = { 루카리오: "Lucario", 팬텀: "Gengar", 후딘: "Alakazam", 잠만보: "Snorlax" };
const S = [];
const add = (id, o) => S.push({ a: "루카리오", aMoves: ["페인트", "악의파동"], b: "후딘", ...o, id });
for (const p of ["방어", "판별", "킹실드", "니들가드", "토치카"]) add(`1·2 페인트 → ${p} / 다음 턴 ${p}`, { bMoves: [p], turns: [[0, 0], [1, 0]] });
add("3 페인트 → 패스트가드 / 다음 턴 방어", { bMoves: ["패스트가드", "방어"], turns: [[0, 0], [1, 1]] });
add("4 페인트 → 버티기(HP 1) / 다음 턴 방어", { bMoves: ["버티기", "방어"], bHp: 1, turns: [[0, 0], [1, 1]] });
add("4b 페인트 → 버티기(HP 가득) / 다음 턴 방어", { bMoves: ["버티기", "방어"], turns: [[0, 0], [1, 1]] });
const PF = { a: "팬텀", aMoves: ["고스트다이브", "악의파동"], b: "루카리오" };
add("5 고스트다이브 2턴째 → 방어 / 다음 턴 방어", { ...PF, bMoves: ["칼춤", "방어"], turns: [[0, 0], [0, 1], [1, 1]] });
add("5b 고스트다이브 2턴째 → 킹실드(접촉) / 다음 턴 킹실드", { ...PF, bMoves: ["칼춤", "킹실드"], turns: [[0, 0], [0, 1], [1, 1]] });
add("5c 고스트다이브 2턴째 → 패스트가드(우선도 0이라 원래 안 막힘) / 다음 턴 방어", { ...PF, bMoves: ["칼춤", "패스트가드", "방어"], turns: [[0, 0], [0, 1], [1, 2]] });
add("6 페인트 → 고스트(팬텀) 방어 / 다음 턴 방어", { b: "팬텀", bMoves: ["방어"], turns: [[0, 0], [1, 0]] });
add("6b 고스트다이브 → 노말(잠만보) 방어 / 다음 턴 방어", { ...PF, b: "잠만보", bMoves: ["칼춤", "방어"], turns: [[0, 0], [0, 1], [1, 1]] });
add("7 페인트 빗나감(명중 −6) → 방어 / 다음 턴 방어", { bMoves: ["방어"], aAcc: -6, turns: [[0, 0], [1, 0]] });
add("대조 페인트 → 방어 없음", { bMoves: ["칼춤"], turns: [[0, 0]] });
add("대조 악의파동 → 방어 / 다음 턴 방어", { bMoves: ["방어"], turns: [[1, 0], [1, 0]] });

const PROT = ["protect", "detect", "kingsshield", "spikyshield", "banefulbunker", "endure"];
function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (s, moves) => `${SP[s]}\nAbility: No Ability\nLevel: 50\n${moves.map((x) => "- " + MV[x]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([t(sc.a, sc.aMoves), t("잠만보", ["칼춤"])].join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([t(sc.b, sc.bMoves), t("잠만보", ["칼춤"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.random = (m, n) => (m === undefined ? 0.999 : n === undefined ? m - 1 : n - 1);
  b.randomChance = (n, m) => n >= m;
  const a = b.p1.active[0], d = b.p2.active[0];
  if (sc.bHp) d.sethp(sc.bHp);
  if (sc.aAcc) a.boosts.accuracy = sc.aAcc;
  const out = [];
  for (const [i, j] of sc.turns) {
    const ha = a.hp, hb = d.hp, n0 = b.log.length;
    b.makeChoices(`move ${i + 1}`, `move ${j + 1}`);
    const L = b.log.slice(n0);
    const prot = [...PROT.filter((k) => d.volatiles[k]), ...(b.p2.sideConditions.quickguard ? ["quickguard"] : [])].join(",") || "-";
    const brk = L.some((l) => /^\|-activate\|p2a.*(move: Feint|\[broken\])/.test(l));
    const blocked = L.some((l) => /^\|-activate\|p2a.*(Protect|Detect|King's Shield|Spiky Shield|Baneful Bunker|Quick Guard)/.test(l) && !/Feint|broken/.test(l));
    out.push(`b−${hb - d.hp} a−${ha - a.hp}${blocked ? " 막힘" : ""}${brk ? " [해제]" : ""} 방어=${prot} stall=${d.volatiles.stall?.counter ?? 0} a공=${a.boosts.atk}`);
  }
  return out.join(" | ");
}
const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const mk = (s, moves) => ({ slot: { pokemonId: s, moves: [...moves, null, null, null, null].slice(0, 4), ability: null, item: null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: moves.map((m) => { const x = E.data.getMove(m); if (!x) throw new Error("기술 없음 " + m); return x; }) });
  const A = [mk(sc.a, sc.aMoves), mk("잠만보", ["칼춤"])], B = [mk(sc.b, sc.bMoves), mk("잠만보", ["칼춤"])];
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } }, rnd);
  if (sc.bHp) st.b.currentHp = sc.bHp;
  if (sc.aAcc) st.a.accuracyStages.accuracy = sc.aAcc;
  const out = [];
  for (const [i, j] of sc.turns) {
    const ha = st.a.currentHp, hb = st.b.currentHp;
    const o = E.rt.runTurn(st, { kind: "move", move: A[0].moves[i] }, { kind: "move", move: B[0].moves[j] }, rnd);
    st = o.nextState ?? o.partialResult;
    const acts = o.result?.actions ?? [];
    const aAct = acts.find((x) => x.actor === "a");
    const blocked = !!aAct?.blockedByProtectMoveName || aAct?.blockedReason === "protect";
    out.push(`b−${hb - st.b.currentHp} a−${ha - st.a.currentHp}${blocked ? " 막힘" : ""}${aAct?.brokeProtectMoveName ? " [해제]" : ""} 방어=${st.b.activeProtect ? st.b.activeProtect.moveName + "(" + st.b.activeProtect.effect + ")" : "-"} streak=${st.b.protectStreak ?? 0} a공=${st.a.stages.atk}`);
  }
  return out.join(" | ");
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { console.log(`  SD   ${runSD(sc)}`); } catch (e) { console.log("  SD ERR " + e.message.slice(0, 200)); }
  for (const E of engines) {
    const tag = /f103-ext/.test(E.root) ? "권고" : /f103-rec/.test(E.root) ? "설계" : "기준";
    try { console.log(`  ${tag} ${runEN(E, sc)}`); } catch (e) { console.log(`  ${tag} ERR ` + e.stack.slice(0, 300)); }
  }
}
for (const E of engines) await E.server.close();
