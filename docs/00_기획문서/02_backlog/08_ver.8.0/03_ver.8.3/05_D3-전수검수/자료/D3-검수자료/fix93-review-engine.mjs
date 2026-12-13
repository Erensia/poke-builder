// fix-93 검수용 엔진 실행기 — 턴마다 양측 활성 포켓몬·HP 손실·대타 HP·교체 기록·행동 플래그
// node fix93-review-engine.mjs  (PROJ=<저장소>, SCEN=./fix93-review-scen.cjs, TBL=<자료/D3-검수자료>). 난수는 장면 rnd(기본 0.999), 양측 명중 +6.
// 교체 대기(유턴류·탈출버튼·위기회피)는 첫 살아 있는 예비로 답한다(resumeTurn).
const PROJ = process.env.PROJ || "/home/claude/erensia/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix93-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const snap = (st) => ({ aMon: st.a.slot.pokemonId, dMon: st.b.slot.pokemonId, dSub: st.b.substituteHp ?? null });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st; const turns = [];
    try {
      for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId);
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
      turns.push({ start: snap(st) });
      const r = sc.rnd ?? 0.999;
      for (const [ac, dc] of sc.plan) {
        const A0 = st.a, D0 = st.b, a0 = A0.currentHp, d0 = D0.currentHp;
        // 활성 포켓몬의 기술 목록에서 고른다(교체 후 예비 잠만보는 잠꼬대 하나)
        const mvA = A[st.sideA.activeIndex].moves[ac] ?? A[st.sideA.activeIndex].moves[0];
        const mvD = D[st.sideB.activeIndex].moves[dc] ?? D[st.sideB.activeIndex].moves[0];
        let o = rt.runTurn(st, { kind: "move", move: mvA }, { kind: "move", move: mvD }, () => r);
        const forced = [];
        for (let g = 0; g < 4 && o.awaitingSelfSwitch; g++) {
          const side = o.awaitingSelfSwitch.side, sd = side === "a" ? o.nextState.sideA : o.nextState.sideB;
          forced.push(side === "a" ? "A" : "D");
          o = rt.resumeTurn(o._ctx, sd.party.findIndex((f, i) => i !== sd.activeIndex && f.currentHp > 0));
        }
        st = o.nextState;
        const tr = o.result ?? o.turnResult ?? {};
        const log = [];
        for (const act of tr.actions ?? []) {
          const nm = act.move?.name;
          if (!nm) continue;
          log.push(`${act.actor}:${nm}:hit=${act.hit}${act.hitSubstitute ? ":hitSub" : ""}${act.substituteBroke ? ":subBroke" : ""}${act.blockedBySubstituteMoveName ? ":blkSub" : ""}${act.hitNegatedByAbilityName ? ":neg=" + act.hitNegatedByAbilityName : ""}`);
        }
        for (const sw of tr.switches ?? []) log.push(`switch:${sw.side}:${sw.outPokemonId}>${sw.inPokemonId}${sw.redCardItemName ? ":" + sw.redCardItemName : ""}`);
        // HP 손실은 행동 시작 시의 포켓몬 기준(끌려 나간 포켓몬 포함)
        const find = (side, f0) => side.party.find((f) => f.slot === f0.slot) ?? f0;
        turns.push({ aLost: a0 - find(st.sideA, A0).currentHp, dLost: d0 - find(st.sideB, D0).currentHp, ...snap(st), forced, log });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
