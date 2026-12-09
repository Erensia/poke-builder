const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), DIT = P("메타몽", "Ditto"), GYA = P("갸라도스", "Gyarados");
const FAT = P("두꺼운지방", "Thick Fat"), IMP = P("괴짜", "Imposter"), INT = P("위협", "Intimidate");
const M = { 칼춤: P("칼춤", "Swords Dance"), 명상: P("명상", "Calm Mind") };
const mon = (s, a, moves) => ({ s, a, moves });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S34 메타몽(괴짜)이 위협 갸라도스에게 변신 — 복사한 위협이 즉시 발동하나", a: [mon(DIT, IMP, [M.명상]), filler], b: [mon(GYA, INT, [M.칼춤]), filler], turns: [["m1", "m1"]] },
];
