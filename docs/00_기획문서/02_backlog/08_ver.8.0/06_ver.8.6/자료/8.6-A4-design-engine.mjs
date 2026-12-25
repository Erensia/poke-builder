import { pathToFileURL } from "node:url";import { createRequire } from "node:module";
const [root, scenes, patch] = process.argv.slice(2);const { S } = createRequire(import.meta.url)(scenes);
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js"));
const rep = (code, a, b) => { if (!code.includes(a)) throw new Error("patch miss " + a); return code.replace(a, () => b); };
const plugin = { name: "a4", enforce: "pre", transform(code, id) {
  code = code.replace(/\r\n/g, "\n");
  if (id.endsWith("battle/mirroredEffects.ts")) return rep(code, "if (!copierAbility?.copiesOpponentStatBoosts) return [];", "return [];");
  if (id.endsWith("battle/switching.ts")) return rep(code, "    const item = effectiveHeldItem(holder, state);\n    if ((!Object.keys(foe)", `    const ab = holder.effectiveAbilityId ? getAbility(holder.effectiveAbilityId) : undefined;
    if (ab?.copiesOpponentStatBoosts && !isFainted(holder)) {
      for (const stat of BATTLE_STAT_KEYS) if (foe[stat]) holder.stages = applyStageDelta(holder.stages, stat, contraryDelta(holder, foe[stat]!));
      for (const k of ["accuracy", "evasion"] as const) if (foeAcc[k]) holder.accuracyStages = { ...holder.accuracyStages, [k]: Math.max(-6, Math.min(6, holder.accuracyStages[k] + contraryDelta(holder, foeAcc[k]!))) };
    }
    const item = effectiveHeldItem(holder, state);
    if ((!Object.keys(foe)`);
} };
const server = await createServer({ root, plugins: patch ? [plugin] : [], server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pokemon = JSON.parse((await import("node:fs")).readFileSync(root + "/src/data/pokemon.json", "utf8"));
  const pid = (n) => pokemon.find((p) => p.name === n).id;
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const out = {};
  for (const [n, A, B, T] of S) {
    const side = (L, i) => {
      const list = L.length < 2 ? [...L, { sp: ["아머까오"], ab: ["프레셔"] }] : L;
      const picked = [...new Set(T.map((t) => t[i]).filter((a) => !a.sw).map((a) => a[0]))]; const moves = picked.length ? picked : ["광합성"];
      return { slots: list.map((x) => ({ pokemonId: pid(x.sp[0]), moves: [...moves, null, null, null, null].slice(0, 4), ability: x.ab[0], item: x.item?.[0] ?? null, nature: null, points: pts })), movesList: list.map(() => moves.map((m) => data.getMove(m))) };
    };
    try {
      let st = state.createBattleState({ a: side(A, 0), b: side(B, 1) });
      const act = (a) => (a.sw ? { kind: "switch", toIndex: a.sw } : { kind: "move", move: data.getMove(a[0]) });
      for (const [x, y] of T) { let o = rt.runTurn(st, act(x), act(y), () => 0.5); if (!o.nextState) o = rt.resumeTurn(o.partialResult, o, { toIndex: 1 }, () => 0.5); st = o.nextState; }
      const sh = (p) => Object.fromEntries(Object.entries({ ...p.stages, ...p.accuracyStages }).filter(([, v]) => v));
      out[n] = [sh(st.a), sh(st.b)];
    } catch (e) { out[n] = "ERR " + e.message.slice(0, 80); }
  }
  console.log(JSON.stringify(out));
} finally { await server.close(); }
