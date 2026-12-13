// fix-113 검수 장면 — node cmp.mjs <SD 빌드> <저장소> fix113-review-scenes.mjs
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), SWA = P("꿀꺽몬", "Swalot"), VEN = P("이상해꽃", "Venusaur"), BIB = P("다부니", "Bibarel");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize"), SIMPLE = P("단순", "Simple"), CONTRARY = P("심술꾸러기", "Contrary"), OOZE = P("해감액", "Liquid Ooze"), CHL = P("엽록소", "Chlorophyll");
const M = { 비축: P("비축하기", "Stockpile"), 토해: P("토해내기", "Spit Up"), 꿀꺽: P("꿀꺽", "Swallow"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 흑안개: P("흑안개", "Haze"), 심플빔: P("심플빔", "Simple Beam") };
const mon = (s, a, moves, extra = {}) => ({ s, a, moves, ...extra });
const filler = mon(LAX, FAT, [M.칼춤]);
const boost = (d, s) => ({ sd: (b) => { b.p1.active[0].boosts.def = d; b.p1.active[0].boosts.spd = s; }, en: (st) => { st.a.stages.def = d; st.a.stages.spd = s; } });
const seed = (healBlock) => ({
  sd: (b) => { b.p2.active[0].addVolatile("leechseed", b.p1.active[0]); if (healBlock) b.p1.active[0].addVolatile("healblock"); },
  en: (st) => { st.b.volatile = { active: { ...st.b.volatile.active, leechSeed: { turnsRemaining: 999 } } }; if (healBlock) st.a.volatile = { active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 9 } } }; },
});
export default [
  // S19
  { id: "S19-1 설계 장면 def+6/spd+5 비축×2 → 토해내기", a: [mon(EEV, SYNC, [M.비축, M.토해]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m1", "m1"], ["m2", "m1"]], ...boost(6, 5) },
  { id: "S19-2 같은 장면 꿀꺽", a: [mon(EEV, SYNC, [M.비축, M.꿀꺽]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m1", "m1"], ["m2", "m1"]], ...boost(6, 5) },
  { id: "S19-3 단순 def+5 비축×1 → 토해내기", a: [mon(EEV, SIMPLE, [M.비축, M.토해]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m2", "m1"]], ...boost(5, 0) },
  { id: "S19-4 심술꾸러기 비축×2 → 토해내기", a: [mon(EEV, CONTRARY, [M.비축, M.토해]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m1", "m1"], ["m2", "m1"]] },
  { id: "S19-5 비축×2 → 상대 심플빔 → 토해내기", a: [mon(EEV, SYNC, [M.비축, M.토해, M.칼춤]), filler], b: [mon(BIB, P("천진", "Unaware"), [M.심플빔, M.명상]), filler], turns: [["m1", "m2"], ["m1", "m2"], ["m3", "m1"], ["m2", "m2"]] },
  { id: "S19-6 비축×2 → 상대 흑안개 → 토해내기", a: [mon(EEV, SYNC, [M.비축, M.토해, M.칼춤]), filler], b: [mon(LAX, FAT, [M.흑안개, M.명상]), filler], turns: [["m1", "m2"], ["m1", "m2"], ["m3", "m1"], ["m2", "m2"]] },
  { id: "S19-7 def+6/spd+6 비축×1 → 토해내기", a: [mon(EEV, SYNC, [M.비축, M.토해]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m2", "m1"]], ...boost(6, 6) },
  // S11 — 씨 뿌린 쪽(a)이 회복봉인, 씨 맞은 쪽(b)이 해감액
  { id: "S11-1 회복봉인 씨뿌린쪽이 빠름(이상해꽃 vs 꿀꺽몬)", a: [mon(VEN, CHL, [M.칼춤]), filler], b: [mon(SWA, OOZE, [M.칼춤]), filler], turns: [["m1", "m1"]], ...seed(true) },
  { id: "S11-2 회복봉인 씨뿌린쪽이 느림(잠만보 vs 꿀꺽몬)", a: [mon(LAX, FAT, [M.칼춤]), filler], b: [mon(SWA, OOZE, [M.칼춤]), filler], turns: [["m1", "m1"]], ...seed(true) },
  { id: "S11-3 회복봉인 없음(대조)", a: [mon(LAX, FAT, [M.칼춤]), filler], b: [mon(SWA, OOZE, [M.칼춤]), filler], turns: [["m1", "m1"]], ...seed(false) },
];
