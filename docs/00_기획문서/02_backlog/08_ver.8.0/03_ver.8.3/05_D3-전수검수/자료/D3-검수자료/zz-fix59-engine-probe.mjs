// fix-59 엔진 프로브(일회용, 커밋 금지) — fix59-probe.cjs(Showdown)와 같은 장면
import { createServer } from "vite";
const root = process.cwd();
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sc = await server.ssrLoadModule("/src/lib/statusConditions.ts");
  const vc = await server.ssrLoadModule("/src/lib/volatileConditions.ts");
  const pts = (o = {}) => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...o });
  const mon = (id, moves, ability = null, item = null, points = pts({ atk: 32, spe: 32, hp: 2 })) => ({
    slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points },
    moves: moves.map((m) => data.getMove(m)),
  });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const rnd = () => 0.5;
  const slow = (moves, item = null) => mon("잠만보", moves, "두꺼운지방", item, pts({ hp: 32, def: 32 }));
  const state_ = (st) => { const f = st.b; return JSON.stringify({ hp: f.currentHp, status: f.status, vol: f.volatile, choice: f.choiceLockedMoveId, last: f.lastMoveId, streak: f.lastMoveStreak, pp: f.remainingPp?.["아이언헤드"], lastMove: f.lastMoveId }); };
  function scene(label, prep, item = null, moves = ["아이언헤드", "잠꼬대"]) {
    const st = battle([mon("드래펄트", ["브레이브버드", "잠꼬대"], "클리어바디"), mon("잠만보", ["잠꼬대"])], [slow(moves, item), mon("잠만보", ["잠꼬대"])]);
    st.a.currentHp = 1; prep?.(st);
    console.log(`--- ${label}\n  전 : ${state_(st)}`);
    const o = rt.runTurn(st, mv("브레이브버드"), mv(moves[0]), rnd);
    const ns = o.nextState ?? o.partialResult;
    const acts = o.result.actions.map((a) => `${a.actor}:${a.move?.id ?? "?"}${a.blockedReason ? `[${a.blockedReason}]` : ""}${a.failed ? "[failed]" : ""}`).join(" / ");
    console.log(`  행동: ${acts}\n  후 : ${state_(ns)}`);
  }
  scene("F0 기준");
  scene("F1 잠듦", (st) => { st.b.status = sc.inflictStatus(st.b.status, "sleep", () => 0.5); });
  scene("F2 혼란", (st) => { st.b.volatile = vc.inflictVolatile(st.b.volatile, "confusion", () => 0.5); });
  scene("F3 구애밴드", null, "구애스카프");
  scene("F4 마비", (st) => { st.b.status = sc.inflictStatus(st.b.status, "paralysis"); });
  scene("F5 풀죽음", (st) => { st.b.volatile = vc.inflictVolatile(st.b.volatile, "flinch", () => 0.5); });
} finally { await server.close(); }
