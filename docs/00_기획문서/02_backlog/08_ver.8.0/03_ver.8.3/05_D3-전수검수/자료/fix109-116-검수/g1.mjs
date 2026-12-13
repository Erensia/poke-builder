const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize");
const M = { 잠꼬대: P("잠꼬대", "Sleep Talk"), 속이기: P("속이기", "Fake Out"), 비장: P("비장의무기", "Last Resort"), 토해: P("토해내기", "Spit Up"), 비축: P("비축하기", "Stockpile"), 거대: P("거대해머", "Gigaton Hammer"), 흉내: P("흉내쟁이", "Copycat"), 칼춤: P("칼춤", "Swords Dance"), 전광: P("전광쌍격", "Double Shock"), 기습: P("기습", "Sucker Punch"), 명상: P("명상", "Calm Mind") };
const mon = (s, a, moves, extra = {}) => ({ s, a, moves, ...extra });
const sleepSD = (b) => { const a = b.p1.active[0]; a.setStatus("slp"); a.statusState.time = 3; a.statusState.startTime = 3; };
const sleepEN = (st) => { st.a.status = { condition: "sleep", turnsElapsed: 0 }; };
const asleep = { sd: sleepSD, en: sleepEN };
const filler = mon(LAX, FAT, [M.칼춤]);
const T1 = [["m1", "m1"]];
export default [
  { id: "G1a 잠든 채 [잠꼬대, 속이기] — 속이기가 후보인가", a: [mon(LAX, FAT, [M.잠꼬대, M.속이기]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "G1b 잠든 채 [잠꼬대, 비장의무기]", a: [mon(LAX, FAT, [M.잠꼬대, M.비장]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "G1c 잠든 채 [잠꼬대, 토해내기](비축 없음)", a: [mon(LAX, FAT, [M.잠꼬대, M.토해]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "G1d 잠든 채 [잠꼬대, 비축하기]", a: [mon(LAX, FAT, [M.잠꼬대, M.비축]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "G1e 잠든 채 [잠꼬대, 전광쌍격](전기 타입 아님)", a: [mon(LAX, FAT, [M.잠꼬대, M.전광]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "G1f 잠든 채 [잠꼬대, 기습](상대 변화기)", a: [mon(LAX, FAT, [M.잠꼬대, M.기습]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1, ...asleep },
  { id: "S6a 깨어 있는 잠꼬대(실패) 다음 흉내쟁이", a: [mon(EEV, SYNC, [M.잠꼬대]), filler], b: [mon(LAX, FAT, [M.흉내]), filler], turns: T1 },
  { id: "S6b 잠든 채 잠꼬대→칼춤 다음 흉내쟁이", a: [mon(EEV, SYNC, [M.잠꼬대, M.칼춤]), filler], b: [mon(LAX, FAT, [M.흉내]), filler], turns: T1, ...asleep },
];
