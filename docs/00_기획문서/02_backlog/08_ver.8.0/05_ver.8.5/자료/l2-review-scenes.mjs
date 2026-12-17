// 8.5 L2 검수 장면 — node l2-review-scenes.mjs <SD 빌드> <저장소>. 명중·비급소·데미지 최대 고정.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const EN = { 잠만보: "Snorlax", 한카리아스: "Garchomp", 대짱이: "Swampert", 홍수몬: "Hitmonchan", 엘레이드: "Gallade", 블래키: "Umbreon", 먹보: "Gluttony", 철주먹: "Iron Fist", 예리함: "Sharpness", 방음: "Soundproof", 드래곤옐: "Dragon Cheer", 코칭: "Coaching", 아로마미스트: "Aromatic Mist", 하이퍼보이스: "Hyper Voice", 지옥찌르기: "Throat Chop", 분함의발구르기: "Stomping Tantrum", 칼춤: "Swords Dance", 철벽: "Iron Defense", 암해머: "Hammer Arm", 브레이크클로: "Crush Claw", 잠꼬대: "Sleep Talk" };
const e = (k) => EN[k] ?? (() => { throw Error("표에 없음 " + k); })();
const P = (sp, ab, mv) => ({ sp, ab, mv });
const foe = (mv = ["철벽"], ab = "먹보", sp = "블래키") => P(sp, ab, mv);
const S = [
  ["지옥찌르기 → 다음 턴 드래곤옐 선택", P("한카리아스", "먹보", ["드래곤옐", "칼춤"]), foe(["지옥찌르기", "철벽"]), [[1, 0], [0, 1]]],
  ["지옥찌르기 → 다음 턴 하이퍼보이스 선택(대조)", P("한카리아스", "먹보", ["하이퍼보이스", "칼춤"]), foe(["지옥찌르기", "철벽"]), [[1, 0], [0, 1]]],
  ["드래곤옐 → 하이퍼보이스(싱글, 급소 변화 없음)", P("한카리아스", "먹보", ["드래곤옐", "하이퍼보이스"]), foe(), [[0, 0], [1, 0]]],
  ["드래곤옐 → 분함의발구르기", P("한카리아스", "먹보", ["드래곤옐", "분함의발구르기"]), foe(), [[0, 0], [1, 0]]],
  ["코칭 → 분함의발구르기", P("한카리아스", "먹보", ["코칭", "분함의발구르기"]), foe(), [[0, 0], [1, 0]]],
  ["아로마미스트 → 분함의발구르기(대조)", P("한카리아스", "먹보", ["아로마미스트", "분함의발구르기"]), foe(), [[0, 0], [1, 0]]],
  ["칼춤 → 분함의발구르기 아님(대조: 성공한 기술)", P("한카리아스", "먹보", ["철벽", "분함의발구르기"]), foe(), [[0, 0], [1, 0]]],
  ["철주먹 암해머", P("잠만보", "철주먹", ["암해머"]), foe(), [[0, 0]]],
  ["암해머(특성 없음, 대조)", P("잠만보", "먹보", ["암해머"]), foe(), [[0, 0]]],
  ["예리함 브레이크클로", P("잠만보", "예리함", ["브레이크클로"]), foe(), [[0, 0]]],
  ["브레이크클로(대조)", P("잠만보", "먹보", ["브레이크클로"]), foe(), [[0, 0]]],
];
const Z = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
function sd([, A, D, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => [{ name: x.sp, species: e(x.sp), ability: e(x.ab), item: "", moves: x.mv.map(e), level: 50, evs: Z, nature: "Serious" }];
  b.randomChance = (n, q) => (q === 100 ? n >= 50 : false); b.randomizer = (d) => d;
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? 99 : rnd(m, n));
  b.setPlayer("p1", { team: t(A) }); b.setPlayer("p2", { team: t(D) }); if (b.requestState === "teampreview") b.makeChoices("team 1", "team 1");
  const out = [];
  for (const [x, y] of plan) {
    const req = b.p1.activeRequest.active[0].moves[x]; const n = b.log.length;
    if (req?.disabled) { out.push("선택 불가"); break; }
    b.makeChoices(`move ${x + 1}`, `move ${y + 1}`); out.push(b.p2.active[0].hp);
    if (process.env.LOG) console.log(b.log.slice(n).join("\n"));
  }
  return out;
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L = (x) => server.ssrLoadModule("/src/lib/" + x);
const data = await L("data.ts"), state = await L("battle/state.ts"), rt = await L("battle/runTurn.ts");
function en([, A, D, plan]) {
  const side = (x) => ({ slots: [{ pokemonId: x.sp, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: null, nature: null, points: Z }], movesList: [x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })())] });
  let st = state.createBattleState({ a: side(A), b: side(D) }); const out = [];
  for (const [x, y] of plan) {
    const m = data.getMove(A.mv[x]); if (state.moveRestrictionOf(st.a, m, st)) { out.push("선택 불가"); break; }
    for (const q of [st.a, st.b]) q.accuracyStages = { ...q.accuracyStages, accuracy: 6 };
    const o = rt.runTurn(st, { kind: "move", move: m }, { kind: "move", move: data.getMove(D.mv[y]) }, () => 0.999); st = o.nextState; out.push(st.b.currentHp);
    if (process.env.LOG) console.log(JSON.stringify(o.result.actions?.map((q) => [q.move?.id, q.blockedReason])));
  }
  return out;
}
let bad = 0; for (const s of S) { const a = sd(s), b = en(s), ok = a.join() === b.join(); if (!ok) bad++; console.log(ok ? "○" : "×", s[0], "| SD", a.join(" → "), "| 엔진", b.join(" → ")); }
console.log("불일치", bad, "/", S.length); await server.close(); process.exit(0);
