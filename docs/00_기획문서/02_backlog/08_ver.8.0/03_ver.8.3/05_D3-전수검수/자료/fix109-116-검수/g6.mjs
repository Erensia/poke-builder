const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize");
const M = { 더블: P("더블어택", "Double Hit"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance") };
const IT = { 자뭉: P("자뭉열매", "Sitrus Berry") };
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S29 더블어택(2타) vs HP 약 12% + 자뭉열매", a: [mon(EEV, SYNC, [M.더블]), filler], b: [{ ...mon(LAX, FAT, [M.명상], IT.자뭉), hp: 0.51 }, filler], turns: [["m1", "m1"]], sd: (b) => { b.p1.active[0].boosts.atk = 6; }, en: (st) => { st.a.stages.atk = 6; } },
  { id: "S29b 같은 장면, 열매 없음(기준)", a: [mon(EEV, SYNC, [M.더블]), filler], b: [{ ...mon(LAX, FAT, [M.명상]), hp: 0.51 }, filler], turns: [["m1", "m1"]], sd: (b) => { b.p1.active[0].boosts.atk = 6; }, en: (st) => { st.a.stages.atk = 6; } },
];
