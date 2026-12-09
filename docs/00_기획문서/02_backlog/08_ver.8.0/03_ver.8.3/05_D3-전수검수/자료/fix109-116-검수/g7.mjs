const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), STU = P("가라르메더", "Stunfisk-Galar");
const FAT = P("두꺼운지방", "Thick Fat"), MIM = P("의태", "Mimicry");
const M = { 필드: P("일렉트릭필드", "Electric Terrain"), 파도: P("파도타기", "Surf"), 칼춤: P("칼춤", "Swords Dance") };
const mon = (s, a, moves) => ({ s, a, moves });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S35 의태 가라르메더가 일렉트릭필드를 깐 같은 턴에 물 기술을 맞음", a: [mon(STU, MIM, [M.필드]), filler], b: [mon(LAX, FAT, [M.파도]), filler], turns: [["m1", "m1"]] },
];
