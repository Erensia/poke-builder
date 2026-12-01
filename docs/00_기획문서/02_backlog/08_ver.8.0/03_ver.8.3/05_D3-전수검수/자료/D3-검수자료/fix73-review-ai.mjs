// ⑧ AI turnsToKo: 쾌청에서 선파워·건조피부·먹보 잠만보가 같은 공격률로 쓰러지는 기대 턴
import { createServer } from "file:///home/claude/src/pb/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: "/home/claude/src/pb", server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const tr = await server.ssrLoadModule("/src/lib/battle/ai/turnRates.ts");
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mk = (ab, sun) => {
    const sl = (a) => ({ pokemonId: "잠만보", moves: ["잠꼬대", null, null, null], ability: a, item: null, nature: null, points: pts });
    const st = state.createBattleState({ a: { slots: [sl("먹보")], movesList: [[data.getMove("잠꼬대")]] }, b: { slots: [sl(ab)], movesList: [[data.getMove("잠꼬대")]] } });
    if (sun) { st.weather = "쾌청"; st.weatherTurnsRemaining = sun; }
    return st;
  };
  for (const sun of [0, 5, 2]) for (const ab of ["선파워", "건조피부", "먹보"]) {
    const st = mk(ab, sun);
    const out = tr.withEndOfTurnModel(true, () => tr.turnsToKo(0.1, st.a, st.b, undefined, undefined, st));
    console.log(`날씨 ${sun ? "쾌청 남은 " + sun : "없음"} ${ab}: turnsToKo(0.1) = ${out.toFixed(4)}`);
  }
} finally { await server.close(); }
