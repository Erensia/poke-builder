const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), LUC = P("루카리오", "Lucario"), GAR = P("한카리아스", "Garchomp");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize"), INNER = P("불굴의마음", "Inner Focus"), SAND = P("까칠한피부", "Rough Skin");
const M = { 탁쳐: P("탁쳐서떨구기", "Knock Off"), 트릭: P("트릭", "Trick"), 도둑: P("도둑질", "Thief"), 탐내: P("탐내기", "Covet"), 내던: P("내던지기", "Fling"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance") };
const IT = { 루카나이트: P("루카리오나이트", "Lucarionite"), 한카나이트: P("한카리아스나이트", "Garchompite"), 구슬: P("생명의구슬", "Life Orb"), 안경: P("검은안경", "Black Glasses"), 스카프: P("구애스카프", "Choice Scarf"), 숟가락: P("휘어진스푼", "Twisted Spoon") };
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const filler = mon(LAX, FAT, [M.칼춤]);
const T1 = [["m1", "m1"]];
export default [
  { id: "S17a 탁쳐서떨구기 → 남의 종 메가스톤(잠만보@루카리오나이트)", a: [mon(EEV, SYNC, [M.탁쳐]), filler], b: [mon(LAX, FAT, [M.명상], IT.루카나이트), filler], turns: T1 },
  { id: "S17a2 탁쳐서떨구기 → 제 종 메가스톤(루카리오@루카리오나이트)", a: [mon(EEV, SYNC, [M.탁쳐]), filler], b: [mon(LUC, INNER, [M.명상], IT.루카나이트), filler], turns: T1 },
  { id: "S17b 도둑질 → 남의 종 메가스톤", a: [mon(EEV, SYNC, [M.도둑]), filler], b: [mon(LAX, FAT, [M.명상], IT.루카나이트), filler], turns: T1 },
  { id: "S17c 트릭: 내가 남의 종 메가스톤(에브이@루카리오나이트) ↔ 상대 스카프", a: [mon(EEV, SYNC, [M.트릭], IT.루카나이트), filler], b: [mon(LAX, FAT, [M.명상], IT.스카프), filler], turns: T1 },
  { id: "S17d 트릭: 내 스카프 ↔ 상대 남의 종 메가스톤", a: [mon(EEV, SYNC, [M.트릭], IT.스카프), filler], b: [mon(LAX, FAT, [M.명상], IT.루카나이트), filler], turns: T1 },
  { id: "S37a 내던지기(휘어진스푼, 위력 30) — 기준", a: [mon(EEV, SYNC, [M.내던], IT.숟가락), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1 },
  { id: "S37b 내던지기 + 생명의구슬이 아닌 검은안경 자신을 던짐(악 타입 기술)", a: [mon(EEV, SYNC, [M.내던], IT.안경), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1 },
  { id: "S37c 생명의구슬을 던짐(위력 30)", a: [mon(EEV, SYNC, [M.내던], IT.구슬), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: T1 },
];
