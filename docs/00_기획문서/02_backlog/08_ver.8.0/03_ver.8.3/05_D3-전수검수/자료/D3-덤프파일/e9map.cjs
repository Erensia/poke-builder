// E9 1단계: 엔진 held-item 85종 ↔ Showdown 도구 대응(한국어→id) + 던지기 위력·분류 교차 검증
const fs = require("fs");
const PS = process.argv[2];
const { Dex } = require(PS + "/dist/sim");
const root = "C:/Users/kyongmin.kim/Documents/side-project";
const items = JSON.parse(fs.readFileSync(root + "/src/data/items.json", "utf8"));
const arr = (Array.isArray(items) ? items : Object.values(items.items || items)).filter((o) => o.category !== "mega-stone");
const MAP = {
  하양허브: "whiteherb", 구애스카프: "choicescarf", 전기구슬: "lightball", 기합의띠: "focussash", 기합의머리띠: "focusband", 먹다남은음식: "leftovers", 큰뿌리: "bigroot",
  조개껍질방울: "shellbell", 멘탈허브: "mentalherb", 반짝가루: "brightpowder", 광각렌즈: "widelens", 포커스렌즈: "zoomlens", 선제공격손톱: "quickclaw", 왕의징표석: "kingsrock",
  검은철구: "ironball", 초점렌즈: "scopelens", 아름다운허물: "shedshell", 생명의구슬: "lifeorb", 힘의머리띠: "muscleband", 박식안경: "wiseglasses", 달인의띠: "expertbelt",
  메트로놈: "metronome", 실크스카프: "silkscarf", 기적의씨: "miracleseed", 목탄: "charcoal", 신비의물방울: "mysticwater", 자석: "magnet", 은빛가루: "silverpowder",
  예리한부리: "sharpbeak", 딱딱한돌: "hardstone", 독바늘: "poisonbarb", 부드러운모래: "softsand", 녹지않는얼음: "nevermeltice", 검은띠: "blackbelt", 휘어진스푼: "twistedspoon",
  저주의부적: "spelltag", 용의이빨: "dragonfang", 검은안경: "blackglasses", 금속코트: "metalcoat", 요정의깃털: "fairyfeather", 빛의점토: "lightclay", 뜨거운바위: "heatrock",
  차가운바위: "icyrock", 보송보송바위: "smoothrock", 축축한바위: "damprock", 리샘열매: "lumberry", 버치열매: "cheriberry", 유루열매: "chestoberry", 복슝열매: "pechaberry",
  복분열매: "rawstberry", 배리열매: "aspearberry", 시몬열매: "persimberry", 자뭉열매: "sitrusberry", 과사열매: "leppaberry", 오랭열매: "oranberry", 울퉁불퉁멧: "rockyhelmet",
  노말주얼: "normalgem", 풍선: "airballoon", 조임밴드: "bindingband", 대파: "leek", 그라운드코트: "terrainextender", 일렉트릭시드: "electricseed", 그래스시드: "grassyseed",
  사이코시드: "psychicseed", 미스트시드: "mistyseed", 레드카드: "redcard", 탈출버튼: "ejectbutton",
};
// 반감 열매 12~18종: 엔진 flag의 타입 → Showdown 열매 id(타입으로 짝짓는다)
const RESIST = { 불꽃: "occaberry", 물: "passhoberry", 전기: "wacanberry", 풀: "rindoberry", 얼음: "yacheberry", 격투: "chopleberry", 독: "kebiaberry", 땅: "shucaberry", 비행: "cobaberry", 에스퍼: "payapaberry", 벌레: "tangaberry", 바위: "chartiberry", 고스트: "kasibberry", 드래곤: "habanberry", 악: "colburberry", 강철: "babiriberry", 페어리: "roseliberry", 노말: "chilanberry" };
const rows = []; const bad = [];
for (const o of arr) {
  let id = MAP[o.name];
  if (!id && o.resistsSuperEffectiveType) id = RESIST[o.resistsSuperEffectiveType];
  if (!id) { bad.push(o.name + ": 대응 없음"); continue; }
  const sd = Dex.items.get(id);
  if (!sd.exists) { bad.push(o.name + ": Showdown에 " + id + " 없음"); continue; }
  const sdFling = sd.fling ? sd.fling.basePower : null;
  rows.push({ ko: o.name, id, sdName: sd.name, enFling: o.flingPower ?? null, sdFling, resist: o.resistsSuperEffectiveType || "", berry: !!sd.isBerry, nonstd: sd.isNonstandard || "" });
}
console.log("대응 성공", rows.length, "/", arr.length, "실패", bad.length, bad.join("; "));
const fl = rows.filter((r) => r.enFling !== r.sdFling);
console.log("던지기 위력 불일치", fl.length);
for (const r of fl) console.log("  ", r.ko, r.sdName, "엔진", r.enFling, "SD", r.sdFling);
const ids = rows.map((r) => r.id); const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
console.log("중복 id:", dup.join(",") || "없음");
fs.writeFileSync(process.env.OUT || "e9map.json", JSON.stringify(rows));
// 반감 열매 타입 대응 점검: SD 열매의 타입(onSourceModifyDamage의 type)이 엔진 flag 값과 맞는지는 이름·naturalGift 타입으로 확인
for (const r of rows.filter((x) => x.resist)) { const sd = Dex.items.get(r.id); const t = sd.naturalGift && sd.naturalGift.type; if (t && t !== r.resist.replace("불꽃", "Fire")) { /* 영문 타입 표 아래 */ } }
const EN = { 불꽃: "Fire", 물: "Water", 전기: "Electric", 풀: "Grass", 얼음: "Ice", 격투: "Fighting", 독: "Poison", 땅: "Ground", 비행: "Flying", 에스퍼: "Psychic", 벌레: "Bug", 바위: "Rock", 고스트: "Ghost", 드래곤: "Dragon", 악: "Dark", 강철: "Steel", 페어리: "Fairy", 노말: "Normal" };
const tb = rows.filter((x) => x.resist).filter((r) => { const sd = Dex.items.get(r.id); return !sd.naturalGift || sd.naturalGift.type !== EN[r.resist]; });
console.log("반감 열매 타입 불일치(naturalGift 타입 기준):", tb.length, tb.map((r) => r.ko + ":" + r.resist + "/" + r.id).join(", "));
