// fix-119 설계 장면 — node cmp117.mjs <SD 빌드> <저장소> s119.mjs [id]
const P = (ko, en) => [ko, en];
const DIT = P("메타몽", "Ditto"), ZOR = P("조로아크", "Zoroark"), GYA = P("갸라도스", "Gyarados"), LAX = P("잠만보", "Snorlax");
const IMP = P("괴짜", "Imposter"), LIM = P("유연", "Limber"), ILL = P("일루전", "Illusion"), INT = P("위협", "Intimidate"), FAT = P("두꺼운지방", "Thick Fat");
const M = { 칼춤: P("칼춤", "Swords Dance"), 변신: P("변신", "Transform"), 대타: P("대타출동", "Substitute"), 누르기: P("누르기", "Body Slam"), 악파: P("악의파동", "Dark Pulse") };
const mon = (s, a, moves, item) => ({ s, a, moves, ...(item ? { item } : {}) });
const zor = () => mon(ZOR, ILL, [M.칼춤, M.대타]), gya = () => mon(GYA, INT, [M.칼춤]), lax = (mv = [M.칼춤]) => mon(LAX, FAT, mv);
export default [
  { id: "X1 시작 괴짜 vs 일루전 조로아크", a: [mon(DIT, IMP, [M.변신]), lax()], b: [zor(), gya()], turns: [["m1", "m1"]] },
  { id: "X2 교체 등장 괴짜 vs 일루전 조로아크", a: [lax(), mon(DIT, IMP, [M.변신])], b: [zor(), gya()], turns: [["s2", "m1"]] },
  { id: "X3 변신 기술(유연) vs 일루전 조로아크", a: [mon(DIT, LIM, [M.변신]), lax()], b: [zor(), gya()], turns: [["m1", "m1"]] },
  { id: "X4 일루전이 풀린 뒤 변신 기술", a: [mon(DIT, LIM, [M.누르기, M.변신]), lax()], b: [zor(), gya()], turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "X5 시작 괴짜(스카프) vs 괴짜 메타몽", a: [mon(DIT, IMP, [M.변신], P("구애스카프", "Choice Scarf")), lax()], b: [mon(DIT, IMP, [M.변신]), lax()], turns: [["m1", "m1"]] },
  { id: "X6 변신 기술 vs 이미 변신한 메타몽", a: [mon(DIT, LIM, [M.변신]), lax()], b: [mon(DIT, IMP, [M.변신]), gya()], turns: [["m1", "m1"]] },
  { id: "X7 교체 등장 괴짜 vs 대타 중인 상대", a: [lax(), mon(DIT, IMP, [M.변신])], b: [mon(GYA, INT, [M.대타, M.칼춤]), lax()], turns: [["m1", "m1"], ["s2", "m2"]] },
];
