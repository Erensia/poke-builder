// fix-101 검수 — AI effectMoveFails(앙코르·사슬묶기). node fix101-review-ai.mjs <저장소...>
import { pathToFileURL } from "node:url";
for (const root of process.argv.slice(2)) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
  const data = await server.ssrLoadModule("/src/lib/data.ts"), S = await server.ssrLoadModule("/src/lib/battle/state.ts"), AI = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const mk = (id, moves) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability: null, item: null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: moves.map((m) => data.getMove(m)) });
  const A = mk("팬텀", ["앙코르", "사슬묶기"]), B = mk("잠만보", ["앙코르", "칼춤", "잠꼬대"]);
  const base = () => S.createBattleState({ a: { slots: [A.slot], movesList: [A.moves] }, b: { slots: [B.slot], movesList: [B.moves] } }, () => 0.5);
  const cases = [["직전 앙코르", "앙코르"], ["직전 잠꼬대", "잠꼬대"], ["직전 칼춤", "칼춤"], ["직전 칼춤 PP 0", "칼춤", 0], ["직전 발버둥", "발버둥"]];
  const out = [];
  for (const [label, last, pp] of cases) {
    const st = base(); st.b.lastMoveId = last; if (pp !== undefined) st.b.remainingPp[last] = pp;
    out.push(`${label}: 앙코르 ${AI.effectMoveFails(st, "a", data.getMove("앙코르")) ? "실패" : "성공"} / 사슬묶기 ${AI.effectMoveFails(st, "a", data.getMove("사슬묶기")) ? "실패" : "성공"}`);
  }
  console.log(`## ${root}\n  ` + out.join("\n  "));
  await server.close();
}
