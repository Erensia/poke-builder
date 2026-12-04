// fix-92 검수 보조: 필드 대상 변화기(트릭룸·코트체인지, SD target "all" — 명중 판정 없음)가 엔진에서 명중 굴림에 빗나가는지
// 상대 회피 +6 또는 사용자 명중 −6, 난수 0.1/0.5/0.999. node fix92-review-fieldacc.mjs (PROJ=<저장소>)
const PROJ = process.env.PROJ || "/home/claude/poke-builder";
const { createServer } = await import("file://" + PROJ + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (id, moves) => ({ pokemonId: id, moves: [...moves, null, null, null].slice(0, 4), ability: "먹보", item: null, nature: null, points: pts() });
  for (const name of ["트릭룸", "코트체인지"]) for (const mode of ["상대 회피 +6", "사용자 명중 −6"]) for (const r of [0.1, 0.5, 0.999]) {
    const st = state.createBattleState({ a: { slots: [slot("스코빌런", [name])], movesList: [[data.getMove(name)]] }, b: { slots: [slot("잠만보", ["잠꼬대"])], movesList: [[data.getMove("잠꼬대")]] } });
    if (mode.startsWith("상대")) st.b.accuracyStages = { ...st.b.accuracyStages, evasion: 6 }; else st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: -6 };
    st.sideA.hazards = { ...st.sideA.hazards, stealthRock: true };
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(name) }, { kind: "move", move: data.getMove("잠꼬대") }, () => r);
    const n = o.nextState ?? o.partialResult; const act = (o.result ?? o.turnResult).actions.find((x) => (x.moveName ?? x.move?.name) === name);
    console.log(`${name} | ${mode} | 난수 ${r} → hit ${act?.hit} | 트릭룸 ${n.trickRoomTurnsRemaining ?? "-"} | 스텔스록 A쪽 ${!!n.sideA.hazards.stealthRock} B쪽 ${!!n.sideB.hazards.stealthRock}`);
  }
} finally { await server.close(); }
