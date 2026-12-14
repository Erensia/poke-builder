// 8.4 C2 화면 대체 시험 — BattleFighterCard를 서버 렌더링해 카드 머리의 이미지 파일을 확인한다.
// 사용(저장소 루트): node docs/00_기획문서/02_backlog/08_ver.8.0/04_ver.8.4/측정도구/c2-card-test.mjs
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const L = (p) => server.ssrLoadModule(p);
const data = await L("/src/lib/data.ts");
const S = await L("/src/lib/battle/state.ts");
const rt = await L("/src/lib/battle/runTurn.ts");
const { BattleFighterCard } = await L("/src/components/battleLog/BattleFighterCard.tsx");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");

const mon = (s, a, moves) => ({
  slot: { pokemonId: s, moves: [...moves, null, null, null, null].slice(0, 4), ability: a, item: null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } },
  moves: moves.map((x) => data.getMove(x)),
});
const castform = (moves = ["칼춤"]) => mon("캐스퐁", "기분파", moves);
const snorlax = (moves = ["칼춤"], ability = "두꺼운지방") => mon("잠만보", ability, moves);

function battle(a, b) {
  return S.createBattleState({ a: { slots: [a.slot], movesList: [a.moves] }, b: { slots: [b.slot], movesList: [b.moves] } }, () => 0.999);
}
function setWeather(st, weather) {
  st.weather = weather;
  st.weatherTurnsRemaining = weather ? 5 : 0;
  for (const k of ["a", "b"]) S.applyForecastForm(st[k], S.activeWeather(st));
  return st;
}
function turn(st, a, b, moveA, moveB) {
  for (const k of ["a", "b"]) st[k].accuracyStages.accuracy = 6;
  const act = (id) => ({ kind: "move", move: data.getMove(id) });
  return rt.runTurn(st, act(moveA), act(moveB), () => 0.999).nextState ?? st;
}

/** side 편 카드의 첫 이미지 파일 이름 */
function shown(st, side = "a", aiSide = null) {
  const pokemon = data.getPokemon(st[side].slot.pokemonId);
  const html = renderToStaticMarkup(
    createElement(BattleFighterCard, {
      side, pokemon, battleState: st, aiSide, aiThinking: false, log: [], selection: { a: [0], b: [0] },
      battleSide: () => undefined, buildableIndices: () => [0], pokemonAt: () => pokemon,
    }),
  );
  return decodeURI(html.match(/<img src="([^"]+)"/)?.[1] ?? "").split("/").pop();
}

let failed = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name} — ${actual}${ok ? "" : ` (기대 ${expected})`}`);
}

const BASE = "캐스퐁.webp";
const SUN = "캐스퐁(태양의 모습).webp";
const RAIN = "캐스퐁(빗방울의 모습).webp";
const SNOW = "캐스퐁(설운의 모습).webp";

let st = battle(castform(), snorlax());
check("날씨 없음", shown(st), BASE);
check("쾌청", shown(setWeather(st, "쾌청")), SUN);
check("비", shown(setWeather(st, "비")), RAIN);
check("눈", shown(setWeather(st, "눈")), SNOW);
check("날씨 해제", shown(setWeather(st, undefined)), BASE);
check("AI 상대 카드(쾌청)", shown(setWeather(st, "쾌청"), "a", "a"), SUN);

check("날씨부정 상대", shown(setWeather(battle(castform(), snorlax(["칼춤"], "날씨부정")), "쾌청")), BASE);

st = turn(setWeather(battle(castform(), snorlax(["물붓기"])), "쾌청"), null, null, "칼춤", "물붓기");
check(`쾌청 중 물붓기(types=${st.a.types})`, shown(st), SUN);

st = turn(setWeather(battle(castform(), snorlax(["위액"])), "쾌청"), null, null, "칼춤", "위액");
check(`쾌청 중 위액(ability=${st.a.effectiveAbilityId})`, shown(st), SUN);
st.weather = undefined;
check("위액 뒤 쾌청 종료 — 모습 유지", shown(st), SUN);

st = turn(setWeather(battle(castform(), mon("메타몽", "유연", ["변신"])), "쾌청"), null, null, "칼춤", "변신");
check(`변신한 메타몽(transformed=${!!st.b.transformed})`, shown(st, "b"), SUN);
st.weather = undefined;
check("변신 뒤 날씨 종료 — 복사한 모습 유지", shown(st, "b"), SUN);

check("불꽃 타입 다른 종은 그대로", shown(battle(mon("리자몽", "맹화", ["칼춤"]), snorlax())), "리자몽.webp");

await server.close();
console.log(failed ? `\n실패 ${failed}건` : "\n전부 통과");
process.exit(failed ? 1 : 0);
