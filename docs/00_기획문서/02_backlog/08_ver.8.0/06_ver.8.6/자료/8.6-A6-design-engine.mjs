import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import path from "node:path";
const [root, scenes, patch] = process.argv.slice(2); const { S } = createRequire(import.meta.url)(path.resolve(scenes));
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js"));
const rep = (code, a, b) => { if (!code.includes(a)) throw new Error("patch miss " + a); return code.replace(a, () => b); };
const plugin = { name: "a6", enforce: "pre", transform(code, id) {
  code = code.replace(/\r\n/g, "\n");
  if (id.endsWith("battle/switching.ts")) return rep(code, "function applyOpponentStatDrop(", "export function applyOpponentStatDrop(");
  if (id.endsWith("battle/preHitEffects.ts")) return 'import { applyOpponentStatDrop } from "./switching";\n' + rep(rep(code,
    "c.attacker.stages = applyStageDelta(c.attacker.stages, ap.contactPenalty.stat, contraryDelta(c.attacker, ap.contactPenalty.delta));",
    "applyOpponentStatDrop(c.attacker, c.defender, ap.contactPenalty.stat, -ap.contactPenalty.delta, []);"), "      c.protectContactPenaltyMoveName = ap.moveName;\n    }\n    // 니들가드", "    }\n    // 니들가드");
} };
const server = await createServer({ root, plugins: patch ? [plugin] : [], server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pokemon = JSON.parse(readFileSync(root + "/src/data/pokemon.json", "utf8"));
  const pid = (n) => pokemon.find((p) => p.name === n).id;
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const out = {};
  for (const s of S) {
    const side = (name, ab, mv, item) => { const list = [[name, ab, mv, item], ["아머까오", "프레셔", "광합성", null]];
      return { slots: list.map(([p, a, v, i]) => ({ pokemonId: pid(p), moves: [v, null, null, null], ability: a, item: i, nature: null, points: pts })), movesList: list.map(([, , v]) => [data.getMove(v)]) }; };
    let st = state.createBattleState({ a: side(s.sp[0], s.ab[0], "깨물어부수기", s.ia?.[0] ?? null), b: side("킬가르도", "배틀스위치", "킹실드", s.ib?.[0] ?? null) });
    st.a.stages = { ...st.a.stages, atk: s.atk };
    st = rt.runTurn(st, { kind: "move", move: data.getMove("깨물어부수기") }, { kind: "move", move: data.getMove("킹실드") }, () => 0.5).nextState;
    const sh = (p) => Object.entries({ ...p.stages, ...p.accuracyStages }).filter(([, v]) => v).map(([k, v]) => k + (v > 0 ? "+" : "") + v).join(" ") || "-";
    const has = (p) => (p.currentItemId && !p.itemConsumed ? 1 : 0);
    out[s.n] = sh(st.a) + " | " + sh(st.b) + " | " + has(st.a) + has(st.b);
  }
  console.log(JSON.stringify(out));
} finally { await server.close(); }
