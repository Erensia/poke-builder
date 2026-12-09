// fix-103 검수 R6(별건) 확인: 타입 무효 기술이 대타에 "맞은" 것으로 처리되는지. node fix103-review-sub-immune.mjs <SD> <저장소>
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
{ const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1,2,3,4] });
  const t = (s, m) => `${s}\nAbility: No Ability\nLevel: 50\n${m.map((x) => "- " + x).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([t("Lucario", ["Rapid Spin"]), t("Snorlax", ["Swords Dance"])].join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([t("Gengar", ["Swords Dance"]), t("Snorlax", ["Swords Dance"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.p2.active[0].addVolatile("substitute"); b.p1.addSideCondition("stealthrock", b.p2.active[0]);
  b.makeChoices("move 1", "move 1"); console.log("SD   a스피드", b.p1.active[0].boosts.spe, "a편 스텔스록", !!b.p1.sideConditions.stealthrock, "대타", !!b.p2.active[0].volatiles.substitute); }
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts"), S = await server.ssrLoadModule("/src/lib/battle/state.ts"), rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const mk = (s, ms) => ({ slot: { pokemonId: s, moves: [...ms, null, null, null].slice(0, 4), ability: null, item: null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: ms.map((m) => data.getMove(m)) });
const A = [mk("루카리오", ["고속스핀"]), mk("잠만보", ["칼춤"])], B = [mk("팬텀", ["칼춤"]), mk("잠만보", ["칼춤"])];
const rnd = () => 0.5;
let st = S.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } }, rnd);
st.b.substituteHp = 50; st.sideA.hazards.stealthRock = true;
const o = rt.runTurn(st, { kind: "move", move: A[0].moves[0] }, { kind: "move", move: B[0].moves[0] }, rnd); const n = o.nextState;
const act = o.result.actions.find((x) => x.actor === "a");
console.log("엔진 a스피드", n.a.stages.spe, "a편 스텔스록", !!n.sideA.hazards.stealthRock, "대타HP", n.b.substituteHp, "hitSubstitute", act.hitSubstitute, "상성", act.typeEffectiveness);
await server.close();
