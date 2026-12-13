import { createServer } from "file:///home/claude/pb/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: "/home/claude/pb", server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const slot = (id, ab, item) => ({ pokemonId: id, ability: ab, nature: null, points: pts, item, moves: [] });
  for (const [mv, def, item] of [["하이퍼보이스","잠만보","카리열매"],["하이퍼보이스","잠만보",null],["하이퍼보이스","아머까오","카리열매"],["하이퍼보이스","팬텀","카리열매"],["지진","잠만보","카리열매"],["화염방사","메타그로스","오카열매"],["화염방사","메타그로스",null]]) {
    const r = ev.evaluateSlotMatchup(slot("한카리아스","먹보",null), data.getMove(mv), slot(def,"먹보",item));
    console.log(mv, def, item, r ? { berryBulk: r.berryBulkMultiplier, berryApplied: r.berryAppliedMultiplier, offense: Math.round(r.offensePower), dmg: r.damageParts ? JSON.stringify(r.damageParts).slice(0,120) : null } : null);
  }
} finally { await server.close(); }
