// fix-92 검수용 엔진 실행기(fix91-review-engine.mjs 바탕) — 턴마다 양측 HP 손실·랭크·상태이상·명중 여부·셸암즈 판정
// node fix92-review-engine.mjs  (PROJ=<저장소>, SCEN=./fix92-review-scen.cjs, TBL=<자료/D3-검수자료>). 난수는 장면 rnd(기본 0.999), 양측 명중 +6.
const PROJ = process.env.PROJ || "/home/claude/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix92-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const ST = { poison: "psn", badlyPoisoned: "tox", burn: "brn", paralysis: "par", sleep: "slp", freeze: "frz" };
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const nz = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  const bo = (f) => nz({ ...f.stages, accuracy: (f.accuracyStages?.accuracy ?? 0) - 6, evasion: f.accuracyStages?.evasion });
  const stOf = (f) => ST[f.status?.condition] ?? (f.status?.condition ?? "");
  const snap = (st) => ({ aB: bo(st.a), dB: bo(st.b), aSt: stOf(st.a), dSt: stOf(st.b) });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st; const turns = [];
    try {
      for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId);
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
      if (sc.dstatus) st.b.status = { ...st.b.status, condition: sc.dstatus[0] };
      turns.push({ start: snap(st) });
      const r = sc.rnd ?? 0.999;
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp, d0 = st.b.currentHp;
        const o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => r);
        st = o.nextState ?? o.partialResult;
        const tr = o.result ?? o.turnResult ?? {};
        const log = [];
        for (const act of tr.actions ?? []) {
          if (!act.moveName && !act.move) continue;
          const nm = act.moveName ?? act.move?.name;
          log.push(`${act.actor ?? act.actorKey ?? "?"}:${nm}:hit=${act.hit}${act.hitChance !== undefined ? ":hc=" + act.hitChance : ""}${act.shellSideArmCategory ? ":" + act.shellSideArmCategory : ""}${act.inflictedStatus ? ":st=" + act.inflictedStatus : ""}${act.secondaryBlockedByAbilityName ? ":blk=" + act.secondaryBlockedByAbilityName : ""}${act.sheerForceAbilityName ? ":sf" : ""}`);
        }
        turns.push({ aLost: a0 - st.a.currentHp, dLost: d0 - st.b.currentHp, ...snap(st), log });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
