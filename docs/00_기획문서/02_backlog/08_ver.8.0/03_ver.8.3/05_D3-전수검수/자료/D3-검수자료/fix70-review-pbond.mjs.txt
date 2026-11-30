// fix-70 검수 — 부자유친 둘째 타 × 멀티스케일(엔진 dev). 난수 0.5 고정
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mon = (id, moves, ab, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: P0 }, moves: moves.map((m) => data.getMove(m)) });
  const F = () => mon("잠만보", ["잠꼬대"], "먹보");
  for (const [id, dab] of [["멀티스케일", "멀티스케일"], ["대조 정신력", "정신력"]]) {
    const A = mon("캥카", ["누르기"], "배짱", "캥카나이트"), B = mon("망나뇽", ["잠꼬대"], dab);
    let st = state.createBattleState({ a: { slots: [A, F()].map((m) => m.slot), movesList: [A, F()].map((m) => m.moves) }, b: { slots: [B, F()].map((m) => m.slot), movesList: [B, F()].map((m) => m.moves) } });
    const hp0 = st.b.currentHp;
    const o = rt.runTurn(st, { kind: "move", move: data.getMove("누르기"), mega: true }, { kind: "move", move: data.getMove("잠꼬대") }, () => 0.5);
    const act = o.result.actions?.find?.((x) => x.followUpHitDamage !== undefined) ?? {};
    console.log(`${id}: 총 ${hp0 - o.nextState.b.currentHp}, 첫째 ${act.damage !== undefined ? act.damage - (act.followUpHitDamage ?? 0) : "?"}, 둘째 ${act.followUpHitDamage ?? "?"} (atk=${o.nextState.a.realStats.atk}, def=${st.b.realStats.def}, hp=${hp0})`);
  }
} finally { await server.close(); }
