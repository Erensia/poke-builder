// fix-70 검수 엔진 실전투 프로브(일회용) — pb 루트에서 실행. 난수 0.5 고정(난수 93%, 급소 없음)
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mon = (id, moves, ab, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: P0 }, moves: moves.map((m) => data.getMove(m)) });
  const F = () => mon("잠만보", ["잠꼬대"], "먹보");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const run = (id, A, B, am, bm, prep) => {
    let st = state.createBattleState({ a: { slots: [A, F()].map((m) => m.slot), movesList: [A, F()].map((m) => m.moves) }, b: { slots: [B, F()].map((m) => m.slot), movesList: [B, F()].map((m) => m.moves) } });
    prep?.(st);
    const hp0 = st.b.currentHp;
    const o = rt.runTurn(st, mv(am), mv(bm), () => 0.5);
    console.log(`${id}: spa=${st.a.realStats.spa} atk=${st.a.realStats.atk} 방어측 def=${st.b.realStats.def} spd=${st.b.realStats.spd} → 피해 ${hp0 - o.nextState.b.currentHp}`);
  };
  run("B1 리자몽 화염방사 → 잠만보(두꺼운지방)", mon("리자몽", ["화염방사"], "선파워"), mon("잠만보", ["잠꼬대"], "두꺼운지방"), "화염방사", "잠꼬대");
  run("B2 리자몽 화염방사 → 독개굴(건조피부)", mon("리자몽", ["화염방사"], "선파워"), mon("독개굴", ["잠꼬대"], "건조피부"), "화염방사", "잠꼬대");
  run("B3 틀깨기 한카리아스 불꽃엄니 → 잠만보(두꺼운지방)", mon("한카리아스", ["불꽃엄니"], "틀깨기"), mon("잠만보", ["잠꼬대"], "두꺼운지방"), "불꽃엄니", "잠꼬대");
  run("B4 에브이 사이코쇼크 → 트리미앙(퍼코트)", mon("에브이", ["사이코쇼크"], "싱크로"), mon("트리미앙", ["잠꼬대"], "퍼코트"), "사이코쇼크", "잠꼬대");
} finally { await server.close(); }
