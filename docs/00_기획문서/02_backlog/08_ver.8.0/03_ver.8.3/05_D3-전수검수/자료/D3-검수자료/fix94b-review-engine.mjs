// fix-94 추가 검수용 엔진 실행기 — 턴마다 양측 HP 손실·상대 대타 HP·행동 플래그(반격·대타·HP 보호·탈·피격 반응)
// node fix94-review-engine.mjs  (PROJ=<저장소>, SCEN=./fix94b-review-scen.cjs, TBL=<자료/D3-검수자료>). 난수 0.999, 양측 명중 +6.
const PROJ = process.env.PROJ || "/home/claude/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix94b-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const FL = ["itemRecoilDamage", "shellBellHealAmount", "recoilDamage", "drainHealAmount", "liquidOozeDamage", "stolenItemName", "inflictedVolatile", "typeEffectiveness", "hit", "followUpHitDamage", "statusBlocked", "abilityAbsorbAbilityName", "destinyBondTriggered", "enduredProtectMoveName", "bouncedMoveName", "hitCount", "isCritical", "counterDamage", "counterFailed", "damage", "hitSubstitute", "substituteBroke", "blockedBySubstituteMoveName", "blockedReason", "enduredItemName", "enduredAbilityName", "hitNegatedByAbilityName", "disguiseRecoilDamage", "rockyHelmetDamage", "abilityDamageToAttacker", "defenderBerryHealAmount", "defenderBerryHealItemName", "illusionBrokenSpeciesId", "angerPointRaisedSpa", "rockyHelmetItemName"];
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const snap = (st) => ({ aMon: st.a.slot.pokemonId, dMon: st.b.slot.pokemonId, aHp: st.a.currentHp, dHp: st.b.currentHp, dMax: st.b.maxHp, dSub: st.b.substituteHp ?? null, dIll: st.b.illusionAs ?? null, dSpa: st.b.stages.spa });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st; const turns = [];
    try {
      for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId);
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
      if (sc.dBoost) st.b.stages = { ...st.b.stages, atk: sc.dBoost, spa: sc.dBoost };
      if (sc.aBoost) st.a.stages = { ...st.a.stages, atk: sc.aBoost, spa: sc.aBoost };
      if (sc.dhpAbs) st.b.currentHp = sc.dhpAbs;
      if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
      turns.push({ start: snap(st) });
      for (const [ac, dc] of sc.plan) {
        const A0 = st.a, D0 = st.b, a0 = A0.currentHp, d0 = D0.currentHp;
        let o = rt.runTurn(st, { kind: "move", move: A[st.sideA.activeIndex].moves[ac] }, { kind: "move", move: D[st.sideB.activeIndex].moves[dc] }, () => sc.rnd ?? 0.999);
        for (let g = 0; g < 4 && o.awaitingSelfSwitch; g++) {
          const sd = o.awaitingSelfSwitch.side === "a" ? o.nextState.sideA : o.nextState.sideB;
          o = rt.resumeTurn(o._ctx, sd.party.findIndex((f, i) => i !== sd.activeIndex && f.currentHp > 0));
        }
        st = o.nextState;
        const tr = o.result ?? o.turnResult ?? {};
        const log = [];
        for (const act of tr.actions ?? []) {
          if (!act.move?.name) continue;
          log.push(`${act.actor}:${act.move.name}` + FL.filter((f) => act[f] !== undefined && act[f] !== false && act[f] !== 0).map((f) => `:${f}=${act[f]}`).join(""));
        }
        for (const sw of tr.switches ?? []) log.push(`switch:${sw.side}:${sw.outPokemonId}>${sw.inPokemonId}${sw.redCardItemName ? ":" + sw.redCardItemName : ""}`);
        const find = (side, f0) => side.party.find((f) => f.slot === f0.slot) ?? f0;
        const A1 = find(st.sideA, A0), D1 = find(st.sideB, D0);
        const bs = (m) => ["atk", "def", "spa", "spd", "spe"].filter((k) => m.stages[k]).map((k) => k + m.stages[k]).join(",") || "-";
        const on = (sd, m) => sd.party[sd.activeIndex].slot === m.slot && m.currentHp > 0;
        const STM = { paralysis: "par", burn: "brn", poison: "psn", "badly-poisoned": "tox", sleep: "slp", freeze: "frz" };
        const stc = (m) => (m.currentHp > 0 ? STM[m.status.condition] ?? m.status.condition ?? "-" : ".");
        turns.push({ aLost: a0 - A1.currentHp, dLost: d0 - D1.currentHp, ...snap(st), log, aIt: A1.currentItemId ?? "-", dIt: D1.currentItemId ?? "-", aB: on(st.sideA, A1) ? bs(A1) : ".", dB: on(st.sideB, D1) ? bs(D1) : ".", aSt: stc(A1), dSt: stc(D1), aFail: on(st.sideA, A1) ? !!A1.lastTurnMoveFailed : "." });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
