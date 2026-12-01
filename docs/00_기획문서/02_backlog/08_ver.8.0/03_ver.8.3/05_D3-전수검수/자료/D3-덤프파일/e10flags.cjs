// E10 1단계: 기술 데이터 플래그가 src 코드(타입 정의 제외)에서 읽히는지 점검 — 프로젝트 루트에서 실행
const fs = require("fs"), path = require("path");
const A = JSON.parse(fs.readFileSync("src/data/moves.json", "utf8"));
const arr = Array.isArray(A) ? A : Object.values(A.moves || A);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk("src").filter((f) => /\.(ts|tsx)$/.test(f) && !/types[\\/]move\.ts$/.test(f));
const texts = files.map((f) => [f, fs.readFileSync(f, "utf8")]);
const all = texts.map((t) => t[1]).join("\n");
const meta = new Set(["id", "name", "type", "category", "power", "accuracy", "pp", "priority", "effect", "tags", "makesContact", "excludedFromCopycat", "classification"]);
const flags = {};
for (const m of arr) for (const k of Object.keys(m)) if (!meta.has(k)) (flags[k] ||= []).push(m.name);
const dead = Object.keys(flags).filter((f) => !new RegExp("\\b" + f + "\\b").test(all));
console.log("기술", arr.length, "플래그 종류", Object.keys(flags).length, "코드가 안 읽는 플래그:", dead.length ? dead.map((f) => f + "(" + flags[f].join(",") + ")").join("; ") : "없음");
const noFlag = arr.filter((m) => m.category !== "status" ? false : !Object.keys(m).some((k) => !meta.has(k)));
console.log("플래그 없는 변화기:", noFlag.length, noFlag.map((m) => m.name).join(","));
const sorted = Object.entries(flags).sort((a, b) => b[1].length - a[1].length);
console.log("플래그별 기술 수(상위 25):", sorted.slice(0, 25).map(([k, v]) => k + ":" + v.length).join(" "));
console.log("1~2종 전용 플래그:", sorted.filter(([, v]) => v.length <= 2).length, "종");
