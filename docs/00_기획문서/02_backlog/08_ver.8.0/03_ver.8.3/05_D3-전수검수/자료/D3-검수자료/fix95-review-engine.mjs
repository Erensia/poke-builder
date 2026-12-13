// fix-95 검수용 엔진 실행기 — 턴마다 양측 HP 손실·상태이상·랭크·타입·특성·자기 타입 위력 상승(타오르는불꽃) + 행동 플래그
// node fix95-review-engine.mjs  (PROJ=<저장소>, SCEN=./fix95-review-scen.cjs, TBL=<자료/D3-검수자료>). 난수 0.999, 양측 명중 +6.
const PROJ = process.env.PROJ || "/home/claude/erensia/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix95-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const FL = ["bouncedMoveName", "typeEffectiveness", "inflictedStatus", "statusInflictFailed", "statusBlocked", "blockedBySubstituteMoveName", "abilityAbsorbedMoveType", "abilityAbsorbAbilityName", "abilityAbsorbHealAmount", "leechSeedBlockedByGrass", "leechSeedSetFailed", "inflictedVolatile", "abilityChange", "overwroteTargetType", "opponentStatDrops", "blockedReason"];
const ST = { paralysis: "paralysis", burn: "burn", poison: "poison", "badly-poisoned": "toxic", sleep: "sleep", freeze: "freeze" };
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const bo = (f) => Object.fromEntries(Object.entries(f.stages).filter(([, v]) => v));
  const snap = (st) => ({ aHp: st.a.currentHp, aStatus: ST[st.a.status.condition] || null, aBoosts: bo(st.a), aTypes: st.a.types.join("/"), aAbility: st.a.effectiveAbilityId ?? null, aFF: !!st.a.ownMoveTypeBoosts?.["불꽃"], dHp: st.b.currentHp, dStatus: ST[st.b.status.condition] || null });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st; const turns = [];
    try {
      for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x) || !data.getAbility(m.slot.ability)) throw new Error("데이터 없음 " + m.slot.pokemonId);
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
      if (sc.ahp) st.a.currentHp = Math.floor(st.a.maxHp * sc.ahp);
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp, d0 = st.b.currentHp;
        const o = rt.runTurn(st, { kind: "move", move: A[st.sideA.activeIndex].moves[ac] }, { kind: "move", move: D[st.sideB.activeIndex].moves[dc] }, () => sc.rnd ?? 0.999);
        st = o.nextState;
        const tr = o.result ?? o.turnResult ?? {};
        const log = [];
        for (const act of tr.actions ?? []) {
          if (!act.move?.name) continue;
          log.push(`${act.actor}:${act.move.name}` + FL.filter((f) => act[f] !== undefined && act[f] !== false && !(f !== "typeEffectiveness" && act[f] === 0)).map((f) => `:${f}=${typeof act[f] === "object" ? JSON.stringify(act[f]) : act[f]}`).join(""));
        }
        turns.push({ aLost: a0 - st.a.currentHp, dLost: d0 - st.b.currentHp, ...snap(st), log });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
