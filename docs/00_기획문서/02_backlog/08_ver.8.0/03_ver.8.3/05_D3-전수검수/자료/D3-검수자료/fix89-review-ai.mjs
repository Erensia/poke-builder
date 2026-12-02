// fix-89 검수용: 공격 +6인 마릴리(풀피·HP 52%)에서 AI가 배북을 후보로 평가하는지(점수) 확인
const PROJ = process.env.PROJ || "/home/claude/work/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const ai = await server.ssrLoadModule("/src/lib/battle/ai/index.ts");
  const pts = { hp: 32, atk: 32, def: 2, spa: 0, spd: 0, spe: 0 };
  const azu = { pokemonId: "마릴리", moves: ["배북", "폭포오르기", "아쿠아제트", "치근거리기"], ability: "두꺼운지방", item: "먹다남은음식", nature: "의젓", points: pts };
  const opp = { pokemonId: "한카리아스", moves: ["지진", null, null, null], ability: "까칠한피부", item: null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } };
  for (const [atk, hpFrac] of [[0, 1], [6, 1], [6, 0.52], [5, 1]]) {
    const st = state.createBattleState({ a: { slots: [azu], movesList: [azu.moves.map((m) => data.getMove(m))] }, b: { slots: [opp], movesList: [[data.getMove("지진")]] } });
    st.a.stages = { ...st.a.stages, atk };
    st.a.currentHp = Math.floor(st.a.maxHp * hpFrac);
    const d = ai.chooseAiAction(st, "a", 0.5);
    const bd = d.scored.find((s) => s.option.move?.name === "배북");
    console.log(`atk ${atk} HP ${st.a.currentHp}/${st.a.maxHp}: 선택 ${d.action.move?.name ?? d.action.kind} / 배북 점수 ${bd ? bd.score : "후보 없음"} setupFailed=${bd?.option.support?.setupFailed ?? "-"}`);
  }
} finally { await server.close(); }
