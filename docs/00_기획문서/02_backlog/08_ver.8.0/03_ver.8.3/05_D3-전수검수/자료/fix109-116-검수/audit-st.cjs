const fs = require("fs");
const { Dex } = require("C:/Users/kyongmin.kim/.claude/jobs/af7b404d/tmp/sd/dist/sim");
const d = Dex.forFormat(Dex.formats.get("gen9championsbssregmc"));
const map = JSON.parse(fs.readFileSync("docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/자료/D3-검수자료/E10-기술대응표.json", "utf8"));
const rows = Array.isArray(map) ? map : (map.rows ?? Object.values(map));
const eng = JSON.parse(fs.readFileSync("src/data/moves.json", "utf8"));
const byKo = Object.fromEntries(eng.map((m) => [m.name, m]));
let n = 0; const diff = [];
for (const r of rows) {
  const ko = r.ko ?? r.name; const id = r.id; if (!ko || !id) continue;
  const sd = d.moves.get(id); const m = byKo[ko]; if (!m || !sd.exists) continue; n++;
  const sdOut = !!(sd.flags.nosleeptalk || sd.flags.charge);
  const enOut = !!(m.excludedFromSleepTalk || m.chargeTurn || m.usageCondition);
  const enData = !!(m.excludedFromSleepTalk || m.chargeTurn);
  if (sdOut !== enData) diff.push(`${ko}(${sd.name}) SD제외=${sdOut} 엔진데이터제외=${enData} usageCondition=${m.usageCondition ?? "-"}`);
}
console.log("대조", n, "종");
console.log(diff.join("\n"));
