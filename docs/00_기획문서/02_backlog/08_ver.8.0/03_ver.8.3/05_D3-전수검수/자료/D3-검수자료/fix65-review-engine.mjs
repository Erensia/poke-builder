// fix-65 검수 엔진 테크니션 전수 프로브(일회용). poke-builder 루트에서: node /home/claude/work/engine-tech.mjs
import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
import { createRequire } from "module"; const require = createRequire(import.meta.url);
const S = require("/home/claude/work/fix65-review-scen.cjs");
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (id, moves, ability = null, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");
  function dmg(ab, ko, o) {
    const dmv = o.dmv?.[0] || "잠꼬대";
    let st = battle([mon("핫삼", [ko], ab, o.item?.[0] ?? null), FILL], [mon(o.d?.[0] || "잠만보", [dmv], "정전기", o.ditem?.[0] ?? null), FILL]);
    if (o.boost) st.a.stages.atk = o.boost; if (o.dspe) st.b.stages.spe = o.dspe; if (o.ddef) st.b.stages.def = o.ddef; if (o.hp1) st.a.currentHp = 1; if (o.dhalf) st.b.currentHp = Math.floor(st.b.maxHp / 2);
    if (o.dpar) st.b.status = { condition: "paralysis", turnsElapsed: 0 }; if (o.dpsn) st.b.status = { condition: "poison", turnsElapsed: 0 }; if (o.abrn) st.a.status = { condition: "burn", turnsElapsed: 0 };
    if (o.field) { st.field = o.field[0]; st.fieldTurnsRemaining = 5; } if (o.weather) { st.weather = o.weather[0]; st.weatherTurnsRemaining = 5; }
    let total = 0;
    for (let t = 0; t < (o.item2 ? 2 : 1); t++) {
      const out = rt.runTurn(st, mv(ko), mv(dmv), () => (o.rnd ?? 0.999)); st = out.nextState ?? out.partialResult;
      const act = out.result.actions?.find((x) => x.actor === "a"); if (t === (o.item2 ? 1 : 0)) total = act?.damage ?? 0;
    }
    return total;
  }
  for (const [ko, en, label, o] of S) { const t = dmg("테크니션", ko, o), c = dmg("벌레의알림", ko, o); console.log(JSON.stringify({ ko, label, t, c })); }
} finally { await server.close(); }
