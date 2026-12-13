const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize");
const M = { 비축: P("비축하기", "Stockpile"), 토해: P("토해내기", "Spit Up"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 꿀꺽: P("꿀꺽", "Swallow") };
const mon = (s, a, moves) => ({ s, a, moves });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S19 def+6/spd+5에서 비축 ×2 → 토해내기", a: [mon(EEV, SYNC, [M.비축, M.토해]), filler], b: [mon(LAX, FAT, [M.명상]), filler],
    turns: [["m1", "m1"], ["m1", "m1"], ["m2", "m1"]],
    sd: (b) => { b.p1.active[0].boosts.def = 6; b.p1.active[0].boosts.spd = 5; },
    en: (st) => { st.a.stages.def = 6; st.a.stages.spd = 5; } },
];
