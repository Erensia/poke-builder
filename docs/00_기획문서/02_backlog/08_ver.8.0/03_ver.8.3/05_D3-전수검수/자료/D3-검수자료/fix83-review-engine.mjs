// fix-83 검수 엔진 실행기 — ROOT=<프로젝트> SCEN=<장면> node fix83-review-engine.mjs > en.json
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
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => { const mv = data.getMove(x[0]); if (!mv) throw new Error("기술 없음 " + x[0]); return mv; }) });
  const res = {};
  for (const sc of S) {
    const turns = [];
    try {
      const A = sc.a.map(mon), D = sc.d.map(mon);
      for (const m of [...sc.a, ...sc.d]) { if (!data.getPokemon(m.sp[0])) throw new Error("포켓몬 없음 " + m.sp[0]); if (m.item && !data.getItem(m.item[0])) throw new Error("도구 없음 " + m.item[0]); }
      let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      if (sc.ahp) st.a.currentHp = Math.floor(st.a.maxHp * sc.ahp);
      if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
      if (sc.dhpAbs) st.b.currentHp = sc.dhpAbs;
      if (sc.asleep) st.a.status = { condition: "sleep", sleepTurnsRemaining: 3 };
      for (const [ac, dc] of sc.plan) {
        if (!sc.miss) { st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 }; }
        const a0 = st.a.currentHp, d0 = st.b.currentHp, s0 = st.b.substituteHp ?? 0;
        const r = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => (sc.rnd ?? 0.999));
        st = r.nextState ?? r.partialResult;
        const s1 = st.b.substituteHp ?? 0;
        const res0 = r.result ?? {};
        const acts = (res0.actions ?? []).filter(Boolean).map((x) => `${x.actor}:${x.move?.name ?? x.move ?? ""} hit=${x.hit} dmg=${x.damage} selfOnUse=${x.selfDamageOnUse ?? ""}`);
        const bo = {}; for (const k of ["atk", "def", "spa", "spd", "spe"]) if (st.a.stages?.[k]) bo[k] = st.a.stages[k];
        turns.push({ aMax: st.a.maxHp, aLost: a0 - st.a.currentHp, dLost: d0 - st.b.currentHp, subDmg: s0 - s1, aFnt: st.a.currentHp === 0, dFnt: st.b.currentHp === 0, aItem: st.a.currentItemId ?? null, aBoosts: bo, winner: res0.winner ?? null, log: acts.join(" ; ") });
        if (res0.winner) break;
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
