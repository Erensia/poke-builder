// regress 무작위 빌드(scripts/battle-ai-sim.mjs makeSlot, 환경변수 없음)만 재현해 fix-117 기술이 든 판을 센다(배틀은 돌리지 않음). 저장소 루트에서 `node <이 파일>`
import { pathToFileURL } from "node:url";
const root = process.cwd();
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
function mulberry32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const heldItems = data.ITEMS.filter((i) => i.category === "held-item");
const pool = data.POKEMON.filter((p) => (p.learnset ?? []).filter((m) => data.getMove(m)).length >= 4);
const statKeys = ["hp", "atk", "def", "spa", "spd", "spe"];
function makeSlot(rng) {
  const p = pick(rng, pool); const learn = [...new Set(p.learnset.filter((m) => data.getMove(m)))]; const moves = [];
  while (moves.length < 4) { const m = pick(rng, learn); if (!moves.includes(m)) moves.push(m); }
  const abilities = [...(p.abilities ?? []), ...(p.hiddenAbility ? [p.hiddenAbility] : [])];
  let item = rng() < 0.8 ? pick(rng, heldItems).id : null;
  if (p.megaEvolutions?.length && rng() < 0.4) item = pick(rng, p.megaEvolutions).megaStone ?? item;
  const a = pick(rng, statKeys); pick(rng, statKeys); if (abilities.length) pick(rng, abilities); pick(rng, data.NATURES);
  return { id: p.id, moves, item };
}
const hits = { 지휘: [], 데코레이션: [], 철구부유: [] };
for (let s = 1; s <= 20000; s++) {
  const r = mulberry32(s ^ 0x9e3779b9);
  const slots = [0, 1, 2, 3, 4, 5].map(() => makeSlot(r));
  if (slots.some((x) => x.moves.includes("지휘"))) hits.지휘.push(s);
  if (slots.some((x) => x.moves.includes("데코레이션"))) hits.데코레이션.push(s);
  if (slots.some((x) => x.moves.includes("전자부유") && x.item === "검은철구")) hits.철구부유.push(s);
}
for (const [k, v] of Object.entries(hits)) console.log(k, v.length, "≤200:", v.filter((s) => s <= 200).length, v.slice(0, 12).join(" "));
await server.close();
