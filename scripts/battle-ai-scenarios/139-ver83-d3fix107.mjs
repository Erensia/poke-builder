// 8.3 D3-fix-107 — 먹다남은음식의 턴 종료 회복량은 최대 HP의 1/16(설계 `8.3-D3-fix107-먹다남은음식회복량설계.md`).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const A = mon("잠만보", ["칼춤"], "두꺼운지방", "먹다남은음식", pts());
  const B = mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
  const st = battle([A], [B]);
  const max = st.a.currentHp;
  st.a.currentHp = 1;
  const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
  const healed = o.nextState.a.currentHp - 1;
  check("D3-fix107: 먹다남은음식 회복량은 ⌊최대 HP/16⌋", healed === Math.floor(max / 16), `max ${max} healed ${healed}`);
}
