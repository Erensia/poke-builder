const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), VEN = P("이상해꽃", "Venusaur");
const FAT = P("두꺼운지방", "Thick Fat"), SYNC = P("싱크로", "Synchronize"), OVER = P("엽록소", "Chlorophyll");
const M = { 수면가루: P("수면가루", "Sleep Powder"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 독가루: P("독가루", "Poison Powder") };
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S14 75% 수면가루가 풀 타입에게 (명중 실패 장면)", miss: true, a: [mon(EEV, SYNC, [M.수면가루]), filler], b: [mon(VEN, OVER, [M.명상]), filler], turns: [["m1", "m1"]] },
  { id: "S14b 75% 수면가루가 비풀 타입에게 (명중 실패 장면, 기준)", miss: true, a: [mon(EEV, SYNC, [M.수면가루]), filler], b: [mon(LAX, FAT, [M.명상]), filler], turns: [["m1", "m1"]] },
  { id: "S14c 75% 수면가루 vs 방어", miss: true, a: [mon(EEV, SYNC, [M.수면가루]), filler], b: [mon(LAX, FAT, [P("방어","Protect")]), filler], turns: [["m1", "m1"]] },
];
const PROT = P("방어", "Protect"), SING = P("노래하기", "Sing"), HUSH = P("시끄러운소리", "Hyper Voice");
export const extra = [];
