// 같은 장면의 엔진 쪽(일회용). 프로젝트 루트에서 .mjs로 복사해 node로 실행 — vite 경로는 이 PC 기준이라 바꿔 쓴다.
// 로킥(=Low Sweep) vs 안다리걸기(=Low Kick) 엔진 피해 — 핫삼(벌레의알림, 포인트 0) → 잠만보·피카츄
import { createServer } from "file:///C:/Users/kyongmin.kim/Documents/side-project/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: "C:/Users/kyongmin.kim/Documents/side-project", server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (id, moves, ability) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item: null, nature: null, points: pts() }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");
  for (const [mvName, def] of [["안다리걸기", "잠만보"], ["로킥", "잠만보"], ["안다리걸기", "피카츄"], ["로킥", "피카츄"]]) {
    const st = battle([mon("핫삼", [mvName], "벌레의알림"), FILL], [mon(def, ["잠꼬대"], def === "잠만보" ? "두꺼운지방" : "정전기"), FILL]);
    const hp0 = st.b.currentHp;
    const o = rt.runTurn(st, mv(mvName), mv("잠꼬대"), () => 0.999);
    const ns = o.nextState ?? o.partialResult;
    console.log(mvName.padEnd(6), "→", def, "피해", hp0 - ns.b.currentHp);
  }
} finally { await server.close(); }
