const ROOT = process.argv[2];
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const mk = (sp, ab, moves, item = null) => ({ slot: { pokemonId: sp, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: pts }, moves: moves.map((x) => data.getMove(x)) });
const rnd = () => 0.999;
for (const [name, hb] of [["벌레먹기 풀HP 자뭉열매", false], ["벌레먹기 봉인 자뭉열매", true]]) {
  const A = [mk("핫삼", "테크니션", ["벌레먹기"])], D = [mk("잠만보", "두꺼운지방", ["칼춤"], "자뭉열매")];
  let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  if (hb) { st.a.volatile = { active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 5 } } }; st.a.currentHp -= 30; }
  const o = rt.runTurn(st, { kind: "move", move: A[0].moves[0] }, { kind: "move", move: D[0].moves[0] }, rnd);
  const act = o.result.actions.find((x) => x.actor === "a");
  console.log(name, JSON.stringify(act.itemEffect ?? act.flingEffect ?? null));
}
await server.close();
