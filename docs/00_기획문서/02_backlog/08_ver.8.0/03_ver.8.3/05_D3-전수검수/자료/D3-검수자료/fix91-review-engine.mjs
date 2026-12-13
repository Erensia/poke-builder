// fix-91 검수용 엔진 실행기(fix89-review-engine.mjs 바탕) — 턴마다 양측 HP 손실·랭크(회피 포함)·특성·날씨·필드·스크린·변신과 행동 로그의 특성 변경·시작 효과 문구
// node fix91-review-engine.mjs  (PROJ=<저장소>, SCEN=./fix91-review-scen.cjs, TBL=<자료/D3-검수자료>)
const PROJ = process.env.PROJ || "/home/claude/erensia/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix91-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const nz = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  const bo = (f) => nz({ ...f.stages, evasion: f.accuracyStages?.evasion });
  const snap = (st) => ({ aAb: st.a.effectiveAbilityId, dAb: st.b.effectiveAbilityId, aB: bo(st.a), dB: bo(st.b), weather: st.weather ?? "", terrain: st.field ?? "",
    scr: [...Object.keys(st.sideA.screens ?? {}), "/", ...Object.keys(st.sideB.screens ?? {})].join(","), aTf: !!st.a.transformed, aSpecies: st.a.slot.pokemonId });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st;
    const turns = [];
    try {
      for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId);
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
      if (sc.aSetAb) { st.a.effectiveAbilityId = sc.aSetAb[0]; st.a.baseAbilityId = sc.aSetAb[0]; }
      if (sc.dSetAb) { st.b.effectiveAbilityId = sc.dSetAb[0]; st.b.baseAbilityId = sc.dSetAb[0]; }
      if (sc.afaint) st.sideA.party[1].currentHp = 0;
      turns.push({ start: snap(st), log: st.entryMessages ?? st.startMessages ?? [] });
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp, d0 = st.b.currentHp;
        const o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => 0.999);
        st = o.nextState ?? o.partialResult;
        const tr = o.result ?? o.turnResult ?? {};
        const log = [];
        for (const act of tr.actions ?? []) {
          if (act.abilityChange) log.push("abilityChange:" + JSON.stringify(act.abilityChange));
          if (act.abilityChangeFailed) log.push("abilityChangeFailed");
          if (act.abilitySwapFailed) log.push("abilitySwapFailed");
          if (act.transformedIntoName) log.push("transformed:" + act.transformedIntoName);
          if (act.wanderingSpiritSwapped) log.push("wanderingSpiritSwapped");
          for (const m of act.terrainSeedMessages ?? []) log.push(m);
          for (const m of act.abilityStartMessages ?? []) log.push(m);
        }
        turns.push({ aLost: a0 - st.a.currentHp, dLost: d0 - st.b.currentHp, ...snap(st), log });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
