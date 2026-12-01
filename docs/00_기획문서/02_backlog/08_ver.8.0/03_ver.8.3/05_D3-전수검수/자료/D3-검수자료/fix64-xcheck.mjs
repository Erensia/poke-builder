// fix-64 검수: Showdown 변화기 대상(target) ↔ 엔진 needsLivingTarget / isOpponentTargetingMove 전수 대조. poke-builder 루트에서 실행.
import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js"; import { createRequire } from "module";
const require = createRequire(import.meta.url);
const ko2sd = require("/home/claude/work/komap.cjs");
const { Dex } = require("/home/claude/ps/dist/sim"); const dex = Dex.forFormat(Dex.formats.get("gen9championsbssregmc"));
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const fe = await server.ssrLoadModule("/src/lib/fieldEffects.ts");
  const moves = require(process.cwd() + "/src/data/moves.json");
  const FOE = new Set(["normal", "adjacentFoe", "allAdjacentFoes", "any", "randomNormal", "allAdjacent"]);
  const rows = { leak: [], over: [], ok: 0 };
  for (const m of moves) {
    if (m.category !== "status") continue;
    const sd = dex.moves.get(ko2sd[m.id.replace(/\s/g, "")]);
    let t = sd.target;
    // 저주: 고스트 사용자면 상대 대상(onModifyMove). 엔진 표기와 같이 따로 본다.
    const sdFoe = FOE.has(t);
    const nl = fe.needsLivingTarget(m), ot = fe.isOpponentTargetingMove(m);
    const tag = `${m.id}(${sd.name},${t})`;
    if (sdFoe && !nl) rows.leak.push(tag + (ot ? "" : ""));
    else if (!sdFoe && nl) rows.over.push(tag);
    else rows.ok++;
  }
  console.log("일치", rows.ok);
  console.log("Showdown 상대 대상인데 needsLivingTarget=false(새어 나감):", rows.leak.length, rows.leak.join(", "));
  console.log("Showdown 상대 대상 아닌데 needsLivingTarget=true(과차단):", rows.over.length, rows.over.join(", "));
} finally { await server.close(); }
