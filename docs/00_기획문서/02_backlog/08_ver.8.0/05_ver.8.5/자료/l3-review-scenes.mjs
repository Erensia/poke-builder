// 8.5 L3 검수 장면 — node l3-review-scenes.mjs <SD 빌드> <저장소>. 명중·비급소·데미지 최대 고정. 값은 상대의 남은 HP.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const EN = { 잠만보: "Snorlax", 한카리아스: "Garchomp", 블래키: "Umbreon", 브리가론: "Chesnaught", 먹보: "Gluttony", 철주먹: "Iron Fist", 예리함: "Sharpness", 방탄: "Bulletproof", 드래곤옐: "Dragon Cheer", 코칭: "Coaching", 아로마미스트: "Aromatic Mist", 당신먼저: "After You", 사이드체인지: "Ally Switch", 와이드가드: "Wide Guard", 순서미루기: "Quash", 분함의발구르기: "Stomping Tantrum", 칼춤: "Swords Dance", 철벽: "Iron Defense", 암해머: "Hammer Arm", 브레이크클로: "Crush Claw", 록블라스트: "Rock Blast", 전자포: "Zap Cannon", 암석포: "Rock Wrecker", 부리캐논: "Beak Blast", 섀도볼: "Shadow Ball", 에어커터: "Air Cutter" };
const e = (k) => EN[k] ?? (() => { throw Error("표에 없음 " + k); })();
const P = (sp, ab, mv) => ({ sp, ab, mv });
const foe = (ab = "먹보", sp = "블래키") => P(sp, ab, ["철벽"]);
const tantrum = (m) => [`${m} → 분함의발구르기`, P("한카리아스", "먹보", [m, "분함의발구르기"]), foe(), [[0, 0], [1, 0]]];
const one = (n, ab, m, d = foe()) => [n, P("잠만보", ab, [m]), d, [[0, 0]]];
const S = [
  ...["드래곤옐", "코칭", "아로마미스트", "순서미루기", "당신먼저", "사이드체인지", "와이드가드", "칼춤"].map(tantrum),
  one("철주먹 암해머", "철주먹", "암해머"), one("암해머(대조)", "먹보", "암해머"),
  one("예리함 브레이크클로", "예리함", "브레이크클로"), one("브레이크클로(대조)", "먹보", "브레이크클로"), one("예리함 에어커터", "예리함", "에어커터"),
  ...["록블라스트", "전자포", "암석포", "부리캐논", "섀도볼"].map((m) => one(`방탄에 ${m}`, "먹보", m, foe("방탄", "브리가론"))),
];
const Z = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
function sd([, A, D, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => [{ name: x.sp, species: e(x.sp), ability: e(x.ab), item: "", moves: x.mv.map(e), level: 50, evs: Z, nature: "Serious" }];
  b.randomChance = (n, q) => (q === 100 ? n >= 50 : false); b.randomizer = (d) => d;
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? 99 : rnd(m, n));
  b.setPlayer("p1", { team: t(A) }); b.setPlayer("p2", { team: t(D) }); if (b.requestState === "teampreview") b.makeChoices("team 1", "team 1");
  const out = [];
  for (const [x, y] of plan) { const n = b.log.length; b.makeChoices(`move ${x + 1}`, `move ${y + 1}`); out.push(b.p2.active[0].hp); if (process.env.LOG) console.log(b.log.slice(n).join("\n")); }
  return out;
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L = (x) => server.ssrLoadModule("/src/lib/" + x);
const data = await L("data.ts"), state = await L("battle/state.ts"), rt = await L("battle/runTurn.ts"), uc = await L("battle/ai/usageConditions.ts");
function en([, A, D, plan]) {
  const side = (x) => ({ slots: [{ pokemonId: x.sp, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: null, nature: null, points: Z }], movesList: [x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })())] });
  let st = state.createBattleState({ a: side(A), b: side(D) }); const out = [];
  const ai = uc.isUsageBlocked(st, st.a, data.getMove(A.mv[0]), st.b);
  for (const [x, y] of plan) {
    for (const q of [st.a, st.b]) q.accuracyStages = { ...q.accuracyStages, accuracy: 6 };
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(A.mv[x]) }, { kind: "move", move: data.getMove(D.mv[y]) }, () => 0.999); st = o.nextState; out.push(st.b.currentHp);
  }
  return [out, ai];
}
let bad = 0; for (const s of S) { const a = sd(s), [b, ai] = en(s), ok = a.join() === b.join(); if (!ok) bad++; console.log(ok ? "○" : "×", s[0], "| SD", a.join(" → "), "| 엔진", b.join(" → "), ai ? "| AI 제외" : ""); }
console.log("불일치", bad, "/", S.length); await server.close(); process.exit(0);
