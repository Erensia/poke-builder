// fix-67 검수 엔진 실행(배틀 runTurn + 평가기 evaluateSlotMatchup·computeSoloOffensePower). poke-builder 루트에서: node /home/claude/work/fix67-review-engine.mjs
import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const S = require("/home/claude/work/fix67-review-scen.cjs");
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (id, moves, ability = null, item = null) => ({ pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() });
  const mon = (id, moves, ability, item) => ({ slot: slot(id, moves, ability, item), moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  function run(row, ab) {
    const [, A, m, item, D, dab, dmv, who] = row;
    const aAb = who === "a" ? ab : "클리어바디", dAb = who === "d" ? ab : dab[0];
    const st = battle([mon(A[0], [m[0]], aAb, item?.[0] ?? null), FILL], [mon(D[0], [dmv[0]], dAb, null), FILL]);
    st.a.accuracyStages = { accuracy: 6, evasion: 0 };
    const out = rt.runTurn(st, mv(m[0]), mv(dmv[0]), () => 0.999);
    const dmg = out.result.actions?.find((x) => x.actor === "a")?.damage ?? 0;
    const e = ev.evaluateSlotMatchup(slot(A[0], [m[0]], aAb, item?.[0] ?? null), data.getMove(m[0]), slot(D[0], [dmv[0]], dAb), {});
    const solo = ev.computeSoloOffensePower ? ev.computeSoloOffensePower(slot(A[0], [m[0]], aAb, item?.[0] ?? null), data.getMove(m[0])) : undefined;
    return { dmg, ev: e?.rawOffensePower ?? null, solo: typeof solo === "number" ? solo : solo?.power ?? solo?.rawOffensePower ?? (solo ? JSON.stringify(solo).slice(0, 60) : null) };
  }
  for (const row of S) {
    const t = run(row, "강철정신"), c = run(row, "전투무장");
    const r = (x, y) => (y ? +(x / y).toFixed(3) : null);
    console.log(JSON.stringify({ l: row[0], 배틀: `${t.dmg}/${c.dmg}`, 평가기: r(t.ev, c.ev), 솔로: typeof t.solo === "number" ? r(t.solo, c.solo) : t.solo }));
  }
} finally { await server.close(); }
