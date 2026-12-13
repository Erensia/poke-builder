// fix-104 검수 — AI 흉내쟁이 평가: 직전 기술이 충전 기술일 때 갈래 옵션이 직접 쓴 충전 기술과 같은 평가(턴 비용)를 받는지.
// node fix104-review-ai.mjs <저장소...>
import { pathToFileURL } from "node:url";
for (const root of process.argv.slice(2)) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  const data = await server.ssrLoadModule("/src/lib/data.ts"), S = await server.ssrLoadModule("/src/lib/battle/state.ts"), ev = await server.ssrLoadModule("/src/lib/battle/ai/evaluator.ts");
  const mk = (id, moves, ability) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item: null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: moves.map((m) => data.getMove(m)) });
  const A = [mk("잠만보", ["칼춤"], "두꺼운지방")], B = [mk("레파르다스", ["흉내쟁이", "솔라빔", "깨물어부수기"], "유연")];
  const st = S.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } }, () => 0.5);
  st.lastMoveUsedId = "솔라빔";
  const opts = ev.evaluateOptions(st, "b");
  const show = (o) => o && `hitsToKill=${o.hitsToKill?.expected?.toFixed?.(2)} worst=${JSON.stringify(o.hitsToKill?.worstCase)} dmg=${o.damageFraction?.toFixed?.(3) ?? "-"}`;
  const direct = opts.find((o) => o.move?.name === "솔라빔");
  const cc = opts.find((o) => o.copycat);
  console.log(`[${/f104-ext/.test(root) ? "권고" : /f104-rec/.test(root) ? "설계" : "기준"}] 직접 솔라빔 ${show(direct)}`);
  for (const b of cc?.copycat?.branches ?? []) console.log(`   흉내쟁이 갈래 w=${b.weight.toFixed(2)} ${b.option ? b.option.move.name + " " + show(b.option) : "실패(한 턴 날림)"}`);
  await server.close();
}
