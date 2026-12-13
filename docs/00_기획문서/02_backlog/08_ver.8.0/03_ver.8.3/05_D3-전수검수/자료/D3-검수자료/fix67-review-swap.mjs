import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (id, moves, ability) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item: null, nature: null, points: pts() }, moves: moves.map((m) => data.getMove(m)) });
  const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  for (const ab of ["강철정신", "전투무장"]) {
    let st = state.createBattleState({ a: { slots: [mon("픽시", ["스킬스왑", "코멧펀치"], "매직가드").slot, FILL.slot], movesList: [[data.getMove("스킬스왑"), data.getMove("코멧펀치")], FILL.moves] }, b: { slots: [mon("나이킹", ["아이언헤드"], ab).slot, FILL.slot], movesList: [[data.getMove("아이언헤드")], FILL.moves] } });
    st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 };
    let o = rt.runTurn(st, mv("스킬스왑"), mv("아이언헤드"), () => 0.999); const t1 = o.result.actions.find((x) => x.actor === "b")?.damage; st = o.nextState;
    o = rt.runTurn(st, mv("코멧펀치"), mv("아이언헤드"), () => 0.999); const t2 = o.result.actions.find((x) => x.actor === "a")?.damage;
    console.log(JSON.stringify({ ab, 나이킹아이언헤드1턴: t1, 픽시코멧펀치2턴: t2, 픽시특성: o.nextState?.a.slot?.ability ?? st.a.ability, 나이킹특성: st.b.slot?.ability ?? st.b.ability }));
  }
} finally { await server.close(); }
