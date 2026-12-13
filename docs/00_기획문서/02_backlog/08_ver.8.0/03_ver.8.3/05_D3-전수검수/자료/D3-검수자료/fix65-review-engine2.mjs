// fix-65 검수: 매치업 평가기(evaluateSlotMatchup — 계산기 화면·AI 데미지 예측) 테크니션 판정. poke-builder 루트에서 실행.
import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (id, moves, ability, item = null) => ({ pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() });
  const rows = [
    ["애크러뱃 도구 없음", "애크러뱃", "잠만보", {}, null],
    ["애크러뱃 도구 있음", "애크러뱃", "잠만보", {}, "먹다남은음식"],
    ["풀묶기 vs 피카츄", "풀묶기", "피카츄", {}, null],
    ["일렉트릭볼 vs 잠만보", "일렉트릭볼", "잠만보", {}, null],
    ["기사회생(풀피 가정)", "기사회생", "잠만보", {}, null],
    ["내던지기 먹다남은음식", "내던지기", "잠만보", {}, "먹다남은음식"],
    ["어시스트파워 +3", "어시스트파워", "잠만보", { attackerStages: { atk: 3, def: 0, spa: 0, spd: 0, spe: 0 } }, null],
    ["보복 후공", "보복", "잠만보", { attackerMovesLast: true }, null],
    ["솔라빔 비", "솔라빔", "잠만보", { weather: "비" }, null],
    ["하드프레스 반피", "하드프레스", "잠만보", { defenderHpFraction: 0.5 }, null],
  ];
  for (const [label, mvName, def, opt, item] of rows) {
    const r = (ab) => ev.evaluateSlotMatchup(slot("핫삼", [mvName], ab, item), data.getMove(mvName), slot(def, ["잠꼬대"], "정전기"), opt)?.rawOffensePower ?? 0;
    const t = r("테크니션"), c = r("벌레의알림");
    console.log(label.padEnd(22), Math.round(t), Math.round(c), (t / c).toFixed(3), Math.abs(t / c - 1) < 0.02 ? "미발동" : "발동");
  }
} finally { await server.close(); }

// ---- 이하 별도 파일로 저장해 실행: -스킨 × 웨더볼 ----
// // fix-65 검수 B: 엔진 -스킨 × 웨더볼. poke-builder 루트에서 실행.
// import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
// const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
// try {
//   const data = await server.ssrLoadModule("/src/lib/data.ts");
//   const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
//   const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
//   const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
//   const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
//   const slot = (id, moves, ability, item = null) => ({ pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() });
//   const mon = (id, moves, ability, item) => ({ slot: slot(id, moves, ability, item), moves: moves.map((m) => data.getMove(m)) });
//   const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
//   const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");
//   const cases = [["님피아", "페어리스킨", null, false], ["아마루르가", "프리즈스킨", null, false], ["파비코리", "자연회복", "파비코리나이트", true], ["얼음귀신", "정신력", "얼음귀신나이트", true]];
//   for (const [sp, ab, item, mega] of cases) for (const [mvName, w] of [["웨더볼", null], ["웨더볼", "쾌청"], ["하이퍼보이스", null]]) {
//     let st = battle([mon(sp, [mvName], ab, item), FILL], [mon("잠만보", ["잠꼬대"], "두꺼운지방"), FILL]);
//     if (w) { st.weather = w; st.weatherTurnsRemaining = 5; }
//     const o = rt.runTurn(st, { kind: "move", move: data.getMove(mvName), mega }, { kind: "move", move: data.getMove("잠꼬대") }, () => 0.999);
//     const act = o.result.actions.find((x) => x.actor === "a");
//     const ns = o.nextState ?? o.partialResult;
//     const evr = mega ? null : ev.evaluateSlotMatchup(slot(sp, [mvName], ab, item), data.getMove(mvName), slot("잠만보", ["잠꼬대"], "두꺼운지방"), w ? { weather: w } : {});
//     console.log(JSON.stringify({ sp, ab: ns.a.slot.ability, mv: mvName, w, dmg: act.damage, type: act.effectiveMoveType ?? act.moveType, evalPower: evr ? Math.round(evr.rawOffensePower) : "-" }));
//   }
// } finally { await server.close(); }

// ---- 이하 별도 파일로 저장해 실행: 천진·날카로운눈 명중 ----
// // fix-65 검수 C: 엔진 computeBattleHitChance(엔진·AI 공유) × 천진·날카로운눈. poke-builder 루트에서 실행.
// import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
// const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
// try {
//   const data = await server.ssrLoadModule("/src/lib/data.ts");
//   const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
//   const hc = await server.ssrLoadModule("/src/lib/battle/hitChance.ts");
//   const am = await server.ssrLoadModule("/src/lib/abilityModifiers.ts");
//   const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
//   const sl = (id, ab) => ({ pokemonId: id, moves: ["문포스", null, null, null], ability: ab, item: null, nature: null, points: pts() });
//   const run = (aAb, dAb, aAcc, dEva, mv) => {
//     const st = state.createBattleState({ a: { slots: [sl("픽시", aAb)], movesList: [[data.getMove(mv)]] }, b: { slots: [sl("픽시", dAb)], movesList: [[data.getMove(mv)]] } });
//     st.a.accuracyStages = { accuracy: aAcc, evasion: 0 }; st.b.accuracyStages = { accuracy: 0, evasion: dEva };
//     const A = data.getAbility(aAb), D = am.resolveEffectiveDefenderAbility(A, data.getAbility(dAb));
//     const r = hc.computeBattleHitChance({ state: st, attacker: st.a, defender: st.b, move: data.getMove(mv), attackerAbility: A, defenderAbility: D, attackerItem: undefined, defenderItem: undefined, attackerMovesSecond: false });
//     return r === null ? "필중" : Math.round(r * 100);
//   };
//   const R = [
//     ["사용자 천진, 상대 회피 +6", "천진", "매직가드", 0, 6, "문포스"], ["사용자 천진, 자기 명중 +2·상대 회피 +6", "천진", "매직가드", 2, 6, "문포스"],
//     ["대조, 회피 +6 / −6", "매직가드", "매직가드", 0, 6, "문포스"], ["", "매직가드", "매직가드", 0, -6, "문포스"],
//     ["방어자 천진, 명중 −6", "매직가드", "천진", -6, 0, "문포스"], ["방어자 천진, 명중 +6·자기 회피 +2", "매직가드", "천진", 6, 2, "문포스"],
//     ["방어자 천진, 명중 −6(틀깨기)", "틀깨기", "천진", -6, 0, "문포스"], ["양쪽 천진, 명중 +3·회피 +3", "천진", "천진", 3, 3, "문포스"],
//     ["날카로운눈 폭풍(70) 회피 −2", "날카로운눈", "매직가드", 0, -2, "폭풍"], ["날카로운눈 폭풍(70) 회피 −1", "날카로운눈", "매직가드", 0, -1, "폭풍"],
//     ["날카로운눈 폭풍(70) 회피 +2", "날카로운눈", "매직가드", 0, 2, "폭풍"], ["천진 폭풍(70) 회피 −2", "천진", "매직가드", 0, -2, "폭풍"],
//   ];
//   for (const [l, a, d, x, y, mv] of R) console.log(JSON.stringify({ l, n: run(a, d, x, y, mv) }));
// } finally { await server.close(); }
