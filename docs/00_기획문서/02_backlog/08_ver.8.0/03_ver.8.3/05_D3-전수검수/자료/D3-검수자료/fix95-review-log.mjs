// fix-95 검수용 로그 줄 렌더 — 장면 id 몇 개의 마지막 턴 a 행동을 ActionLines로 그린다. IDS=a,b node fix95-review-log.mjs
const PROJ = process.env.PROJ || "/home/claude/erensia/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
import { createRequire } from "module";
import path from "path";
const require = createRequire(import.meta.url);
const { S } = require(path.resolve(process.env.SCEN || "./fix95-review-scen.cjs"));
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const React = (await import(PROJ + "/node_modules/react/index.js")).default;
  const { renderToStaticMarkup } = await import(PROJ + "/node_modules/react-dom/server.node.js");
  const text = (el) => renderToStaticMarkup(el).replace(/<\/div>/g, "\n").replace(/<[^>]+>/g, "").split("\n").map((s) => s.trim()).filter(Boolean);
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])) });
  for (const id of process.env.IDS.split(",")) {
    const sc = S.find((s) => s.id === id); const A = sc.a.map(mon), D = sc.d.map(mon);
    let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
    st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
    if (sc.ahp) st.a.currentHp = Math.floor(st.a.maxHp * sc.ahp);
    let o;
    for (const [ac, dc] of sc.plan) { o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, () => 0.999); st = o.nextState; }
    const action = o.result.actions.find((x) => x.actor === "a");
    console.log(id + " → " + text(React.createElement(AML.ActionLines, { action, actorName: sc.a[0].sp[0], defenderName: sc.d[0].sp[0], headDamage: 0, headDamagePercent: 0 })).join(" / "));
  }
} finally { await server.close(); }
