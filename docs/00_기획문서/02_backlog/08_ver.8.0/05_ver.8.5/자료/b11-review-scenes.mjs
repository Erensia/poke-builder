// 8.5 B11 검수 추가 장면 — Showdown(bbd68c4f) vs 엔진. node b11-review-scenes.mjs <SD 빌드 절대경로> <저장소 절대경로>   (ONLY=이름 LOG=1)
// 설계 장면 20개에 없는 것만 담는다. plan = 턴별 [a 기술 번호, b 기술 번호]. 도구를 적지 않으면 a는 노말주얼을 지닌다.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const N = (o) => (k) => { if (!(k in o)) throw Error("표에 없음 " + k); return o[k]; };
const SP = N({ 캥카: "Kangaskhan", 메가캥카: "Kangaskhan-Mega", 잠만보: "Snorlax", 팬텀: "Gengar", 루차불: "Hawlucha", 마폭시: "Delphox", 클레피: "Klefki", 두드리짱: "Tinkaton", 대짱이: "Swampert", 프테라: "Aerodactyl", 짜랑고우거: "Kommo-o", 무장조: "Skarmory", 이어롭: "Lopunny", 킬가르도: "Aegislash", 님피아: "Sylveon", 따라큐: "Mimikyu", 엘풍: "Whimsicott", 한카리아스: "Garchomp", 야도란: "Slowbro", 개굴닌자: "Greninja" });
const AB = N({ 일찍기상: "Early Bird", 배짱: "Scrappy", 먹보: "Gluttony", 저주받은바디: "Cursed Body", 부자유친: "Parental Bond", 곡예: "Unburden", 매지션: "Magician", 나쁜손버릇: "Pickpocket", 습기: "Damp", 프레셔: "Pressure", 방음: "Soundproof", 방탄: "Bulletproof", 옹골참: "Sturdy", 서투름: "Klutz", 배틀스위치: "Stance Change", 변환자재: "Protean", 노가드: "No Guard", 탈: "Disguise", 짓궂은마음: "Prankster", 까칠한피부: "Rough Skin", 둔감: "Oblivious", 스킬링크: "Skill Link", 틈새포착: "Infiltrator", 스카이스킨: "Aerilate" });
const IT = N({ 노말주얼: "Normal Gem", 구애스카프: "Choice Scarf", 자뭉열매: "Sitrus Berry", 카리열매: "Chilan Berry", 기합의띠: "Focus Sash", 풍선: "Air Balloon", 울퉁불퉁멧: "Rocky Helmet", 먹다남은음식: "Leftovers" });
const MV = N({ 누르기: "Body Slam", 칼춤: "Swords Dance", 방어: "Protect", 대폭발: "Explosion", 탐내기: "Covet", 찍찍베기: "Population Bomb", 더블어택: "Double Hit", 스위프뺨치기: "Tail Slap", 페인트: "Feint", 코골기: "Snore", 비축하기: "Stockpile", 토해내기: "Spit Up", 분노의앞니: "Super Fang", 뿔드릴: "Horn Drill", 속이기: "Fake Out", 웨더볼: "Weather Ball", 대지의파동: "Terrain Pulse", 킹실드: "King's Shield", 니들가드: "Spiky Shield", 버티기: "Endure", 지휘: "Instruct", 구멍파기: "Dig", 공중날기: "Fly", 전광석화: "Quick Attack", 하이퍼보이스: "Hyper Voice", 잠꼬대: "Sleep Talk", 흉내쟁이: "Copycat", 탁쳐서떨구기: "Knock Off", 폴터가이스트: "Poltergeist", 애크러뱃: "Acrobatics", 기가임팩트: "Giga Impact", 이판사판태클: "Double-Edge", 인파이트: "Close Combat", 비장의무기: "Last Resort", 객기: "Facade", 조이기: "Wrap", 고속스핀: "Rapid Spin", 트라이어택: "Tri Attack", 죽기살기: "Endeavor", 도둑질: "Thief", 길동무: "Destiny Bond" });
const A = (mv = ["누르기", "칼춤"], x = {}) => ({ sp: "캥카", ab: "일찍기상", item: "노말주얼", mv, ...x });
const B = (mv = ["칼춤", "방어"], x = {}) => ({ sp: "잠만보", ab: "먹보", mv, ...x });
const GH = { sp: "팬텀", ab: "저주받은바디" }, one = [[0, 0]], pr = [[0, 1]];
export const S = [
  ["X1 대폭발 맞음", A(["대폭발"]), B(), {}, one],
  ["X2 대폭발 빗나감", A(["대폭발"]), B(), { miss: 1 }, one],
  ["X3 대폭발 → 고스트", A(["대폭발"]), B(undefined, GH), {}, one],
  ["X4 대폭발 → 방어", A(["대폭발"]), B(), {}, pr],
  ["X5 대폭발 → 습기", A(["대폭발"]), B(undefined, { sp: "대짱이", ab: "습기" }), {}, one],
  ["C1 탐내기 맞음(주얼을 쓴 턴엔 못 훔침)", A(["탐내기"]), B(undefined, { item: "먹다남은음식" }), {}, one],
  ["C2 매지션 + 누르기(주얼을 쓴 턴엔 못 훔침)", A(undefined, { sp: "마폭시", ab: "매지션" }), B(undefined, { item: "구애스카프" }), {}, one],
  ["C3 매지션 빗나감", A(undefined, { sp: "마폭시", ab: "매지션" }), B(undefined, { item: "구애스카프" }), { miss: 1 }, one],
  ["C4 매지션 다음 턴에는 훔친다", A(undefined, { sp: "마폭시", ab: "매지션" }), B(undefined, { item: "구애스카프" }), {}, [[0, 0], [0, 0]]],
  ["C5 매지션 + 대타", A(undefined, { sp: "마폭시", ab: "매지션" }), B(undefined, { item: "구애스카프" }), { sub: 40 }, one],
  ["C6 (대조) 매지션, 주얼 없음", A(undefined, { sp: "마폭시", ab: "매지션", item: null }), B(undefined, { item: "구애스카프" }), {}, one],
  ["C7 탐내기 → 다음 턴", A(["탐내기"]), B(undefined, { item: "먹다남은음식" }), {}, [[0, 0], [0, 0]]],
  ["M1 찍찍베기 첫 타 빗나감", A(["찍찍베기"]), B(), { miss: 1 }, one],
  ["M2 찍찍베기 명중(10타 모두 1.3배)", A(["찍찍베기"], { ab: "노가드" }), B(undefined, { sp: "무장조", ab: "옹골참" }), {}, one],
  ["M3 더블어택 + 방어", A(["더블어택"]), B(), {}, pr],
  ["M4 더블어택 빗나감", A(["더블어택"]), B(), { miss: 1 }, one],
  ["M5 더블어택 맞음(두 타 모두 1.3배)", A(["더블어택"]), B(), {}, one],
  ["M6 더블어택이 대타를 깨고 본체", A(["더블어택"]), B(), { sub: 10 }, one],
  ["M7 부자유친 누르기", A(undefined, { ab: "부자유친" }), B(), {}, one],
  ["F1 페인트 → 방어(뚫음)", A(["페인트"]), B(), {}, pr],
  ["F2 페인트 → 고스트", A(["페인트"]), B(undefined, GH), {}, one],
  ["Z1 코골기(잠듦)", A(["코골기"]), B(), { slp: 1 }, one],
  ["Z2 코골기(깨어 있음)", A(["코골기"]), B(), {}, one],
  ["Z3 잠꼬대 → 누르기 빗나감", A(["잠꼬대", "누르기"]), B(), { slp: 1, miss: 1 }, one],
  ["Z4 잠꼬대 → 누르기 맞음", A(["잠꼬대", "누르기"]), B(), { slp: 1 }, one],
  ["P1 비축 + 토해내기 맞음", A(["비축하기", "토해내기"]), B(), {}, [[0, 0], [1, 0]]],
  ["P2 비축 + 토해내기 → 방어", A(["비축하기", "토해내기"]), B(), {}, [[0, 0], [1, 1]]],
  ["P3 비축 + 토해내기 → 고스트", A(["비축하기", "토해내기"]), B(undefined, GH), {}, [[0, 0], [1, 0]]],
  ["H1 분노의앞니 → 고스트", A(["분노의앞니"]), B(undefined, GH), {}, one],
  ["H2 분노의앞니 → 방어", A(["분노의앞니"]), B(), {}, pr],
  ["H3 분노의앞니 빗나감", A(["분노의앞니"]), B(), { miss: 1 }, one],
  ["H4 분노의앞니 + 대타", A(["분노의앞니"]), B(), { sub: 60, hit: 1 }, one],
  ["O1 뿔드릴 빗나감", A(["뿔드릴"]), B(), { miss: 1 }, one],
  ["O2 뿔드릴 → 고스트", A(["뿔드릴"]), B(undefined, GH), {}, one],
  ["O3 뿔드릴 → 방어", A(["뿔드릴"]), B(), {}, pr],
  ["K2 속이기 → 방어", A(["속이기"]), B(), {}, pr],
  ["W1 비 + 웨더볼(물)", A(["웨더볼"]), B(), { wea: ["raindance", "비"] }, one],
  ["W2 일렉트릭필드 + 대지의파동(전기)", A(["대지의파동"]), B(), { fld: ["electricterrain", "일렉트릭필드"] }, one],
  ["W3 사이코필드 + 전광석화", A(["전광석화"]), B(), { fld: ["psychicterrain", "사이코필드"] }, one],
  ["W4 대지의파동(필드 없음)", A(["대지의파동"]), B(), {}, one],
  ["T1 빗나감 뒤 다음 턴 맞음(1.3배)", A(), B(), { miss: [0] }, [[0, 0], [0, 0]]],
  ["T2 방어 뒤 다음 턴 맞음(1.3배)", A(), B(["칼춤", "방어"]), {}, [[0, 1], [0, 0]]],
  ["T3 맞음 뒤 다음 턴(1배)", A(), B(), {}, [[0, 0], [0, 0]]],
  ["U1 곡예 맞음", A(undefined, { sp: "루차불", ab: "곡예" }), B(), {}, one],
  ["U2 곡예 빗나감(발동 안 함)", A(undefined, { sp: "루차불", ab: "곡예" }), B(), { miss: 1 }, one],
  ["U3 곡예 → 고스트", A(undefined, { sp: "루차불", ab: "곡예" }), B(undefined, GH), {}, one],
  ["V1 나쁜손버릇 맞음", A(), B(undefined, { sp: "두드리짱", ab: "나쁜손버릇" }), {}, one],
  ["V2 나쁜손버릇 빗나감", A(), B(undefined, { sp: "두드리짱", ab: "나쁜손버릇" }), { miss: 1 }, one],
  ["R1 빗나간 뒤 탁쳐서떨구기(1.5배 + 떨어짐)", A(), B(["탁쳐서떨구기"]), { miss: 1 }, one],
  ["R2 맞은 뒤 탁쳐서떨구기(1배)", A(), B(["탁쳐서떨구기"]), {}, one],
  ["R3 빗나간 뒤 폴터가이스트 성공", A(undefined, { sp: "님피아", ab: "둔감" }), B(["폴터가이스트"]), { miss: 1 }, one],
  ["R4 맞은 뒤 폴터가이스트 실패", A(undefined, { sp: "님피아", ab: "둔감" }), B(["폴터가이스트"]), {}, one],
  ["R5 빗나간 뒤 애크러뱃(1배)", A(["누르기", "애크러뱃"], { sp: "루차불", ab: "틈새포착" }), B(), { miss: [0] }, [[0, 0], [1, 0]]],
  ["R6 맞은 뒤 애크러뱃(2배)", A(["누르기", "애크러뱃"], { sp: "루차불", ab: "틈새포착" }), B(), {}, [[0, 0], [1, 0]]],
  ["R7 방어에 막힌 뒤 도둑질(못 훔침)", A(["누르기", "도둑질"]), B(undefined, { item: "먹다남은음식" }), {}, [[0, 1], [1, 0]]],
  ["R8 빗나간 주얼을 상대가 도둑질", A(), B(["도둑질"]), { miss: 1 }, one],
  ["D1 킹실드", A(), B(["킹실드"], { sp: "킬가르도", ab: "배틀스위치" }), {}, one],
  ["D1b 킹실드(배짱: 무효 아님)", A(undefined, { ab: "배짱" }), B(["킹실드"], { sp: "킬가르도", ab: "배틀스위치" }), {}, one],
  ["D2 니들가드", A(), B(["니들가드"]), {}, one],
  ["D3 버티기", A(), B(["버티기"]), { dHp: 5 }, one],
  ["D4 탈", A(undefined, { ab: "배짱" }), B(undefined, { sp: "따라큐", ab: "탈" }), {}, [[0, 0], [0, 0]]],
  ["I1 카리열매", A(), B(undefined, { item: "카리열매" }), {}, one],
  ["I2 기합의띠", A(), B(undefined, { item: "기합의띠", sp: "팬텀", ab: "저주받은바디" }), {}, one],
  ["I3 풍선", A(), B(undefined, { item: "풍선" }), {}, one],
  ["I4 서투름이면 안 쓴다", A(undefined, { sp: "이어롭", ab: "서투름" }), B(), {}, one],
  ["I5 까칠한피부로 사용자 기절", A(), B(undefined, { sp: "한카리아스", ab: "까칠한피부" }), { aHp: 5 }, one],
  ["Y1 구멍파기로 숨음", A(undefined, {}), B(["구멍파기"], { sp: "프테라", ab: "프레셔" }), { spdB: 1 }, one],
  ["Y2 노가드면 공중날기도 맞음", A(undefined, { ab: "노가드" }), B(["공중날기"], { sp: "프테라", ab: "프레셔" }), { spdB: 1 }, one],
  ["Q1 변환자재 빗나감", A(undefined, { sp: "개굴닌자", ab: "변환자재" }), B(), { miss: 1 }, one],
  ["Q2 스카이스킨 누르기", A(undefined, { ab: "스카이스킨" }), B(), {}, one],
  ["N1 지휘로 같은 턴에 다시 쓴 누르기", A(), B(["지휘"], { sp: "야도란", ab: "둔감" }), {}, one],
  ["N1b 빗나간 뒤 지휘로 다시(둘 다 빗나감)", A(), B(["지휘"], { sp: "야도란", ab: "둔감" }), { miss: 1 }, one],
  ["N2 (대조) 지휘, 주얼 없음", A(undefined, { item: null }), B(["지휘"], { sp: "야도란", ab: "둔감" }), {}, one],
  ["N3 방어에 막힌 흉내쟁이 누르기", A(["흉내쟁이"]), B(["누르기", "방어"], {}), {}, [[0, 0], [0, 1]]],
  ["G1 이판사판태클 → 방어", A(["이판사판태클"]), B(), {}, pr],
  ["G2 기가임팩트 빗나감", A(["기가임팩트"]), B(), { miss: 1 }, one],
  ["G3 인파이트(다른 타입)", A(["인파이트"]), B(), {}, one],
  ["G4 조이기 빗나감", A(["조이기"]), B(), { miss: 1 }, one],
  ["G5 하이퍼보이스 + 대타(통과)", A(["하이퍼보이스"]), B(), { sub: 40 }, one],
  ["G6 틈새포착 + 대타", A(undefined, { ab: "틈새포착" }), B(), { sub: 40 }, one],
  ["G7 대타 + 빗나감", A(), B(), { sub: 40, miss: 1 }, one],
  ["G8 죽기살기 + 대타 + HP 많음", A(["죽기살기"]), B(), { sub: 40, dHp: 50 }, one],
  ["G9 고속스핀 → 고스트", A(["고속스핀"]), B(undefined, GH), {}, one],
];
const bench = { sp: "잠만보", ab: "먹보", mv: ["칼춤"] };
const STAT = ["atk", "def", "spa", "spd", "spe"];
const missAt = (p, t) => (Array.isArray(p.miss) ? p.miss.includes(t) : !!p.miss);
function sd([, A, D, p, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => ({ name: SP(x.sp), species: SP(x.sp), ability: AB(x.ab), item: x.item ? IT(x.item) : "", moves: x.mv.map(MV), level: 50, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Serious" });
  b.setPlayer("p1", { team: [t(A), t(bench)] }); b.setPlayer("p2", { team: [t(D), t(bench)] });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  let turn = 0;
  b.randomizer = (d) => d;
  const a = b.p1.active[0], d = b.p2.active[0];
  b.randomChance = (n, q) => (n === 1 && [24, 8, 10].includes(q) ? false : q === 100 ? (b.activePokemon === a && missAt(p, turn) ? false : true) : false);
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? 99 : rnd(m, n));
  if (p.slp) { a.setStatus("slp"); a.statusState.time = 5; a.statusState.startTime = 5; }
  if (p.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = p.sub; }
  if (p.wea) b.field.setWeather(p.wea[0], a); if (p.fld) b.field.setTerrain(p.fld[0], a);
  if (p.aHp) a.sethp(p.aHp); if (p.dHp) d.sethp(p.dHp);
  if (p.spdB) d.boosts.spe = 6; else a.boosts.spe = 6;
  for (const [x, y] of plan) {
    if (b.ended || a.fainted || d.fainted) break;
    const m = b.log.length;
    const pick = (s, i) => { const q = s.activeRequest.active[0].moves; return q[i] && !q[i].disabled ? "move " + (i + 1) : "default"; };
    b.makeChoices(pick(b.p1, x), pick(b.p2, y)); turn++;
    if (process.env.LOG) console.log(b.log.slice(m).join("\n"));
  }
  const on = (x) => !x.fainted, bs = (x) => (on(x) ? STAT.slice(0, 4).map((s) => x.boosts[s]).join() : "-");
  return { aHp: a.hp, dHp: d.hp, sub: on(d) ? d.volatiles.substitute?.hp ?? null : null, aB: bs(a), dB: bs(d), aIt: a.item || null, dIt: d.item || null, unb: on(a) && !!a.volatiles.unburden };
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L_ = (f) => server.ssrLoadModule("/src/lib/" + f);
const data = await L_("data.ts"), state = await L_("battle/state.ts"), rt = await L_("battle/runTurn.ts");
const { createRequire: cr } = await import("node:module"); const { Dex } = cr(import.meta.url)(SDDIR + "/dist/sim");
const iid = (k) => (k ? Dex.items.get(IT(k)).id : null);
function en([, A, D, p, plan]) {
  const mk = (x) => { const id = x.sp.replace(/^메가/, ""); for (const [f, k] of [["getPokemon", id], ["getAbility", x.ab], ["getItem", x.item]]) if (k && !data[f](k)) throw Error("데이터 없음 " + k); const mv = x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })()); return { slot: { pokemonId: id, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: x.item ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: mv }; };
  const side = (x) => { const l = [mk(x), mk(bench)]; return { slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) }; };
  let st = state.createBattleState({ a: side(A), b: side(D) });
  if (p.slp) st.a.status = { condition: "sleep", turnsElapsed: 0, isRestSleep: false };
  if (p.sub) st.b.substituteHp = p.sub; if (p.aHp) st.a.currentHp = p.aHp; if (p.dHp) st.b.currentHp = p.dHp;
  if (p.wea) { st.weather = p.wea[1]; st.weatherTurnsRemaining = 5; } if (p.fld) { st.field = p.fld[1]; st.fieldTurnsRemaining = 5; }
  if (p.spdB) st.b.stages.spe = 6; else st.a.stages.spe = 6;
  let turn = 0;
  for (const [x, y] of plan) {
    if (!st.sideA.party[0].currentHp || !st.sideB.party[0].currentHp) break;
    st.a.accuracyStages.accuracy = missAt(p, turn) ? -6 : 6; st.b.accuracyStages.accuracy = 6;
    const ch = (l, i) => ({ kind: "move", move: data.getMove(l[i]) });
    const o = rt.runTurn(st, ch(A.mv, x), ch(D.mv, y), () => (p.hit ? 0.5 : 0.999)); st = o.nextState; turn++;
    if (process.env.LOG) console.log(JSON.stringify(o.result.actions.map((q) => ({ who: q.actor, mv: q.move?.id, hit: q.hit, dmg: q.damage, gem: q.ateGemItemName, stolen: q.stolenItemName, blocked: q.blockedReason }))));
  }
  const a = st.sideA.party[0], d = st.sideB.party[0], on = (f) => f.currentHp > 0, bs = (f) => (on(f) ? STAT.slice(0, 4).map((k) => f.stages[k]).join() : "-");
  const it = (f) => (f.currentItemId && !f.itemConsumed ? iid(f.currentItemId) : null);
  return { aHp: a.currentHp, dHp: d.currentHp, sub: on(d) ? d.substituteHp ?? null : null, aB: bs(a), dB: bs(d), aIt: it(a), dIt: it(d), unb: on(a) && !!a.unburdenActive };
}
let bad = 0, n = 0; const only = process.env.ONLY;
for (const sc of S) {
  if (only && sc[0].split(" ")[0] !== only) continue; n++;
  let s, e; try { s = sd(sc); e = en(sc); } catch (x) { console.log("! " + sc[0] + " " + x.message); bad++; continue; }
  const diff = Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(e[k])); if (diff.length) bad++;
  console.log(`${diff.length ? "×" : "○"} ${sc[0]} | SD ${JSON.stringify([s.aHp, s.dHp, s.sub, s.aIt, s.dIt])}` + (diff.length ? " | " + diff.map((k) => `${k}: SD ${s[k]} 엔진 ${e[k]}`).join(", ") : ""));
}
console.log("불일치", bad, "/", n); await server.close(); process.exit(0);
