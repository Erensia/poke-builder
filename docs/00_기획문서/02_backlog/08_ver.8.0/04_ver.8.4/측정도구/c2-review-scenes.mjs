// 8.4 C2 검수 장면 — 엔진만. 사용: node c2-review-scenes.mjs <저장소>
// 각 턴 뒤 캐스퐁 쪽 fighter의 types, 설계 규칙의 이미지, 검수 권고 규칙의 이미지를 찍는다.
import { pathToFileURL } from "node:url";
const ROOT = process.argv[2];
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const L = (p) => server.ssrLoadModule(p);
const data = await L("/src/lib/data.ts"), S = await L("/src/lib/battle/state.ts"), rt = await L("/src/lib/battle/runTurn.ts");
const sp = await L("/src/lib/sprites.ts");

const mon = (s, a, moves, item = null) => ({ s, a, moves, item });
const mk = (m) => ({ slot: { pokemonId: m.s, moves: [...m.moves, null, null, null, null].slice(0, 4), ability: m.a, item: m.item, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => data.getMove(x)) });
const file = (u) => (u ? decodeURI(u).split("/").pop() : "null");
const FC = { 쾌청: "불꽃", 비: "물", 눈: "얼음" }; const fc = (w) => (w ? FC[w] : undefined);

// 설계 §4-3 규칙 / 검수 권고 규칙
function img(f, st, rule) {
  const pk = data.getPokemon(f.transformedIntoPokemonId ?? f.slot.pokemonId);
  let t;
  if (f.transformedIntoPokemonId) t = f.types[0];
  else if (S.abilityOf(f)?.weatherFormChange) t = fc(S.activeWeather(st));
  else t = rule === "rec" ? f.types[0] : undefined;
  return file(sp.resolvePokemonSpriteUrl(pk, { forecastType: t }));
}

function run(sc) {
  const A = sc.a.map(mk), B = sc.b.map(mk);
  let st = S.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } }, () => 0.999);
  sc.en?.(st);
  const show = (label) => {
    const f = st[sc.watch ?? "a"];
    console.log(`  ${label} weather=${st.weather ?? "-"} active=${S.activeWeather(st) ?? "-"} ability=${f.effectiveAbilityId} types=${f.types.join("/")} | 설계=${img(f, st, "design")} 권고=${img(f, st, "rec")}`);
  };
  show("T0");
  sc.turns.forEach(([ca, cb], i) => {
    st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
    const act = (list, f, c) => c.startsWith("s") ? { kind: "switch", toIndex: Number(c.slice(1)) - 1 } : { kind: "move", move: data.getMove(f.slot.moves[Number(c.slice(1)) - 1]) };
    const o = rt.runTurn(st, act(A, st.a, ca), act(B, st.b, cb), () => 0.999);
    st = o.nextState ?? st;
    show(`T${i + 1}`);
  });
}

const CAS = (moves, item) => mon("캐스퐁", "기분파", moves, item);
const LAX = (moves, a = "두꺼운지방") => mon("잠만보", a, moves);
const sun = (st) => { st.weather = "쾌청"; st.weatherTurnsRemaining = 5; for (const k of ["a", "b"]) S.applyForecastForm(st[k], S.activeWeather(st)); };
const scenes = [
  { id: "1 쾌청 시작 → 비로 바꿈", en: sun, a: [CAS(["비바라기", "칼춤"])], b: [LAX(["칼춤"])], turns: [["m1", "m1"]] },
  { id: "2 쾌청 중 물붓기 맞음(기분파 유지)", en: sun, a: [CAS(["칼춤"])], b: [LAX(["물붓기", "칼춤"])], turns: [["m1", "m1"], ["m1", "m2"]] },
  { id: "3 쾌청 중 위액 맞음 → 쾌청 끝날 때까지", en: (st) => { sun(st); st.weatherTurnsRemaining = 2; }, a: [CAS(["칼춤"])], b: [LAX(["위액", "칼춤"])], turns: [["m1", "m1"], ["m1", "m2"], ["m1", "m2"]] },
  { id: "4 쾌청 중 고민씨 맞음", en: sun, a: [CAS(["칼춤"])], b: [LAX(["고민씨"])], turns: [["m1", "m1"]] },
  { id: "5 쾌청 중 스킬스왑(잠만보가 기분파를 받음)", en: sun, watch: "b", a: [CAS(["칼춤"])], b: [LAX(["스킬스왑", "칼춤"])], turns: [["m1", "m1"], ["m1", "m2"]] },
  { id: "6 캐스퐁 쾌청 → 메타몽 변신(기술) → 캐스퐁 물붓기 → 비바라기", watch: "b", a: [CAS(["쾌청", "물붓기", "비바라기"])], b: [mon("메타몽", "유연", ["변신"])], turns: [["m1", "m1"], ["m2", "m1"], ["m3", "m1"]] },
  { id: "7 쾌청 중 괴짜 메타몽 등장(교체)", en: sun, watch: "b", a: [CAS(["칼춤"])], b: [LAX(["칼춤"]), mon("메타몽", "괴짜", ["칼춤"])], turns: [["m1", "s2"]] },
  { id: "8 쾌청 중 상대 날씨부정 교체 등장", en: sun, a: [CAS(["칼춤"])], b: [LAX(["칼춤"]), LAX(["칼춤"], "날씨부정")], turns: [["m1", "s2"], ["m1", "m1"]] },
];
for (const sc of scenes) { console.log(`\n## ${sc.id}`); try { run(sc); } catch (e) { console.log("  ERR " + e.stack.split("\n").slice(0, 3).join(" ")); } }
await server.close();
