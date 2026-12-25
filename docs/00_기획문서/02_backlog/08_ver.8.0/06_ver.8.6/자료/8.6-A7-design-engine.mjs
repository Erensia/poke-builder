import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import path from "node:path";
const [root, scenes, patch] = process.argv.slice(2); const { S, P } = createRequire(import.meta.url)(path.resolve(scenes));
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js"));
const rep = (code, a, b) => { if (!code.includes(a)) throw new Error("patch miss " + a); return code.replace(a, () => b); };
const plugin = { name: "a7", enforce: "pre", transform(code, id) {
  code = code.replace(/\r\n/g, "\n");
  if (id.endsWith("data/moves.json")) return rep(code, '"makesContact": false,\n    "thawsUserOnUse": true\n  }', '"makesContact": false,\n    "thawsUserOnUse": true,\n    "losesTypeAfterUse": "불꽃"\n  }');
  if (id.endsWith("battle/hitResolution.ts")) return rep(code, "c.attacker.types = c.attacker.types.filter((t) => t !== loseType);", "c.attacker.types = c.attacker.types.filter((t) => t !== loseType && t !== c.attacker.addedType);\n      c.attacker.addedType = undefined;");
  if (id.endsWith("battle/preHitEffects.ts")) return rep(code, 'c.attacker.status.condition === "freeze" && c.move.thawsUserOnUse)', 'c.attacker.status.condition === "freeze" && c.move.thawsUserOnUse && (!c.move.losesTypeAfterUse || c.attacker.types.includes(c.move.losesTypeAfterUse)))');
} };
const server = await createServer({ root, plugins: patch ? [plugin] : [], server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pokemon = JSON.parse(readFileSync(root + "/src/data/pokemon.json", "utf8"));
  const pid = (n) => pokemon.find((p) => p.name === n).id;
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const ST = { frz: "freeze" }, SH = { freeze: "frz" };
  const out = {};
  for (const s of S) {
    const side = (n, i) => { const mv = [...new Set(s.t.map((t) => t[i]).filter((x) => x !== 1))];
      const list = [[n === "타오름" ? "잠만보" : n, P[n][2], mv.length ? mv : ["광합성"]], ["아머까오", "프레셔", ["광합성"]]];
      return { slots: list.map(([p, a, m]) => ({ pokemonId: pid(p), moves: [...m, null, null, null, null].slice(0, 4), ability: a, item: null, nature: null, points: pts })), movesList: list.map(([, , m]) => m.map((x) => data.getMove(x))) }; };
    let st = state.createBattleState({ a: side(s.a, 0), b: side(s.b, 1) });
    if (s.st) st.a.status = { condition: ST[s.st], turnsElapsed: 0 };
    if (s.bst) st.b.status = { condition: ST[s.bst], turnsElapsed: 0 };
    const res = [];
    s.t.forEach((t, i) => {
      if (s.at && s.at[0] === i) st.a.status = { condition: ST[s.at[1]], turnsElapsed: 0 };
      const act = (m) => (m === 1 ? { kind: "switch", toIndex: st.__sw ?? 1 } : { kind: "move", move: data.getMove(m) });
      const toA = t[0] === 1 ? { kind: "switch", toIndex: st.a.slot.pokemonId === pid(s.a) ? 1 : 0 } : act(t[0]);
      st = rt.runTurn(st, toA, act(t[1]), () => 0.5).nextState;
      res.push((st.a.types.join("/") || "-") + " " + (SH[st.a.status.condition] ?? st.a.status.condition ?? "-") + " " + (SH[st.b.status.condition] ?? st.b.status.condition ?? "-"));
    });
    out[s.n] = res;
  }
  console.log(JSON.stringify(out));
} finally { await server.close(); }
