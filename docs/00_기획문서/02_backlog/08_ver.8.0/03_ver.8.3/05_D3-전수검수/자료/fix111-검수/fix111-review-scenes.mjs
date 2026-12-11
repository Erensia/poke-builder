// fix-111 검수 추가 장면. node fix111-review-cmp3.mjs <SD 빌드> <저장소> fix111-review-scenes.mjs
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize");
const M = { 내던: P("내던지기", "Fling"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 전광: P("전광석화", "Quick Attack") };
const IT = { 숟가락: P("휘어진스푼", "Twisted Spoon"), 안경: P("검은안경", "Black Glasses"), 구슬: P("생명의구슬", "Life Orb"), 머리띠: P("힘의머리띠", "Muscle Band"), 달인: P("달인의띠", "Expert Belt"), 메트로놈: P("메트로놈", "Metronome"), 방울: P("조개껍질방울", "Shell Bell"), 초점: P("초점렌즈", "Scope Lens"), 광각: P("광각렌즈", "Wide Lens"), 포커스: P("포커스렌즈", "Zoom Lens"), 독바늘: P("독바늘", "Poison Barb"), 하양: P("하양허브", "White Herb") };
const mon = (s, a, moves, item, hp) => ({ s, a, moves, item, hp });
const filler = mon(LAX, FAT, [M.칼춤]);
const T1 = [["m1", "m1"]];
const fling = (item, extra = {}) => ({ a: [mon(EEV, SYNC, [M.내던], item, extra.hp), filler], b: [mon(extra.foe ?? LAX, extra.foe ? SYNC : FAT, [extra.foeMove ?? M.명상]), filler], turns: T1 });
// 급소: SD 1/8만 급소, 엔진 rnd 0.1(1/24=0.042 < 0.1 < 1/8=0.125)
const critSD = (b) => { b.randomChance = (n, m) => (m === 8 ? true : m === 24 ? false : n >= m); };
// 명중: 회피 +1(75), SD는 80 이상만 명중, 엔진 rnd 0.8
const evaSD = (b) => { b.p2.active[0].boosts.evasion = 1; b.randomChance = (n, m) => (m === 100 ? n >= 80 : m === 24 || m === 8 ? false : n >= m); };
const evaEN = (st) => { st.b.accuracyStages.evasion = 1; };
export default [
  { id: "Y1 힘의머리띠(위력 10, 물리 ×1.1)", ...fling(IT.머리띠) },
  { id: "Y2 달인의띠 → 에브이(악 2배)", ...fling(IT.달인, { foe: EEV }) },
  { id: "Y2b 휘어진스푼 → 에브이(대조, 위력 30)", ...fling(IT.숟가락, { foe: EEV }) },
  { id: "Y3 메트로놈(첫 사용, 배율 없음)", ...fling(IT.메트로놈) },
  { id: "Y4 조개껍질방울(HP 50%) — 회복 없음", ...fling(IT.방울, { hp: 0.5 }) },
  { id: "Y5 독바늘(위력 70, 독 타입 배율은 악 기술이라 없음, 독 부여)", ...fling(IT.독바늘) },
  { id: "Y6 하양허브(위력 10, 배율 없음)", ...fling(IT.하양) },
  { id: "Y7a 초점렌즈 — 급소 랭크 +1", ...fling(IT.초점), sd: critSD, rnd: () => 0.1 },
  { id: "Y7b 휘어진스푼 — 급소 대조(랭크 0)", ...fling(IT.숟가락), sd: critSD, rnd: () => 0.1 },
  { id: "Y8a 광각렌즈 — 회피+1 상대 명중 75→82", ...fling(IT.광각), miss: true, sd: evaSD, en: evaEN, rnd: () => 0.8 },
  { id: "Y8b 휘어진스푼 — 명중 대조 75", ...fling(IT.숟가락), miss: true, sd: evaSD, en: evaEN, rnd: () => 0.8 },
  { id: "Y8c 포커스렌즈(늦게 행동) — 75→90", ...fling(IT.포커스, { foeMove: M.전광 }), miss: true, sd: evaSD, en: evaEN, rnd: () => 0.8 },
  { id: "Y9 생명의구슬 던진 다음 턴(도구 없음 → 실패)", ...fling(IT.구슬), turns: [["m1", "m1"], ["m1", "m1"]] },
];
