// E10 1단계: 엔진 기술 511종 ↔ Showdown 기술 대응표(한국어 → id). PokeAPI 한국어 이름(공백 제거)으로 자동 매핑 + 지문 교차 검증.
// 사용: node e10map.cjs <Showdown 변환 빌드 폴더> <PokeAPI csv 폴더>  (환경변수 OUT = 결과 json)
const fs = require("fs");
const [PS, CSV] = process.argv.slice(2);
const { Dex } = require(PS + "/dist/sim");
const d = Dex.forFormat(Dex.formats.get("gen9championsbssregmc"));
const root = "C:/Users/kyongmin.kim/Documents/side-project";
const mj = JSON.parse(fs.readFileSync(root + "/src/data/moves.json", "utf8")); const eng = Array.isArray(mj) ? mj : Object.values(mj.moves || mj);
const id2ident = {};
for (const l of fs.readFileSync(CSV + "/moves.csv", "utf8").split("\n").slice(1)) { const c = l.split(","); if (c[1]) id2ident[c[0]] = c[1].replace(/-/g, ""); }
const koToId = {};
for (const l of fs.readFileSync(CSV + "/move_names.csv", "utf8").split("\n").slice(1)) { const c = l.split(","); if (c[1] === "3" && id2ident[c[0]]) koToId[c[2].replace(/\s/g, "")] = id2ident[c[0]]; }
const MANUAL = { 깨트리기: "brickbreak", 탐내기: "covet" };
const TYPE = { 노말: "Normal", 불꽃: "Fire", 물: "Water", 전기: "Electric", 풀: "Grass", 얼음: "Ice", 격투: "Fighting", 독: "Poison", 땅: "Ground", 비행: "Flying", 에스퍼: "Psychic", 벌레: "Bug", 바위: "Rock", 고스트: "Ghost", 드래곤: "Dragon", 악: "Dark", 강철: "Steel", 페어리: "Fairy" };
const rows = []; const unmapped = []; const fpBad = [];
for (const m of eng) {
  const id = MANUAL[m.name] || koToId[m.name.replace(/\s/g, "")];
  if (!id) { unmapped.push(m.name + ": PokeAPI 이름 없음"); continue; }
  const sd = d.moves.get(id);
  if (!sd.exists) { unmapped.push(m.name + ": SD에 " + id + " 없음"); continue; }
  const bad = [];
  if (TYPE[m.type] !== sd.type) bad.push("타입 " + m.type + "/" + sd.type);
  const cat = { physical: "Physical", special: "Special", status: "Status" }[m.category];
  if (cat !== sd.category) bad.push("분류 " + m.category + "/" + sd.category);
  if ((m.power ?? 0) !== sd.basePower) bad.push("위력 " + (m.power ?? 0) + "/" + sd.basePower);
  if ((m.priority ?? 0) !== sd.priority) bad.push("우선도 " + (m.priority ?? 0) + "/" + sd.priority);
  const acc = sd.accuracy === true ? null : sd.accuracy; if ((m.accuracy ?? null) !== acc) bad.push("명중 " + m.accuracy + "/" + sd.accuracy);
  rows.push({ ko: m.name, id, en: sd.name, power: m.power, cat: m.category, fp: bad });
  if (bad.length) fpBad.push(m.name + "[" + id + "] " + bad.join(" "));
}
const ids = rows.map((r) => r.id); const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
console.log("엔진", eng.length, "매핑 성공", rows.length, "미매핑", unmapped.length, unmapped.join("; "));
console.log("중복 id:", dup.join(",") || "없음");
console.log("지문 불일치", fpBad.length);
for (const x of fpBad) console.log("  ", x);
fs.writeFileSync(process.env.OUT, JSON.stringify(rows));
