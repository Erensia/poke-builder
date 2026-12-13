// 반감 열매 18종: 열매 타입 T의 대표 기술(E9a TYPES와 같은 기술)과, 그 기술에 효과가 굉장(×2, ×4 아님)한 수비 포켓몬을 한영 CSV로 자동 선택한다.
const fs = require("fs");
const PS = process.argv[2];
const { Dex } = require(PS + "/dist/sim");
const root = "C:/Users/kyongmin.kim/Documents/side-project";
const csv = fs.readFileSync("C:/Users/kyongmin.kim/Downloads/pokemon_champions_ko_en.csv", "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1).map((l) => l.split(","));
const poke = JSON.parse(fs.readFileSync(root + "/src/data/pokemon.json", "utf8")); const parr = Array.isArray(poke) ? poke : Object.values(poke.pokemon || poke);
const byKo = Object.fromEntries(parr.map((p) => [p.name, p]));
const TY = { 노말: "Normal", 불꽃: "Fire", 물: "Water", 전기: "Electric", 풀: "Grass", 얼음: "Ice", 격투: "Fighting", 독: "Poison", 땅: "Ground", 비행: "Flying", 에스퍼: "Psychic", 벌레: "Bug", 바위: "Rock", 고스트: "Ghost", 드래곤: "Dragon", 악: "Dark", 강철: "Steel", 페어리: "Fairy" };
const MOVE = { 불꽃: ["화염방사", "Flamethrower"], 물: ["파도타기", "Surf"], 전기: ["10만볼트", "Thunderbolt"], 풀: ["씨폭탄", "Seed Bomb"], 얼음: ["아이스스피너", "Ice Spinner"], 격투: ["깨트리기", "Brick Break"], 독: ["베놈쇼크", "Venoshock"], 땅: ["지진", "Earthquake"], 비행: ["회전부리", "Drill Peck"], 에스퍼: ["사이코커터", "Psycho Cut"], 벌레: ["시저크로스", "X-Scissor"], 바위: ["파워젬", "Power Gem"], 고스트: ["섀도클로", "Shadow Claw"], 드래곤: ["용의파동", "Dragon Pulse"], 악: ["깜짝베기", "Night Slash"], 강철: ["불릿펀치", "Bullet Punch"], 페어리: ["매지컬샤인", "Dazzling Gleam"], 노말: ["하이퍼보이스", "Hyper Voice"] };
const map = JSON.parse(fs.readFileSync(process.env.E9MAP, "utf8")).filter((r) => r.resist);
const out = [];
for (const r of map) {
  const t = r.resist; const typeEn = TY[t];
  const cand = [];
  for (const [ko, en] of csv) {
    if (!ko || /\(/.test(ko) || !byKo[ko]) continue;
    const sd = Dex.species.get(en); if (!sd.exists) continue;
    const enTypes = byKo[ko].types.map((x) => TY[x]).sort().join(",");
    if (enTypes !== [...sd.types].sort().join(",")) continue;           // 타입이 양쪽 데이터에서 같은 종만
    if (!Dex.getImmunity(typeEn, sd.types)) continue;
    const eff = sd.types.reduce((s, ty) => s + Dex.getEffectiveness(typeEn, ty), 0);
    if (t === "노말" ? eff === 0 : eff === 1) cand.push([ko, en, sd.baseStats.hp]);
  }
  cand.sort((a, b) => b[2] - a[2]);                                      // HP 높은 종 우선(한 방에 쓰러지지 않게)
  out.push({ item: r.ko, sdItem: r.sdName, type: t, move: MOVE[t], def: cand[0] || null, n: cand.length });
}
fs.writeFileSync(process.env.OUT, JSON.stringify(out));
for (const o of out) console.log(o.item.padEnd(8), o.type.padEnd(4), (o.move || []).join("/").padEnd(26), o.def ? o.def.slice(0, 2).join("/") : "없음", "후보", o.n);
