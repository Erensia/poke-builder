// fix-81 검수 엔진 실행기 — ROOT=<프로젝트> SCEN=<장면> node fix81-review-engine.mjs
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const ROOT = process.env.ROOT;
const { createServer } = await import(`file://${ROOT}/node_modules/vite/dist/node/index.js`);
const { S } = require(process.env.SCEN);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    const turns = [];
    try {
      let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      if (sc.ahp) st.a.currentHp = Math.floor(st.a.maxHp * sc.ahp);
      if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
      if (sc.dhpAbs) st.b.currentHp = sc.dhpAbs;
      if (sc.healblock) st.a.volatile = { ...st.a.volatile, active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 5 } } };
      for (const [ac, dc, o = {}] of sc.plan) {
        st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 };
        if (o.ahp) st.a.currentHp = Math.floor(st.a.maxHp * o.ahp);
        if (o.subHp && st.b.substituteHp !== undefined) st.b.substituteHp = o.subHp;
        const a0 = st.a.currentHp, d0 = st.b.currentHp, s0 = st.b.substituteHp ?? 0;
        const r = rt.runTurn(st, { kind: "move", move: A[0].moves[ac], ...(o.mega ? { mega: true } : {}) }, { kind: "move", move: D[0].moves[dc] }, () => 0.999);
        st = r.nextState ?? r.partialResult;
        const s1 = st.b.substituteHp ?? 0;
        const act = (r.result?.actions ?? r.actions ?? []).find?.((x) => x.side === "a" || x.attacker === "a");
        turns.push({ aHp: st.a.currentHp, aMax: st.a.maxHp, aDelta: st.a.currentHp - a0, dLost: d0 - st.b.currentHp, subDmg: s0 - s1, subBroke: !!s0 && st.b.substituteHp === undefined, sp: st.a.megaForm ?? st.a.slot.pokemonId });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
