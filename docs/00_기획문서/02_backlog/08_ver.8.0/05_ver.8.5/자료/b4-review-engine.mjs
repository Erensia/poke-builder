// PROJ=<저장소> node b4-review-engine.mjs — 엔진 쪽 같은 장면
import { createRequire } from "module"; const PROJ = process.env.PROJ; const require = createRequire(import.meta.url); const { S } = require("./b4-review-scen.cjs");
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts"), state = await server.ssrLoadModule("/src/lib/battle/state.ts"), rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const P = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
const mon = (m) => { if (!data.getPokemon(m.sp)) throw Error("종 " + m.sp); if (m.item && !data.getItem(m.item)) throw Error("도구 " + m.item); return { slot: { pokemonId: m.sp, moves: [...m.moves, null, null, null].slice(0, 4), ability: m.ab, item: m.item, nature: null, points: P() }, moves: m.moves.map((x) => { const v = data.getMove(x); if (!v) throw Error("기술 " + x); return v; }) }; };
const RES = { sp: "잠만보", ab: "먹보", moves: ["잠꼬대"], item: null }; const out = {};
for (const sc of S) {
  const A = [sc.a, RES].map(mon), D = [sc.d, RES].map(mon);
  let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
  try {
    for (const [am, dm] of sc.plan) {
      st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
      const act = (m) => ({ kind: "move", move: data.getMove(m.replace("+mega", "")), ...(m.includes("+mega") ? { mega: true } : {}) });
      let o = rt.runTurn(st, act(am), act(dm), () => 0.999);
      for (let g = 0; g < 4 && o.awaitingSelfSwitch; g++) { const sd = o.awaitingSelfSwitch.side === "a" ? o.nextState.sideA : o.nextState.sideB; o = rt.resumeTurn(o._ctx, sd.party.findIndex((f, i) => i !== sd.activeIndex && f.currentHp > 0)); }
      st = o.nextState;
    }
    const a = st.sideA.party[0], d = st.sideB.party[0], aIn = st.sideA.activeIndex === 0, dIn = st.sideB.activeIndex === 0;
    const bo = (p) => ["attack", "defense", "spAttack", "spDefense", "speed"].map((k, i) => p.stages[k] ?? p.stages[["atk", "def", "spa", "spd", "spe"][i]] ?? "?").join(",");
    const s = (f) => (f.status.condition === "paralysis" ? "마비" : null);
    out[sc.id] = { dHp: d.currentHp, dSub: dIn ? d.substituteHp ?? null : null, dSt: s(d), dBo: dIn ? bo(d) : "-", dOut: !dIn, dItem: !!d.currentItemId && !d.itemConsumed, aHp: a.currentHp, aSub: aIn ? a.substituteHp ?? null : null, aSt: s(a), aOut: !aIn, refl: st.sideB.reflectTurnsRemaining !== undefined || !!st.sideB.screens?.reflect };
  } catch (e) { out[sc.id] = { err: String(e.stack).slice(0, 200) }; }
}
console.log(JSON.stringify(out)); await server.close();
