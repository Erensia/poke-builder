// fix-66 검수 엔진 실행기(일회용) — SCEN 장면 파일(e8a6-scen 형식)을 엔진 runTurn으로 돌려 턴별 dLost·aLost·막힘을 낸다. poke-builder 루트에서: SCEN=<장면> node fix66-review-engine.mjs
import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { S } = require(process.env.SCEN);
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), B = sc.d.map(mon);
    let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
    if (sc.a[0].asleep) st.a.status = { condition: "sleep", turnsElapsed: sc.a[0].wake ? 2 : 1 };
    if (sc.a[0].half) st.a.currentHp = Math.floor(st.a.maxHp / 2);
    if (sc.dhp) st.b.currentHp = Math.floor(st.b.maxHp * sc.dhp);
    if (sc.terrain) { st.field = sc.terrain[0]; st.fieldTurnsRemaining = 5; }
    if (sc.prep) sc.prep(st);
    const turns = [];
    try {
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp, d0 = st.b.currentHp, dn = st.b.slot.pokemonId;
        const act = (side, c) => typeof c === "number" ? { kind: "move", move: data.getMove(side[0].moves[c][0]) } : { kind: "switch", toIndex: 1 - (side === sc.a ? st.sideA : st.sideB).activeIndex };
        const o = rt.runTurn(st, act(sc.a, ac), act(sc.d, dc), () => 0.999); st = o.nextState ?? o.partialResult;
        const aa = o.result.actions?.find((x) => x.actor === "a" && x.move);
        turns.push({ dName: st.b.slot.pokemonId, dLost: dn === st.b.slot.pokemonId ? d0 - st.b.currentHp : null, aLost: a0 - st.a.currentHp, dItem: st.b.currentItemId ?? null, blk: aa?.blockedReason ?? null, called: aa?.sleepTalkCalledMoveName ?? aa?.copycatCalledMoveName ?? null, aMove: aa?.move?.name, pp: JSON.stringify(st.a.remainingPp) });
      }
    } catch (e) { turns.push({ err: String(e.message).slice(0, 120) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify({ res }));
} finally { await server.close(); }
