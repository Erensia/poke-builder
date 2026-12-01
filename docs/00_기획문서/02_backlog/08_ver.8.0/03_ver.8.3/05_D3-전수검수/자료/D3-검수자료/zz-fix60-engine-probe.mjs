// fix-60 엔진 프로브(일회용, 커밋 금지) — 행동하지 못한 턴의 PP
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = (o = {}) => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...o });
  const mon = (id, moves, ability = null, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts({ hp: 32, def: 32 }) }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  function scene(label, prep, { aAb = "두꺼운지방", rnd = () => 0.5, bMove = "누르기" } = {}) {
    const st = battle([mon("잠만보", ["잠꼬대"], aAb), mon("잠만보", ["잠꼬대"])], [mon("잠만보", ["누르기", "잠꼬대", "파괴광선"]), mon("잠만보", ["잠꼬대"])]);
    prep?.(st); const before = st.b.remainingPp["누르기"];
    const o = rt.runTurn(st, mv("잠꼬대"), mv(bMove), rnd); const ns = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((a) => a.actor === "b");
    console.log(`${label}: PP ${before} → ${ns.b.remainingPp["누르기"]}  (${act?.blockedReason ?? "사용"})`);
  }
  scene("G0 기준");
  scene("G1 잠듦", (st) => { st.b.status = { condition: "sleep", turnsElapsed: 1, sleepTurns: 3 }; });
  scene("G1b 잠듦→깨어남", (st) => { st.b.status = { condition: "sleep", turnsElapsed: 3, sleepTurns: 3 }; });
  scene("G2 마비 행동불능", (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; }, { rnd: () => 0 });
  scene("G4 혼란 자해", (st) => { st.b.volatile = { active: { confusion: { turnsRemaining: 3 } } }; }, { rnd: () => 0 });
  scene("G6 반동 턴", (st) => { st.b.volatile = { active: { recharge: { turnsRemaining: 1 } } }; });
  scene("G8 프레셔 + 정상", null, { aAb: "프레셔" });
  scene("G9 프레셔 + 잠듦", (st) => { st.b.status = { condition: "sleep", turnsElapsed: 1, sleepTurns: 3 }; }, { aAb: "프레셔" });
} finally { await server.close(); }
