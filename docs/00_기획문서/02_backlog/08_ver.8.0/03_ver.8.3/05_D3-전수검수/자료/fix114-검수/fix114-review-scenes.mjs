// fix-114 검수 장면. 실행: node cmp.mjs <SD 빌드> <저장소> fix114-review-scenes.mjs
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), GOL = P("갑주무사", "Golisopod"), MIM = P("따라큐", "Mimikyu"), DED = P("데덴네", "Dedenne"), KAN = P("캥카", "Kangaskhan");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize"), EE = P("위기회피", "Emergency Exit"), DIS = P("탈", "Disguise"), CP = P("볼주머니", "Cheek Pouch"), PB = P("부자유친", "Parental Bond"), SL = P("스킬링크", "Skill Link");
const M = { 꼬리: P("스위프뺨치기", "Tail Slap"), 날개: P("더블윙", "Dual Wingbeat"), 더블: P("더블어택", "Double Hit"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 악셀: P("트리플악셀", "Triple Axel"), 누르기: P("누르기", "Body Slam") };
const IT = { 자뭉: P("자뭉열매", "Sitrus Berry"), 오랭: P("오랭열매", "Oran Berry"), 멧: P("울퉁불퉁멧", "Rocky Helmet") };
const mon = (s, a, moves, item, extra = {}) => ({ s, a, moves, item, ...extra });
const filler = mon(LAX, FAT, [M.칼춤]);
const atk = (n) => ({ sd: (b) => { b.p1.active[0].boosts.atk = n; }, en: (st) => { st.a.stages.atk = n; } });
const T1 = [["m1", "m1"]];
export default [
  { id: "R1 설계 장면: 더블어택 +6 vs 잠만보 51% 자뭉", a: [mon(EEV, SYNC, [M.더블]), filler], b: [mon(LAX, FAT, [M.명상], IT.자뭉, { hp: 0.51 }), filler], turns: T1, ...atk(6) },
  { id: "R2 같은 장면, 오랭열매", a: [mon(EEV, SYNC, [M.더블]), filler], b: [mon(LAX, FAT, [M.명상], IT.오랭, { hp: 0.51 }), filler], turns: T1, ...atk(6) },
  { id: "R3 공격측 자뭉(HP 60%) 스킬링크 스위프뺨치기(5타) → 울퉁불퉁멧 잠만보", a: [mon(EEV, SL, [M.꼬리], IT.자뭉, { hp: 0.6 }), filler], b: [mon(LAX, FAT, [M.명상], IT.멧), filler], turns: T1 },
  { id: "R4 위기회피 갑주무사(HP 60%) 자뭉 ← 더블어택 +2", a: [mon(EEV, SYNC, [M.더블]), filler], b: [mon(GOL, EE, [M.칼춤], IT.자뭉, { hp: 0.6 }), filler], turns: T1, ...atk(2) },
  { id: "R4b 위기회피 갑주무사(HP 60%) 자뭉 ← 단타 누르기 +2(대조)", a: [mon(EEV, SYNC, [M.누르기]), filler], b: [mon(GOL, EE, [M.칼춤], IT.자뭉, { hp: 0.6 }), filler], turns: T1, ...atk(2) },
  { id: "R4c 위기회피 갑주무사(HP 60%) 열매 없음 ← 더블어택 +2(대조)", a: [mon(EEV, SYNC, [M.더블]), filler], b: [mon(GOL, EE, [M.칼춤], undefined, { hp: 0.6 }), filler], turns: T1, ...atk(2) },
  { id: "R5 트리플악셀(3타) +6 vs 잠만보 60% 자뭉", a: [mon(EEV, SYNC, [M.악셀]), filler], b: [mon(LAX, FAT, [M.명상], IT.자뭉, { hp: 0.6 }), filler], turns: T1, ...atk(6) },
  { id: "R6 탈 따라큐(HP 55%) 자뭉 ← 더블윙", a: [mon(EEV, SYNC, [M.날개]), filler], b: [mon(MIM, DIS, [M.칼춤], IT.자뭉, { hp: 0.55 }), filler], turns: T1 },
  { id: "R7 볼주머니 데덴네(HP 55%) 자뭉 ← 더블어택 +1", a: [mon(EEV, SYNC, [M.더블]), filler], b: [mon(DED, CP, [M.칼춤], IT.자뭉, { hp: 0.55 }), filler], turns: T1, ...atk(1) },
  { id: "R8 부자유친 캥카 누르기 +1 vs 잠만보 55% 자뭉", a: [mon(KAN, PB, [M.누르기]), filler], b: [mon(LAX, FAT, [M.명상], IT.자뭉, { hp: 0.55 }), filler], turns: T1, ...atk(1) },
  { id: "R9 기준: 더블어택 +6 vs 잠만보 51% 열매 없음", a: [mon(EEV, SYNC, [M.더블]), filler], b: [mon(LAX, FAT, [M.명상], undefined, { hp: 0.51 }), filler], turns: T1, ...atk(6) },
];
