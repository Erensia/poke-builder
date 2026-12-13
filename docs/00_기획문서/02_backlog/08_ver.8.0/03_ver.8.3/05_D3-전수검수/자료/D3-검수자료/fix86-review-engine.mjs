// PROJ=<프로젝트> node fix86-review-engine.mjs > en.json — 엔진 runTurn 피해 + battlePower 위력 + 평가기(AI 경로) 위력
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const PROJ = process.env.PROJ;
const { createServer } = await import(PROJ + "/node_modules/vite/dist/node/index.js");
const { S } = require(process.env.SCEN || "./fix86-review-scen.cjs");
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const bp = await server.ssrLoadModule("/src/lib/battlePower.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (m) => ({ pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: null, nature: null, points: pts() });
  const res = {};
  for (const sc of S) {
    const A = sc.a[0], D = sc.d[0];
    let st = state.createBattleState({ a: { slots: [slot(A)], movesList: [A.moves.map((x) => data.getMove(x[0]))] }, b: { slots: [slot(D)], movesList: [D.moves.map((x) => data.getMove(x[0]))] } });
    st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 };
    if (sc.dhpAbs) st.b.currentHp = sc.dhpAbs;
    if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
    const max = st.b.maxHp, d0 = st.b.currentHp, move = data.getMove(A.moves[0][0]), user = sc.kind === "user";
    const o = rt.runTurn(st, { kind: "move", move }, { kind: "move", move: data.getMove("잠꼬대") }, () => 0.999);
    const nx = o.nextState ?? o.partialResult;
    const evr = ev.evaluateSlotMatchup(slot(A), move, slot(D), user ? { attackerHpFraction: sc.ahpAbs / st.a.maxHp } : { defenderHpFraction: d0 / max });
    const enBp = user ? bp.userHpScaledPowerValue(150, sc.ahpAbs / st.a.maxHp) : bp.targetHpRatioPowerValue(100, d0, max);
    res[sc.id] = { max, hp: user ? sc.ahpAbs : d0, bp: enBp, evBp: evr?.damageParts?.hitPowers?.[0] ?? null, dLost: d0 - nx.b.currentHp, aHp: st.a.maxHp };
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
