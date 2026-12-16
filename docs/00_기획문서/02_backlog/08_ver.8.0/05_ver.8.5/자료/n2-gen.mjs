// 8.5 N2 데이터 생성 — 신규 메가 4종·메가스톤 4·지우개굴닌자 메가. 사용: node n2-gen.mjs <저장소>
// 손으로 압축해 둔 줄이 있어 재직렬화하지 않고 텍스트를 끼워 넣는다.
import fs from "node:fs";
const [R] = process.argv.slice(2);
const out = JSON.parse(fs.readFileSync(R + "/docs/00_기획문서/02_backlog/08_ver.8.0/05_ver.8.5/자료/out.json", "utf8"));
const T = { Fire: "불꽃", Water: "물", Psychic: "에스퍼", Dragon: "드래곤", Steel: "강철" };
const list = (a) => `[${a.map((v) => JSON.stringify(v)).join(", ")}]`;
const block = (m, nl) => [
  `    "megaEvolutions": [`, `      {`,
  `        "form": "${m.form}",`, `        "megaStone": "${m.megaStone}",`, `        "types": ${list(m.types)},`,
  `        "baseStats": { ${Object.entries(m.baseStats).map(([k, v]) => `"${k}": ${v}`).join(", ")} },`,
  `        "ability": "${m.ability}",`, `        "weightKg": ${m.weightKg}`,
  `      }`, `    ],`, "",
].join(nl);

const read = (file) => { const p = `${R}/src/data/${file}`; const txt = fs.readFileSync(p, "utf8"); return { p, txt, nl: txt.includes("\r\n") ? "\r\n" : "\n" }; };
const newMegas = ["라티아스", "라티오스", "히드런", "싸리용"].map((id) => {
  const m = out.newSpecies.find((s) => s.ko === id).megas[0]; // 싸리용 3모습의 메가 값은 같다
  return [id, { form: `${id}-메가`, megaStone: m.stoneKo, types: m.types.map((t) => T[t]), baseStats: m.baseStats, ability: m.ability, weightKg: m.weightKg }];
});

const poke = read("pokemon.json");
const greninja = JSON.parse(poke.txt).find((p) => p.id === "개굴닌자").megaEvolutions[0];
let txt = poke.txt;
for (const [id, m] of [...newMegas, ["지우개굴닌자", greninja]]) {
  const start = txt.indexOf(`"id": "${id}",`);
  if (start < 0 || JSON.parse(poke.txt).find((p) => p.id === id).megaEvolutions) throw Error(`${id}: 없거나 이미 메가가 있음`);
  // megaEvolutions 자리: 겉모습(cosmeticForms)·genderCategory 앞
  const at = Math.min(...['    "cosmeticForms"', '    "genderCategory"'].map((k) => { const i = txt.indexOf(k, start); return i < 0 || i > txt.indexOf('"learnset"', start) ? Infinity : i; }));
  txt = txt.slice(0, at) + block(m, poke.nl) + txt.slice(at);
}
fs.writeFileSync(poke.p, txt);

const items = read("items.json");
const rows = newMegas.map(([, m]) => ["  {", `    "id": "${m.megaStone}",`, `    "name": "${m.megaStone}",`, `    "description": "",`, `    "category": "mega-stone"`, "  }"].join(items.nl));
const end = items.txt.lastIndexOf("]");
fs.writeFileSync(items.p, items.txt.slice(0, end).trimEnd() + "," + items.nl + rows.join("," + items.nl) + items.nl + "]" + items.txt.slice(end + 1));
