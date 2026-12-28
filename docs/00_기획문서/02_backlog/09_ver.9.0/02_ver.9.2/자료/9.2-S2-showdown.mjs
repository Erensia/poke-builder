// 9.2 S2: 역산이 읽는 보정에서 평가기(evaluateSlotMatchup)의 데미지 난수 16개·스피드를 Showdown(bbd68c4f, M-D)과 대조한다.
// 저장소 루트에서 실행: node <이 파일> <showdown-build.cjs 출력 폴더> [out.json]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";

const root = process.cwd();
const req = createRequire(root + "/package.json");
const { Battle, Teams, Dex } = createRequire(import.meta.url)(process.argv[2] + "/dist/sim");
const { createServer } = await import(pathToFileURL(req.resolve("vite")).href);
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const L = (p) => server.ssrLoadModule(p);
const data = await L("/src/lib/data.ts");
const ev = await L("/src/lib/matchupEvaluator.ts");
const F = await L("/src/lib/damageFormula.ts");
const D = await L("/src/lib/defenseInference.ts");
const A = await L("/src/lib/attackInference.ts");
const S = await L("/src/lib/speedInference.ts");
const SC = await L("/src/lib/statCalculator.ts");


// ── 이름 대응 (프로젝트 한글 id ↔ Showdown)
const ABILITY = { 두꺼운지방: "Thick Fat", 멀티스케일: "Multiscale", 이상한비늘: "Marvel Scale", 수포: "Water Bubble", 파동의방호: "Aura Guard", 조가비갑옷: "Shell Armor", 하드록: "Solid Rock", 건조피부: "Dry Skin", 퍼코트: "Fur Coat", 전투무장: "Battle Armor", 숙성: "Ripen", 정화의소금: "Purifying Salt", 복슬복슬: "Fluffy", 내열: "Heatproof", 필터: "Filter", 펑크록: "Punk Rock", 풀모피: "Grass Pelt", 맹화: "Blaze", 선파워: "Solar Power", 단단한발톱: "Tough Claws", 급류: "Torrent", 메가런처: "Mega Launcher", 심록: "Overgrow", 페어리스킨: "Pixilate", 모래의힘: "Sand Force", 테크니션: "Technician", 벌레의알림: "Swarm", 촉촉보이스: "Liquid Voice", 변환자재: "Protean", 우격다짐: "Sheer Force", 천하장사: "Huge Power", 철주먹: "Iron Fist", 근성: "Guts", 애널라이즈: "Analytic", 순수한힘: "Pure Power", 예리함: "Sharpness", 이판사판: "Reckless", 옹골찬턱: "Strong Jaw", 프리즈스킨: "Refrigerate", 스카이스킨: "Aerilate", 드래곤스킨: "Dragonize", 불꽃의갈기: "Fire Mane", 강철정신: "Steelworker", 리베로: "Libero", 독폭주: "Toxic Boost", 슬로스타트: "Slow Start", 트랜지스터: "Transistor", 용의턱: "Dragon's Maw", 엽록소: "Chlorophyll", 쓱쓱: "Swift Swim", 모래헤치기: "Sand Rush", 곡예: "Unburden", 서핑테일: "Surge Surfer", 속보: "Quick Feet", 시간벌기: "Stall", 눈치우기: "Slush Rush" };
const TYPE_BERRY = { fire: "Occa Berry", water: "Passho Berry", electric: "Wacan Berry", grass: "Rindo Berry", ice: "Yache Berry", fighting: "Chople Berry", poison: "Kebia Berry", ground: "Shuca Berry", flying: "Coba Berry", psychic: "Payapa Berry", bug: "Tanga Berry", rock: "Charti Berry", ghost: "Kasib Berry", dragon: "Haban Berry", dark: "Colbur Berry", steel: "Babiri Berry", fairy: "Roseli Berry", normal: "Chilan Berry" };
const TYPE_ITEM = { normal: "Silk Scarf", grass: "Miracle Seed", fire: "Charcoal", water: "Mystic Water", electric: "Magnet", bug: "Silver Powder", flying: "Sharp Beak", rock: "Hard Stone", poison: "Poison Barb", ground: "Soft Sand", ice: "Never-Melt Ice", fighting: "Black Belt", psychic: "Twisted Spoon", ghost: "Spell Tag", dragon: "Dragon Fang", dark: "Black Glasses", steel: "Metal Coat", fairy: "Fairy Feather" };
const ITEM = { 돌격조끼: "Assault Vest", 전기구슬: "Light Ball", 생명의구슬: "Life Orb", 힘의머리띠: "Muscle Band", 박식안경: "Wise Glasses", 달인의띠: "Expert Belt", 메트로놈: "Metronome", 구애머리띠: "Choice Band", 구애안경: "Choice Specs", 구애스카프: "Choice Scarf", 검은철구: "Iron Ball" };
const TYPE_KO = { 노말: "normal", 불꽃: "fire", 물: "water", 전기: "electric", 풀: "grass", 얼음: "ice", 격투: "fighting", 독: "poison", 땅: "ground", 비행: "flying", 에스퍼: "psychic", 벌레: "bug", 바위: "rock", 고스트: "ghost", 드래곤: "dragon", 악: "dark", 강철: "steel", 페어리: "fairy" };
const typeKey = (t) => TYPE_KO[t] ?? String(t).toLowerCase();
const itemName = (id) => {
  if (ITEM[id]) return ITEM[id];
  const it = data.getItem(id);
  if (it.resistsSuperEffectiveType) return TYPE_BERRY[typeKey(it.resistsSuperEffectiveType)];
  if (it.moveTypeMultiplier) return TYPE_ITEM[typeKey(it.moveTypeMultiplier.type)];
  throw new Error("대응 없는 도구 " + id);
};
// [한글 기술, Showdown 기술, 효과가 굉장한 방어자(한글, Showdown)]
const MOVES = [
  ["화염방사", "Flamethrower", "눈설왕", "Abomasnow"], ["폭포오르기", "Waterfall", "폭타", "Camerupt"], ["10만볼트", "Thunderbolt", "갸라도스", "Gyarados"], ["에너지볼", "Energy Ball", "하마돈", "Hippowdon"],
  ["냉동펀치", "Ice Punch", "망나뇽", "Dragonite"], ["드레인펀치", "Drain Punch", "잠만보", "Snorlax"], ["오물폭탄", "Sludge Bomb", "엘풍", "Whimsicott"], ["지진", "Earthquake", "윈디", "Arcanine"],
  ["제비반환", "Aerial Ace", "괴력몬", "Machamp"], ["사이코키네시스", "Psychic", "괴력몬", "Machamp"], ["시저크로스", "X-Scissor", "후딘", "Alakazam"], ["파워젬", "Power Gem", "리자몽", "Charizard"],
  ["섀도볼", "Shadow Ball", "팬텀", "Gengar"], ["드래곤클로", "Dragon Claw", "망나뇽", "Dragonite"], ["깨물어부수기", "Crunch", "팬텀", "Gengar"], ["아이언헤드", "Iron Head", "픽시", "Clefable"],
  ["매지컬샤인", "Dazzling Gleam", "망나뇽", "Dragonite"], ["누르기", "Body Slam", "잠만보", "Snorlax"], ["하이퍼보이스", "Hyper Voice", "잠만보", "Snorlax"], ["이판사판태클", "Double-Edge", "잠만보", "Snorlax"],
  ["전광석화", "Quick Attack", "잠만보", "Snorlax"], ["물의파동", "Water Pulse", "윈디", "Arcanine"], ["사이코쇼크", "Psyshock", "괴력몬", "Machamp"], ["바디프레스", "Body Press", "잠만보", "Snorlax"],
];
const missing = [];
for (const [ko, en, d, den] of MOVES) if (!data.getMove(ko) || !Dex.moves.get(en).exists || !data.getPokemon(d) || !Dex.species.get(den).exists) missing.push(ko);
const moveList = MOVES.filter(([ko]) => !missing.includes(ko));

const POINTS = { hp: 7, atk: 20, def: 15, spa: 12, spd: 9, spe: 3 };
const NEUTRAL = data.NATURES.find((n) => !n.increased || n.increased === n.decreased).id;
const slot = (id, ability, item) => ({ pokemonId: id, moves: [null, null, null, null], ability, item, nature: NEUTRAL, points: POINTS });
const sdMon = (species, ability, item, move) => `${species}${item ? " @ " + item : ""}\nAbility: ${ability}\nLevel: 50\nEVs: 7 HP / 20 Atk / 15 Def / 12 SpA / 9 SpD / 3 Spe\nSerious Nature\n- ${move}`;

function sdBattle(c) {
  const bt = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  bt.setPlayer("p1", { name: "p1", team: Teams.import(sdMon(c.atkSd, c.aAb ? ABILITY[c.aAb] : "Gluttony", c.aItem ? itemName(c.aItem) : "", c.sdMove)) });
  bt.setPlayer("p2", { name: "p2", team: Teams.import(sdMon(c.defSd, c.dAb ? ABILITY[c.dAb] : "Gluttony", c.dItem ? itemName(c.dItem) : "", "Splash")) });
  if (bt.requestState === "teampreview") bt.makeChoices("default", "default");
  const u = bt.p1.active[0];
  const t = bt.p2.active[0];
  const s = c.state;
  if (s.uHp) u.sethp(Math.floor(u.maxhp * s.uHp));
  if (s.tHp) t.sethp(Math.floor(t.maxhp * s.tHp));
  if (s.uStatus) u.setStatus(s.uStatus[1], u, null, true);
  if (s.tStatus) t.setStatus(s.tStatus[1], t, null, true);
  if (s.weather) bt.field.setWeather(s.weather[1], u);
  if (s.field) bt.field.setTerrain(s.field[1], u);
  if (s.screen) bt.p2.addSideCondition(s.screen[1], t);
  if (s.uStage) Object.assign(u.boosts, s.uStage);
  if (s.tStage) Object.assign(t.boosts, s.tStage);
  return { bt, u, t };
}

/** Showdown 난수 16개(85~100%)의 데미지 */
function sdRolls(c, rolls) {
  const out = [];
  for (const r of rolls) {
    const { bt, t } = sdBattle(c);
    bt.randomizer = (d) => bt.trunc(bt.trunc(d * r) / 100);
    bt.randomChance = (n, d) => n >= d || (!!c.state.crit && n === 1 && d === 24);
    const hp0 = t.hp;
    const from = bt.log.length;
    bt.makeChoices("move 1", "move 1");
    // 직전 HP에서 뺀다 — 돌격조끼를 든 방어 쪽은 Splash를 못 써 발버둥 반동이 먼저 섞일 수 있다
    let prev = hp0;
    let after = null;
    for (const l of bt.log.slice(from)) {
      if (!l.startsWith("|-damage|p2a")) continue;
      const [hp, max] = l.split("|")[3].split(" ")[0].split("/");
      const fnt = l.split("|")[3].startsWith("0 fnt");
      if (!fnt && Number(max) !== t.maxhp) continue; // 공개용(%) 줄
      if (!l.includes("[from]")) { after = fnt ? 0 : Number(hp); break; }
      prev = fnt ? 0 : Number(hp);
    }
    if (after === null) return null;
    out.push({ d: prev - after, ko: after === 0 });
  }
  return out;
}

function ours(c, sdCtx) {
  const s = c.state;
  const move = data.getMove(c.koMove);
  const a = slot(c.atkKo, c.aAb ?? "먹보", c.aItem ?? null);
  const d = slot(c.defKo, c.dAb ?? "먹보", c.dItem ?? null);
  const uStatus = s.uStatus?.[0] ?? null;
  const attackerAbility = data.getAbility(a.ability);
  const res = ev.evaluateSlotMatchup(a, move, d, {
    weather: s.weather?.[0],
    field: s.field?.[0],
    screen: s.screen?.[0],
    critical: !!s.crit,
    attackerStages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...s.uStage },
    defenderStages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...s.tStage },
    attackerStatus: uStatus,
    defenderStatus: s.tStatus?.[0] ?? null,
    defenderHasStatusCondition: !!s.tStatus,
    attackerHpFraction: s.uHp,
    defenderHpFraction: s.tHp,
    defenderHpIsFull: !s.tHp,
    attackerMovesLast: sdCtx.movesLast,
    attackerTypeToMoveType: attackerAbility?.changesUserTypeToMoveType ? true : undefined,
    // 화상·근성류는 역산과 같은 방식으로 넘긴다
    extraAttackStatMultiplier: uStatus && move.category === "physical" ? attackerAbility?.physicalAttackMultiplierWhenStatused : undefined,
    finalOffenseMultiplier: uStatus === "burn" && move.category === "physical" && a.ability !== "근성" ? 0.5 : undefined,
    skipVerdict: true,
  });
  if (!res?.damageParts) return null;
  return { rolls: (r) => F.integerTotalDamage(res.damageParts, res.defenseStat, r / 100), eff: res.damageParts.typeEffectiveness };
}

const ALL = Array.from({ length: 16 }, (_, i) => 85 + i);
const results = [];
let stats = 0;
function run(kind, id, stateName, c, rolls) {
  let sd, mine, err;
  try {
    const probe = sdBattle(c);
    const movesLast = probe.u.getActionSpeed() < probe.t.getActionSpeed();
    mine = ours(c, { movesLast });
    sd = sdRolls(c, rolls);
  } catch (e) {
    err = e.message.slice(0, 120);
  }
  stats++;
  if (err) return results.push({ kind, id, state: stateName, move: c.koMove, verdict: "예외", err });
  if (!sd || !mine) {
    if (!!sd !== !!mine && !(mine && mine.eff === 0)) results.push({ kind, id, state: stateName, move: c.koMove, verdict: "한쪽만 데미지", sd: sd?.[0]?.d, mine: mine?.rolls(100) });
    return;
  }
  const diff = rolls.map((r, i) => [r, mine.rolls(r), sd[i]]).filter(([, m, x]) => (x.ko ? m < x.d : m !== x.d));
  results.push({ kind, id, state: stateName, move: c.koMove, verdict: diff.length ? "어긋남" : "일치", diff: diff.length ? { roll: diff[0][0], mine: diff[0][1], sd: diff[0][2].d, n: diff.length } : undefined });
}

const STATES = {
  기본: {},
  "쓰는 쪽 HP 30%": { uHp: 0.3 },
  "맞는 쪽 HP 60%": { tHp: 0.6 },
  "쓰는 쪽 화상": { uStatus: ["burn", "brn"] },
  "쓰는 쪽 독": { uStatus: ["poison", "psn"] },
  "맞는 쪽 독": { tStatus: ["poison", "psn"] },
  쾌청: { weather: ["쾌청", "sunnyday"] },
  비: { weather: ["비", "raindance"] },
  모래: { weather: ["모래바람", "sandstorm"] },
  눈: { weather: ["눈", "snowscape"] },
  일렉트릭필드: { field: ["일렉트릭필드", "electricterrain"] },
  그래스필드: { field: ["그래스필드", "grassyterrain"] },
  사이코필드: { field: ["사이코필드", "psychicterrain"] },
  미스트필드: { field: ["미스트필드", "mistyterrain"] },
  리플렉터: { screen: ["reflect", "reflect"] },
  빛의장막: { screen: ["lightScreen", "lightscreen"] },
  오로라베일: { screen: ["auroraVeil", "auroraveil"] },
  "랭크 +2": { uStage: { atk: 2, spa: 2, def: 2 } },
  "상대 랭크 +2": { tStage: { def: 2, spd: 2 } },
  "랭크 -2": { uStage: { atk: -2, spa: -2 }, tStage: { def: -2, spd: -2 } },
  급소: { crit: true },
  "급소 랭크": { crit: true, uStage: { atk: -2, spa: -2 }, tStage: { def: 2, spd: 2 } },
  "급소 벽": { crit: true, screen: ["reflect", "reflect"] },
  "후공": { uStage: { spe: -6 } },
};

const cases = (base) => moveList.map(([koMove, sdMove, defKo, defSd]) => ({ koMove, sdMove, atkKo: "잠만보", atkSd: "Snorlax", defKo, defSd, ...base }));
const kits = [
  ...A.ATTACK_ABILITY_CANDIDATES.map((x) => ["공격 특성", x.id, { aAb: x.id }]),
  ...D.DEFENSE_ABILITY_CANDIDATES.map((x) => ["방어 특성", x.id, { dAb: x.id }]),
  ...A.ATTACK_ITEM_CANDIDATES.map((x) => ["공격 도구", x.id, { aItem: x.id }]),
  ...D.DEFENSE_ITEM_CANDIDATES.map((x) => ["방어 도구", x.id, { dItem: x.id }]),
];
// 1) 보정 없음 × 모든 상황 × 난수 16개
for (const [name, state] of Object.entries(STATES)) for (const c of cases({ state })) run("상황", name, name, c, ALL);
console.error("상황 끝");
// 2) 특성·도구 × 기본 × 난수 16개
for (const [kind, id, kit] of kits) for (const c of cases({ state: {}, ...kit })) run(kind, id, "기본", c, ALL);
console.error("가정 기본 끝");
// 3) 특성·도구 × 발동 조건 상황 × 난수 3개
for (const name of ["쓰는 쪽 HP 30%", "맞는 쪽 HP 60%", "쓰는 쪽 화상", "쓰는 쪽 독", "맞는 쪽 독", "쾌청", "모래", "눈", "일렉트릭필드", "그래스필드", "후공", "급소"]) {
  for (const [kind, id, kit] of kits) for (const c of cases({ state: STATES[name], ...kit })) run(kind, id, name, c, [85, 93, 100]);
}
console.error("가정 상황 끝");

// 4) 스피드
const speed = [];
const SP = { 기본: {}, 마비: { uStatus: ["paralysis", "par"] }, "랭크 +1": { uStage: { spe: 1 } }, "랭크 -1": { uStage: { spe: -1 } }, "랭크 +6": { uStage: { spe: 6 } }, 순풍: { tailwind: true }, 쾌청: STATES.쾌청, 비: STATES.비, 모래: STATES.모래, 눈: STATES.눈, 일렉트릭필드: STATES.일렉트릭필드, "마비+순풍": { uStatus: ["paralysis", "par"], tailwind: true }, "도구 소비": { consumed: true }, "도구 없이": {} };
const speedKits = [["없음", null, null], ...S.SPEED_ABILITY_CANDIDATES.map((x) => ["특성 " + x.id, x.id, null]), ...S.SPEED_ITEM_CANDIDATES.map((x) => ["도구 " + x.id, null, x.id])];
for (const [kit, ab, item] of speedKits) for (const [name, state] of Object.entries(SP)) {
  try {
    const c = { koMove: "누르기", sdMove: "Body Slam", atkKo: "잠만보", atkSd: "Snorlax", defKo: "잠만보", defSd: "Snorlax", aAb: ab, aItem: item, state };
    const { bt, u } = sdBattle(c);
    if (state.tailwind) bt.p1.addSideCondition("tailwind", u);
    if (state.consumed) { u.item = ""; if (ab === "곡예") u.addVolatile("unburden"); }
    const sd = u.getStat("spe", false, false) && u.getActionSpeed();
    const r = ev.evaluateSpeedMatchup(slot("잠만보", ab ?? "먹보", state.consumed ? null : item), slot("잠만보", "먹보", null), {
      weather: state.weather?.[0],
      field: state.field?.[0],
      attackerStages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...state.uStage },
      attackerStatus: state.uStatus?.[0] ?? null,
      attackerTailwind: !!state.tailwind,
      attackerUnburden: !!state.consumed && ab === "곡예",
    });
    speed.push({ kit, state: name, sd, mine: r?.attackerSpeed });
  } catch (e) {
    speed.push({ kit, state: name, err: e.message.slice(0, 100) });
  }
}

writeFileSync(process.argv[3] ?? "s2.json", JSON.stringify({ missing, results, speed }));
console.log("대조", stats, "건 / 빠진 기술", missing.join(",") || "없음");
const count = (v) => results.filter((x) => x.verdict === v).length;
console.log("일치", count("일치"), "어긋남", count("어긋남"), "한쪽만", count("한쪽만 데미지"), "예외", count("예외"));
const g = {};
for (const x of results.filter((x) => x.verdict !== "일치")) (g[`${x.verdict} | ${x.kind} ${x.id} | ${x.state}`] ??= []).push(x);
const byId = {};
for (const x of results.filter((x) => x.verdict !== "일치")) (byId[`${x.kind} ${x.id}`] ??= []).push(x);
for (const [k, v] of Object.entries(byId)) {
  const states = [...new Set(v.map((x) => x.state))];
  const moves = [...new Set(v.map((x) => x.move))];
  console.log(`- ${k}: ${v.length}건 · 상황 ${states.length > 6 ? states.length + "종" : states.join(",")} · 기술 ${moves.length > 6 ? moves.length + "종(" + moves.slice(0, 4).join(",") + ")" : moves.join(",")} · 예 ${v[0].diff ? `${v[0].diff.mine}/${v[0].diff.sd}` : v[0].err ?? `${v[0].mine}/${v[0].sd}`}`);
}
const sp = speed.filter((x) => x.err || x.sd !== x.mine);
console.log("스피드", speed.length, "건 중 어긋남", sp.length);
for (const x of sp) console.log(`  ${x.kit} | ${x.state} | ${x.err ?? `평가기 ${x.mine} / SD ${x.sd}`}`);
// 5) 접지하지 않는 공격 쪽 × 필드, 메가폼 데이터(종족값·타입·몸무게)
{
  const show = (label, c) => {
    const x = sdBattle(c);
    const ml = x.u.getActionSpeed() < x.t.getActionSpeed();
    const sd = [85, 100].map((r) => sdRolls(c, [r])?.[0].d);
    const o = ours(c, { movesLast: ml });
    console.log(label, "SD", sd, "평가기", o ? [85, 100].map((r) => o.rolls(r)) : null);
  };
  for (const [f, sdf, mv, en] of [["일렉트릭필드", "electricterrain", "10만볼트", "Thunderbolt"], ["그래스필드", "grassyterrain", "에너지볼", "Energy Ball"], ["사이코필드", "psychicterrain", "사이코키네시스", "Psychic"]])
    for (const [ak, as] of [["잠만보", "Snorlax"], ["망나뇽", "Dragonite"]]) show("필드 " + f + " 공격=" + as, { koMove: mv, sdMove: en, atkKo: ak, atkSd: as, defKo: "잠만보", defSd: "Snorlax", state: { field: [f, sdf] } });
  const sdm = Dex.mod("champions").species.all().filter((s) => /-Mega/.test(s.name)).map((s) => ({ k: Object.values(s.baseStats).join(","), t: s.types.map((x) => x.toLowerCase()).sort().join(), w: s.weightkg }));
  const bad = [];
  let n = 0;
  for (const p of data.POKEMON) for (const m of p.megaEvolutions ?? []) {
    n++;
    const b = m.baseStats;
    const k = [b.hp, b.atk, b.def, b.spa, b.spd, b.spe].join(",");
    const ty = m.types.map(typeKey).sort().join();
    if (!sdm.some((s) => s.k === k && s.t === ty && Math.abs(s.w - m.weightKg) < 0.05)) bad.push(m.form);
  }
  console.log("메가", n, "불일치", bad.length, bad.join(","));
}
await server.close();
