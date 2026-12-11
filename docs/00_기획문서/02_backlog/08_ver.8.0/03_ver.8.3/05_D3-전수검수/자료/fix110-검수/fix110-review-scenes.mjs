// fix-110 검수 추가 장면(X1~X13). node cmp2.mjs <SD 빌드> <저장소> fix110-review-scenes.mjs — cmp2는 cmp.mjs에 "m1x"(메가진화 선언) 선택만 더한 것.
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), LUC = P("루카리오", "Lucario"), ARAI = P("알로라라이츄", "Raichu-Alola"), GBRO = P("가라르야도란", "Slowbro-Galar");
const DEL = P("마폭시", "Delphox"), DIT = P("메타몽", "Ditto"), SWA = P("꿀꺽몬", "Swalot");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize"), INNER = P("불굴의마음", "Inner Focus"), SURF = P("서핑테일", "Surge Surfer"), QD = P("퀵드로", "Quick Draw");
const MAGI = P("매지션", "Magician"), IMP = P("괴짜", "Imposter"), STICK = P("점착", "Sticky Hold");
const M = { 탁쳐: P("탁쳐서떨구기", "Knock Off"), 트릭: P("트릭", "Trick"), 도둑: P("도둑질", "Thief"), 탐내: P("탐내기", "Covet"), 부식: P("부식가스", "Corrosive Gas"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 사이코: P("사이코키네시스", "Psychic") };
const IT = { 루카: P("루카리오나이트", "Lucarionite"), 라이X: P("라이츄나이트X", "Raichunite X"), 야도: P("야도란나이트", "Slowbronite"), 마폭: P("마폭시나이트", "Delphoxite"), 스카프: P("구애스카프", "Choice Scarf") };
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const filler = mon(LAX, FAT, [M.칼춤]);
const T1 = [["m1", "m1"]];
export default [
  { id: "X1 트릭: 에브이@루카리오나이트 → 루카리오@스카프(받는 쪽이 제 종)", a: [mon(EEV, SYNC, [M.트릭], IT.루카), filler], b: [mon(LUC, INNER, [M.명상], IT.스카프), filler], turns: T1 },
  { id: "X2 트릭: 루카리오@스카프 → 잠만보@루카리오나이트(받는 쪽이 제 종)", a: [mon(LUC, INNER, [M.트릭], IT.스카프), filler], b: [mon(LAX, FAT, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X3 도둑질: 루카리오 → 잠만보@루카리오나이트(훔치는 쪽이 제 종)", a: [mon(LUC, INNER, [M.도둑]), filler], b: [mon(LAX, FAT, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X4 탐내기: 에브이 → 잠만보@루카리오나이트", a: [mon(EEV, SYNC, [M.탐내]), filler], b: [mon(LAX, FAT, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X5 부식가스 → 잠만보@루카리오나이트", a: [mon(EEV, SYNC, [M.부식]), filler], b: [mon(LAX, FAT, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X6 부식가스 → 루카리오@루카리오나이트", a: [mon(EEV, SYNC, [M.부식]), filler], b: [mon(LUC, INNER, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X7 탁쳐서떨구기 → 알로라라이츄@라이츄나이트X(리전폼)", a: [mon(EEV, SYNC, [M.탁쳐]), filler], b: [mon(ARAI, SURF, [M.명상], IT.라이X), filler], turns: T1 },
  { id: "X8 탁쳐서떨구기 → 가라르야도란@야도란나이트(리전폼)", a: [mon(EEV, SYNC, [M.탁쳐]), filler], b: [mon(GBRO, QD, [M.명상], IT.야도), filler], turns: T1 },
  { id: "X9 메가루카리오(이번 턴 메가진화) ← 탁쳐서떨구기", a: [mon(EEV, SYNC, [M.탁쳐]), filler], b: [mon(LUC, INNER, [M.명상], IT.루카), filler], turns: [["m1", "m1x"], ["m1", "m1"]] },
  { id: "X10a 매지션 마폭시 → 잠만보@루카리오나이트", a: [mon(DEL, MAGI, [M.사이코]), filler], b: [mon(LAX, FAT, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X10b 매지션 마폭시 → 잠만보@마폭시나이트(훔치는 쪽이 제 종)", a: [mon(DEL, MAGI, [M.사이코]), filler], b: [mon(LAX, FAT, [M.명상], IT.마폭), filler], turns: T1 },
  { id: "X11 점착 꿀꺽몬@루카리오나이트 ← 탁쳐서떨구기", a: [mon(EEV, SYNC, [M.탁쳐]), filler], b: [mon(SWA, STICK, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X12 괴짜 메타몽@루카리오나이트(루카리오로 변신) ← 탁쳐서떨구기", a: [mon(LUC, INNER, [M.탁쳐]), filler], b: [mon(DIT, IMP, [M.명상], IT.루카), filler], turns: T1 },
  { id: "X13 트릭: 에브이@스카프 → 알로라라이츄@라이츄나이트X", a: [mon(EEV, SYNC, [M.트릭], IT.스카프), filler], b: [mon(ARAI, SURF, [M.명상], IT.라이X), filler], turns: T1 },
];
