const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), GUL = P("꿀꺽몬", "Gulpin");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize"), OOZE = P("해감액", "Liquid Ooze");
const M = { 충전: P("충전", "Charge"), 볼트: P("10만볼트", "Thunderbolt"), 칼춤: P("칼춤", "Swords Dance"), 명상: P("명상", "Calm Mind"), 재활용: P("재활용", "Recycle"), 몸통: P("전광석화", "Quick Attack"), 기가: P("기가드레인", "Giga Drain"), 분노: P("분노가루", "Rage Powder"), 전자부유: P("전자부유", "Magnet Rise"), 뿌리: P("뿌리박기", "Ingrain") };
const IT = { 풍선: P("풍선", "Air Balloon"), 큰뿌리: P("큰뿌리", "Big Root") };
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S1 충전 → 10만볼트 (위력 2배)", a: [mon(EEV, SYNC, [M.충전, M.볼트]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "S1b 충전 없이 10만볼트(기준)", a: [mon(EEV, SYNC, [M.충전, M.볼트]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m2", "m1"]] },
  { id: "S4 풍선 터진 뒤 재활용", a: [mon(EEV, SYNC, [M.몸통]), filler], b: [mon(LAX, FAT, [M.재활용], IT.풍선), filler], turns: [["m1", "m1"], ["m1", "m1"]] },
  { id: "S10 기가드레인 + 큰뿌리 vs 해감액", a: [mon(EEV, SYNC, [M.기가], IT.큰뿌리), filler], b: [mon(GUL, OOZE, [M.명상]), filler], turns: [["m1", "m1"]], sd: (b) => { b.p1.active[0].sethp(60); }, en: (st) => { st.sideA.party[0].currentHp = 60; } },
  { id: "S13 분노가루(싱글)", a: [mon(EEV, SYNC, [M.분노]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"]] },
  { id: "S7 전자부유 + 뿌리박기 상태", a: [mon(EEV, SYNC, [M.뿌리, M.전자부유]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"], ["m2", "m1"]] },
];
