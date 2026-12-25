// node 8.6-A8-design-engine.mjs <poke-builder> <장면.cjs> <sd.json> [patch]  — a의 lastTurnMoveFailed를 Showdown과 비교
import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import path from "node:path";
const [root, scenes, sdPath, patch] = process.argv.slice(2);
const { S } = createRequire(import.meta.url)(path.resolve(scenes)); const sd = JSON.parse(readFileSync(sdPath, "utf8"));
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js"));
const rep = (code, a, b) => { if (!code.includes(a)) throw new Error("patch miss " + a); return code.replace(a, () => b); };
const plugin = { name: "a8", enforce: "pre", transform(code, id) {
  code = code.replace(/\r\n/g, "\n");
  if (id.endsWith("battle/mirroredEffects.ts")) return rep(code, "if (targetedSelf) c.protectSucceeded = true;\n      else c.protectFailed = true;", "if (targetedSelf) c.protectSucceeded = true;\n      else { c.protectFailed = true; c.protectIdle = true; }").replace("protectFailed: c.protectFailed,", "protectFailed: c.protectFailed, protectIdle: c.protectIdle,");
  if (id.endsWith("battle/resolveAction.ts")) return rep(rep(code, "c.protectFailed = mirrorResult.protectFailed;", "c.protectFailed = mirrorResult.protectFailed;\n  c.protectIdle = mirrorResult.protectIdle;"), "protectFailed: c.protectFailed,", "protectFailed: c.protectFailed, protectIdle: c.protectIdle,");
  if (id.endsWith("battle/moveFailure.ts")) return rep(code, "const move = action.move;\n", 'const move = action.move;\n  if (action.protectIdle) return false;\n');
} };
const server = await createServer({ root, plugins: patch ? [plugin] : [], server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const diff = [], err = []; let n = 0;
  for (const s of S) {
    const want = sd[s.n];
    if (typeof want === "string") { err.push(`${s.n} SD ${want}`); continue; }
    const side = (p, a, i) => { const m = [...new Set(s.t.map((t) => t[i]).filter((x) => x !== 1))];
      const list = [[p, a, m.length ? m : ["광합성"]], ["아머까오", "프레셔", ["광합성"]]];
      return { slots: list.map(([p, a, m]) => ({ pokemonId: data.getPokemon(p).id, moves: [...m, null, null, null, null].slice(0, 4), ability: a, item: null, nature: null, points: pts })), movesList: list.map(([, , m]) => m.map((x) => data.getMove(x))) }; };
    try {
      let st = state.createBattleState({ a: side("파라블레이즈", "타오르는불꽃", 0), b: side("잠만보", "두꺼운지방", 1) });
      const got = [];
      for (let i = 0; i < want.length; i++) {
        const act = (m) => (m === 1 ? { kind: "switch", toIndex: 1 } : { kind: "move", move: data.getMove(m) });
        st = rt.runTurn(st, act(s.t[i][0]), act(s.t[i][1]), () => s.r).nextState;
        got.push(want[i] === null ? null : !!st.a.lastTurnMoveFailed);
      }
      n++;
      if (JSON.stringify(got) !== JSON.stringify(want)) diff.push(`${s.g} ${s.n}  SD ${want} 엔진 ${got}`);
    } catch (e) { err.push(`${s.n} 엔진 ${e.message.slice(0, 80)}`); }
  }
  console.log(`장면 ${n}, 다름 ${diff.length} (P ${diff.filter((d) => d[0] === "P").length} · S ${diff.filter((d) => d[0] === "S").length}), 오류 ${err.length}`);
  console.log(diff.join("\n")); console.log(err.join("\n"));
} finally { await server.close(); }
