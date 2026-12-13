const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), AUR = P("아마루르가", "Aurorus"), MIME = P("마임맨", "Mr. Mime"), GAR = P("가디안", "Gardevoir");
const FAT = P("두꺼운지방", "Thick Fat"), REF = P("프리즈스킨", "Refrigerate"), TECH = P("테크니션", "Technician"), SYNC = P("싱크로", "Synchronize"), PIX = P("페어리스킨", "Pixilate");
const M = { 하보: P("하이퍼보이스", "Hyper Voice"), 칼춤: P("칼춤", "Swords Dance"), 악셀: P("트리플악셀", "Triple Axel") };
const mon = (s, a, moves) => ({ s, a, moves });
const filler = mon(LAX, FAT, [M.칼춤]);
export default [
  { id: "S18-1 프리즈스킨 하이퍼보이스 → 두꺼운지방", a: [mon(AUR, REF, [M.하보]), filler], b: [mon(LAX, FAT, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "S18-2 프리즈스킨 하이퍼보이스 → 싱크로(대조)", a: [mon(AUR, REF, [M.하보]), filler], b: [mon(LAX, SYNC, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "S18-3 페어리스킨 하이퍼보이스 ×1.2 유지", a: [mon(GAR, PIX, [M.하보]), filler], b: [mon(LAX, SYNC, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "S27-1 테크니션 트리플악셀(가상)", a: [mon(MIME, TECH, [M.악셀]), filler], b: [mon(LAX, SYNC, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "S27-2 싱크로 트리플악셀(대조)", a: [mon(MIME, SYNC, [M.악셀]), filler], b: [mon(LAX, SYNC, [M.칼춤]), filler], turns: [["m1", "m1"]] },
];
