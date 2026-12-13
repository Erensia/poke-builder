// 엔진 쪽 실행기 — PB=<저장소> SCEN=... node fix80-review-engine.mjs ; stdout = JSON {fp, res}
import { createRequire } from "module";
const PB = process.env.PB || "/home/claude/pb";
const { createServer } = await import(`file://${PB}/node_modules/vite/dist/node/index.js`);
const require = createRequire(import.meta.url);
const { S } = require(process.env.SCEN);
const server = await createServer({ root: PB, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])), half: m.half });
  const fp = {}, missing = [];
  for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) {
    for (const mv of m.moves) { const x = data.getMove(mv[0]); fp[mv[0]] = x ? { type: x.type, power: x.power ?? 0, acc: x.accuracy ?? true, pri: x.priority ?? 0, cat: x.category } : { missing: mv[0] }; }
    if (!data.getPokemon(m.sp[0])) missing.push("포켓몬 " + m.sp[0]);
    if (m.item && !data.getItem(m.item[0])) missing.push("도구 " + m.item[0]);
  }
  fp.__missing = [...new Set(missing)];
  const belch = data.getMove("트림");
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st; const turns = [];
    try {
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      if (sc.acc6) st.a.accuracyStages = { accuracy: 6, evasion: 0 };
      if (A[0].half) st.a.currentHp = Math.floor(st.a.maxHp / 2);
      for (const [ac, dc] of sc.plan) {
        if (sc.acc6) { st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 }; }
        const a0 = st.a.currentHp, d0 = st.b.currentHp, an = st.a.slot.pokemonId, dn = st.b.slot.pokemonId, p0 = st.a.remainingPp["트림"];
        const Am = A[st.sideA.activeIndex].moves;
        const aCmd = typeof ac === "number" ? { kind: "move", move: Am[ac] } : ac === "s" ? { kind: "switch", toIndex: st.sideA.activeIndex === 0 ? 1 : 0 } : { kind: "move", move: Am[+ac.slice(1)], mega: true };
        const dCmd = { kind: "move", move: D[st.sideB.activeIndex].moves[dc] };
        const o = rt.runTurn(st, aCmd, dCmd, () => 0.999);
        st = o.nextState ?? o.partialResult;
        const same = an === st.a.slot.pokemonId;
        turns.push({ a: st.a.slot.pokemonId, dLost: dn === st.b.slot.pokemonId ? d0 - st.b.currentHp : null, aLost: same ? a0 - st.a.currentHp : null, aItem: st.a.currentItemId ?? null, dItem: st.b.currentItemId ?? null, aPp: same && p0 !== undefined ? p0 - st.a.remainingPp["트림"] : null, aAte: !!st.a.ateBerry, dAte: !!st.b.ateBerry, aStatus: st.a.status.condition ?? null, aDef: st.a.stages.def, aMega: !!st.a.hasMegaEvolved,
          aiBlocked: belch && st.a.remainingPp["트림"] !== undefined ? uc.isUsageBlocked(st, st.a, belch, st.b) : null });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify({ fp, res }));
} finally { await server.close(); }
