// E9 1단계: 도구 데이터 플래그가 src 코드(타입 정의 제외)에서 읽히는지 점검 — 프로젝트 루트에서 실행
const fs = require("fs"), path = require("path");
const A = JSON.parse(fs.readFileSync("src/data/items.json", "utf8"));
const arr = (Array.isArray(A) ? A : Object.values(A.items || A)).filter((o) => o.category !== "mega-stone");
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk("src").filter((f) => /\.(ts|tsx)$/.test(f) && !/types[\\/]item\.ts$/.test(f));
const text = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
const meta = new Set(["id", "name", "description", "category", "flingPower"]);
const flags = new Set();
for (const o of arr) for (const k of Object.keys(o)) if (!meta.has(k)) flags.add(k);
const dead = [...flags].filter((f) => !new RegExp("\\b" + f + "\\b").test(text));
console.log("파일", files.length, "플래그 종류", flags.size, "코드가 안 읽는 플래그:", dead.join(",") || "없음");
const users = {};
for (const f of flags) users[f] = files.filter((p) => new RegExp("\\b" + f + "\\b").test(fs.readFileSync(p, "utf8"))).map((p) => path.basename(p));
for (const f of flags) console.log("  " + f.padEnd(36), users[f].slice(0, 5).join(","));
