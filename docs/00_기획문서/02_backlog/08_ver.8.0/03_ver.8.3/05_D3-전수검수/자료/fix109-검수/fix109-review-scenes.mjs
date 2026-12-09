const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize");
const M = { 잠꼬대: P("잠꼬대", "Sleep Talk"), 속이기: P("속이기", "Fake Out"), 비장: P("비장의무기", "Last Resort"), 기습: P("기습", "Sucker Punch"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"),
  잠자기: P("잠자기", "Rest"), 코골기: P("코골기", "Snore"), 누르기: P("누르기", "Body Slam"), 트림: P("트림", "Belch"), 만나: P("만나자마자", "First Impression"), 롤러: P("아이언롤러", "Steel Roller"),
  거대: P("거대해머", "Gigaton Hammer"), 힘껏: P("힘껏펀치", "Focus Punch"), 소란: P("소란피기", "Uproar"), 부리: P("부리캐논", "Beak Blast"), 토해: P("토해내기", "Spit Up"), 비축: P("비축하기", "Stockpile") };
const mon = (s, a, moves, extra = {}) => ({ s, a, moves, ...extra });
const sleepSD = (b) => { const a = b.p1.active[0]; a.setStatus("slp"); a.statusState.time = 4; a.statusState.startTime = 4; };
const sleepEN = (st) => { st.a.status = { condition: "sleep", turnsElapsed: 0 }; };
const asleep = { sd: sleepSD, en: sleepEN };
const filler = mon(LAX, FAT, [M.칼춤]);
const T1 = [["m1", "m1"]], T2 = [["m1", "m1"], ["m1", "m1"]];
export default [
  { id: "X1 [잠꼬대, 잠자기] HP 50%", a: [mon(LAX, FAT, [M.잠꼬대, M.잠자기], { hp: 0.5 }), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X2 [잠꼬대, 코골기]", a: [mon(LAX, FAT, [M.잠꼬대, M.코골기]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X3 [잠꼬대, 기습] 빠른 쪽, 상대 공격기", a: [mon(EEV, SYNC, [M.잠꼬대, M.기습]), filler], b: [mon(LAX, FAT, [M.누르기]), filler], turns: T1, ...asleep },
  { id: "X4 [잠꼬대, 비장의무기, 힘껏펀치](힘껏펀치 미사용)", a: [mon(LAX, FAT, [M.잠꼬대, M.비장, M.힘껏]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X5 [잠꼬대, 속이기] 2턴 연속", a: [mon(LAX, FAT, [M.잠꼬대, M.속이기]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T2, ...asleep },
  { id: "X6a [잠꼬대, 힘껏펀치]", a: [mon(LAX, FAT, [M.잠꼬대, M.힘껏]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X6b [잠꼬대, 소란피기]", a: [mon(LAX, FAT, [M.잠꼬대, M.소란]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X6c [잠꼬대, 부리캐논]", a: [mon(LAX, FAT, [M.잠꼬대, M.부리]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X7 [잠꼬대, 트림]", a: [mon(LAX, FAT, [M.잠꼬대, M.트림]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X8 [잠꼬대, 만나자마자] 첫 턴", a: [mon(LAX, FAT, [M.잠꼬대, M.만나]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X9 [잠꼬대, 아이언롤러] 필드 없음", a: [mon(LAX, FAT, [M.잠꼬대, M.롤러]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "X10 [잠꼬대, 거대해머] 2턴 연속", a: [mon(LAX, FAT, [M.잠꼬대, M.거대]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T2, ...asleep },
  { id: "X11 [잠꼬대, 토해내기, 비축하기] 2턴", a: [mon(LAX, FAT, [M.잠꼬대, M.토해, M.비축]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T2, ...asleep },
];
