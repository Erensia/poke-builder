// 한글 기술명 → Showdown id (PokeAPI move_names: 3=ko, 9=en)
const fs = require("fs"), p = require("path");
const rows = fs.readFileSync(p.join(__dirname, "move_names.csv"), "utf8").split("\n").slice(1).map((l) => l.split(","));
const ko = {}, en = {};
for (const [id, lang, ...n] of rows) { const name = n.join(",").replace(/"/g, ""); if (lang === "3") ko[id] = name; if (lang === "9") en[id] = name; }
const map = {};
for (const id in ko) if (en[id]) map[ko[id].replace(/\s/g, "")] = en[id].toLowerCase().replace(/[^a-z0-9]/g, "");
module.exports = map;
