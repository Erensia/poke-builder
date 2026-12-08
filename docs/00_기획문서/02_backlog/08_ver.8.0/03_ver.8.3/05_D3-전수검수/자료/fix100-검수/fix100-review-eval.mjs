// fix-100 검수 — 평가기(evaluateSlotMatchup) 최대 피해 vs 엔진. node fix100-review-eval.mjs <저장소...>
import { pathToFileURL } from "node:url";
for (const root of process.argv.slice(2)) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const pts = (hp = 0) => ({ hp, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (id, ab, mv, item = null, hp = 0) => ({ pokemonId: id, moves: [mv, null, null, null], ability: ab, item, nature: null, points: pts(hp) });
  const run = (name, A, mv, D, opt = {}) => {
    const r = ev.evaluateSlotMatchup(A, data.getMove(mv), D, opt);
    const max = r?.damageParts ? Math.max(...df.damageRollTotals(r.damageParts, r.defenseStat)) : null;
    console.log(`  ${name}: 최대 ${max}  결정력 ${r?.offensePower?.toFixed(1)}`);
  };
  console.log(root);
  run("S28 단단한발톱 탁떨 → 먹다남은음식(SD 87)", slot("나이킹", "단단한발톱", "탁쳐서떨구기"), "탁쳐서떨구기", slot("잠만보", "두꺼운지방", "칼춤", "먹다남은음식"));
  run("S28b +검은안경(SD 104)", slot("나이킹", "단단한발톱", "탁쳐서떨구기", "검은안경"), "탁쳐서떨구기", slot("잠만보", "두꺼운지방", "칼춤", "먹다남은음식"));
  run("S28c 특성 없음(SD 67)", slot("나이킹", "프레셔", "탁쳐서떨구기"), "탁쳐서떨구기", slot("잠만보", "두꺼운지방", "칼춤", "먹다남은음식"));
  run("S32b 해수 121/165(SD 61)", slot("거북왕", "급류", "해수스파우팅", null, 11), "해수스파우팅", slot("잠만보", "두꺼운지방", "칼춤"), { attackerHpFraction: 121 / 165 });
  await server.close();
}
