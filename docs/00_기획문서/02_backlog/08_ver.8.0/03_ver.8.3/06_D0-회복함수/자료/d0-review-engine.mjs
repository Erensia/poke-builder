// D0 검수 — 회복봉인 누락 장면을 엔진 runTurn으로 돌린다. node d0-engine.mjs <저장소>
const ROOT = process.argv[2];
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const mk = (sp, ab, moves, item = null) => ({ slot: { pokemonId: sp, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: pts }, moves: moves.map((x) => data.getMove(x)) });
const rnd = () => 0.999;
const HB = { healBlock: { turnsRemaining: 5 } };
function run(name, A, D, prep, plan, show) {
  let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  prep(st);
  for (const [ac, dc] of plan) {
    const a0 = st.a.currentHp, b0 = st.b.currentHp;
    const o = rt.runTurn(st, { kind: "move", move: A[st.sideA.activeIndex].moves[ac] }, { kind: "move", move: D[st.sideB.activeIndex].moves[dc] }, rnd);
    st = o.nextState;
    console.log(`${name}: a ${a0}→${st.a.currentHp}  b ${b0}→${st.b.currentHp}` + (show ? "  " + JSON.stringify(o.result.actions.map((x) => ({ actor: x.actor, mv: x.move?.name, st: x.sleepTalkCalledMoveName, cc: x.copycatCalledMoveName, heal: x.healedAmount, bl: x.blockedReason ?? x.restrictionBlockedKind, rev: x.revivedPartyName }))) : ""));
  }
  return st;
}
const setHB = (f) => { f.volatile = { active: { ...f.volatile.active, ...HB } }; };
run("H1 치유파동→봉인 대상", [mk("야도란", "마이페이스", ["치유파동"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.b.currentHp = 50; setHB(s.b); }, [[0, 0]], 1);
run("H1c 대조", [mk("야도란", "마이페이스", ["치유파동"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.b.currentHp = 50; }, [[0, 0]], 1);
run("H2 봉인 잠꼬대→HP회복", [mk("잠만보", "두꺼운지방", ["잠꼬대", "HP회복"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.a.currentHp = 50; s.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true }; setHB(s.a); }, [[0, 0]], 1);
run("H2b 봉인 잠꼬대→힘흡수", [mk("라플레시아", "엽록소", ["잠꼬대", "힘흡수"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.a.currentHp = 50; s.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true }; setHB(s.a); }, [[0, 0]], 1);
run("H3 봉인 흉내쟁이→HP회복", [mk("루카리오", "정신력", ["흉내쟁이"])], [mk("프테라", "프레셔", ["HP회복"])], (s) => { s.a.currentHp = 50; s.b.currentHp = 50; setHB(s.a); }, [[0, 0]], 1);
run("H4 봉인 회생의기도", [mk("빠르모트", "축전", ["회생의기도"]), mk("한카리아스", "까칠한피부", ["칼춤"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { setHB(s.a); s.sideA.party[1].currentHp = 0; }, [[0, 0]], 1);
const s2b = run("H2b' 힘흡수 상대 공격 랭크", [mk("라플레시아", "엽록소", ["잠꼬대", "힘흡수"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.a.currentHp = 50; s.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true }; setHB(s.a); }, [[0, 0]], 0);
console.log("   상대 공격 랭크:", s2b.b.stages.atk);
run("H2c 봉인 잠꼬대→기가드레인", [mk("라플레시아", "엽록소", ["잠꼬대", "기가드레인"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.a.currentHp = 50; s.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true }; setHB(s.a); }, [[0, 0]], 1);
run("H2d 봉인 직접 기가드레인(대조)", [mk("라플레시아", "엽록소", ["기가드레인"])], [mk("한카리아스", "까칠한피부", ["칼춤"])], (s) => { s.a.currentHp = 50; setHB(s.a); }, [[0, 0]], 1);
const us = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts").catch(() => null);
await server.close();
