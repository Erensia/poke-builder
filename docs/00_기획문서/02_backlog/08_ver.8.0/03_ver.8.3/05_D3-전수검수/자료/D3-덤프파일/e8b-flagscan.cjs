// E8-b 1단계: 특성 플래그가 코드에서 읽히는지 점검. 프로젝트 루트에서 `node`로 실행(상대 경로 src/…).
// E8-b 1단계: 특성 데이터의 동작 플래그가 src 코드(타입 정의 제외)에서 읽히는지 점검 — 안 읽히면 미구현 후보
const fs = require("fs"), path = require("path");
const A = JSON.parse(fs.readFileSync("src/data/abilities.json","utf8"));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk("src").filter((f) => /\.(ts|tsx)$/.test(f) && !/types[\\/]ability\.ts$/.test(f));
const text = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
const meta = new Set(["id", "name", "description", "modifiers"]);
const samp = JSON.parse(fs.readFileSync("src/data/samplePartyPresets.json","utf8"));
const used = new Set(); for (const p of samp) for (const s of p.slots || []) if (s.ability) used.add(s.ability);
const flagUse = {};
const noFlag = [];
for (const a of A) {
  const flags = Object.keys(a).filter((k) => !meta.has(k));
  if (!flags.length && !(a.modifiers && a.modifiers.length)) { noFlag.push(a.name); continue; }
  for (const f of flags) {
    if (!(f in flagUse)) { const re = new RegExp("\\b" + f + "\\b"); flagUse[f] = re.test(text); }
  }
}
const dead = [];
for (const a of A) {
  const flags = Object.keys(a).filter((k) => !meta.has(k));
  const unread = flags.filter((f) => !flagUse[f]);
  if (unread.length) dead.push(`${a.name}${used.has(a.id) || used.has(a.name) ? "(샘플)" : ""}: ${unread.join(",")}`);
}
console.log("플래그 없는 특성(이름 문자열 구현 또는 미구현):", noFlag.length, noFlag.join(","));
console.log("코드에서 읽히지 않는 플래그를 가진 특성:", dead.length);
for (const d of dead) console.log("  " + d);
console.log("modifiers 조건 키 사용 확인:");
const condKeys = new Set(); for (const a of A) for (const m of a.modifiers || []) for (const k of Object.keys(m.condition || {})) condKeys.add(k);
for (const k of condKeys) console.log("  ", k, new RegExp("\\b" + k + "\\b").test(fs.readFileSync("src/lib/abilityModifiers.ts", "utf8")) ? "읽힘" : "**안 읽힘**");
