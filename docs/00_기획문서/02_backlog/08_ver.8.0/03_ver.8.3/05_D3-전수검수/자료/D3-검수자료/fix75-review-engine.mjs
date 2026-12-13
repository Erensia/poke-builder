// fix-75 검수 — 엔진 실행(node fix75-review-engine.mjs <프로젝트 루트>). 난수 0.999, 명중 +6(e8a6 엔진 하네스와 같은 조건).
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const ROOT = process.argv[2];
const { createServer } = await import(ROOT + "/node_modules/vite/dist/node/index.js");
const { S } = require(process.env.SCEN || "./fix75-review-scen.cjs");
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
      st.a.accuracyStages = { accuracy: 6, evasion: 0 };
      if (sc.aHp) st.a.currentHp = sc.aHp === "half" ? Math.floor(st.a.maxHp / 2) : sc.aHp;
      if (sc.dAtk) st.b.stages = { ...st.b.stages, atk: sc.dAtk };
      if (sc.aHealBlock) st.a.volatile = { active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 3 } } };
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp;
        const o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => 0.999);
        st = o.nextState ?? o.partialResult;
        const act = (o.result?.actions ?? []).find((x) => x.actor === "a") ?? {};
        turns.push({ aHp0: a0, aHp: st.a.currentHp, aLost: a0 - st.a.currentHp, aFnt: st.a.currentHp === 0, dAtk: st.b.stages.atk, aAtk: st.a.stages.atk, healed: act.healedAmount, ooze: act.liquidOozeDamage, oozeAb: act.liquidOozeAbilityName, hit: act.hit, blocked: act.blockedReason, restr: act.moveRestrictionKind, fainted: act.fainted, selfFainted: act.selfFainted, endOfTurn: (o.result?.endOfTurn ?? []).length, winner: o.result?.winner, forced: o.forcedSwitch, drops: act.opponentStatDrops, refl: act.reflectedStatDrops });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res, null, 1));
} finally { await server.close(); }
