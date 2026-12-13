// fix-89 검수용 엔진 실행기(fix88-review-engine.mjs 축약 + aboost·amaxAbs, 행동 로그의 soulBeatFailed·soulBeatHpCost·costStatsMaxedFailed 출력)
// node fix89-review-engine.mjs  (PROJ=<저장소>, SCEN=./fix89-review-scen.cjs, TBL=<자료/D3-검수자료>)
const PROJ = process.env.PROJ || "/home/claude/work/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix89-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const res = {};
  const nz = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st;
    const turns = [];
    try {
      for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId);
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 };
      if (sc.amaxAbs) { st.a.maxHp = sc.amaxAbs; st.a.currentHp = sc.amaxAbs; }
      if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
      if (sc.aboost) st.a.stages = { ...st.a.stages, ...sc.aboost };
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp;
        const o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => 0.999);
        st = o.nextState ?? o.partialResult;
        const acts = JSON.stringify(o.result ?? o.turnResult ?? o).match(/"(soulBeatFailed|soulBeatHpCost|costStatsMaxedFailed)":(true|\d+)/g) ?? [];
        turns.push({ aMax: st.a.maxHp, aHp: st.a.currentHp, aLost: a0 - st.a.currentHp, aBoosts: nz({ atk: st.a.stages.atk, def: st.a.stages.def, spa: st.a.stages.spa, spd: st.a.stages.spd, spe: st.a.stages.spe }), log: [...new Set(acts)] });
      }
    } catch (e) { turns.push({ err: String(e.message).slice(0, 100) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
