// fix-78 엔진 실행기 — 저장소 루트 PB(기본 /home/claude/pb). SCEN=장면 파일. stdout JSON {fp, res}
import { createRequire } from "module";
const PB = process.env.PB || "/home/claude/pb";
const { createServer } = await import(`file://${PB}/node_modules/vite/dist/node/index.js`);
const require = createRequire(import.meta.url);
const { S } = require(process.env.SCEN);
const server = await createServer({ root: PB, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const VMAP = { healBlock: "healblock" };
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])), ids: m.moves.map((x) => x[0]) });
  const fp = {}; const missing = [];
  for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) {
    for (const mv of m.moves) { const x = data.getMove(mv[0]); fp[mv[0]] = x ? { type: x.type, power: x.power ?? 0, acc: x.accuracy ?? true, pri: x.priority ?? 0, cat: x.category } : { missing: mv[0] }; }
    if (!data.getPokemon(m.sp[0])) missing.push("포켓몬 " + m.sp[0]);
    if (m.ab && !data.getAbility(m.ab[0])) missing.push("특성 " + m.ab[0]);
    if (m.item && !data.getItem(m.item[0])) missing.push("도구 " + m.item[0]);
  }
  fp.__missing = [...new Set(missing)];
  const toEn = (v) => v === "healblock" ? "healBlock" : v;
  const vol = (f) => Object.keys(f.volatile?.active ?? {}).map((v) => VMAP[v] ?? v.toLowerCase()).sort();
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st; const turns = [];
    try {
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      if (sc.acc6) st.a.accuracyStages = { accuracy: 6, evasion: 0 };
      if (sc.dhp) st.b.currentHp = Math.floor(st.b.maxHp * sc.dhp);
      if (sc.dhpAbs) st.b.currentHp = sc.dhpAbs;
      if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
      for (const v of sc.dvol || []) st.b.volatile = { active: { ...st.b.volatile.active, [toEn(v)]: { turnsRemaining: 3 } } };
      for (const v of sc.avol || []) st.a.volatile = { active: { ...st.a.volatile.active, [toEn(v)]: { turnsRemaining: 3 } } };
      for (const [i, pp] of Object.entries(sc.dpp || {})) st.b.remainingPp[D[0].ids[i]] = pp;
      for (const [i, pp] of Object.entries(sc.app || {})) st.a.remainingPp[A[0].ids[i]] = pp;
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp, d0 = st.b.currentHp;
        const o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => (sc.rnd ?? 0.999));
        st = o.nextState ?? o.partialResult;
        const acts = (o.result?.actions ?? []).map((x) => { const k = {}; for (const f of ["actor", "itemRecoilDamage", "itemRecoilItemName", "flingEffect", "itemEffect", "statusCureBerryItemName", "leppaRestoredPpItemName", "teaTimeBerries"]) if (x[f] !== undefined) k[f] = x[f]; return k; });
        turns.push({ aLost: a0 - st.a.currentHp, dLost: d0 - st.b.currentHp, aHp: st.a.currentHp, dHp: st.b.currentHp, aFainted: st.a.currentHp <= 0, aItem: st.a.currentItemId ?? null, dItem: st.b.currentItemId ?? null, dStatus: st.b.status.condition,
          aVol: vol(st.a), dVol: vol(st.b), aPP: A[0].ids.map((id) => st.a.remainingPp[id]), dPP: D[0].ids.map((id) => st.b.remainingPp[id]), dSub: st.b.substituteHp ?? null,
          winner: o.result?.winner ?? null, forceSwitchA: !!o.forcedSwitch?.a, acts: JSON.stringify(acts) });
        if (o.result?.winner) break;
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify({ fp, res }));
} finally { await server.close(); }
