// 8.5 L2 검수 — 소리 분류 전수 대조. node l2-review-sound.cjs <SD 빌드> <저장소>
const [SD, ROOT] = process.argv.slice(2); const fs = require("fs");
const { Dex } = require(SD + "/dist/sim"); const d = Dex.forFormat("gen9championsbssregmd");
const ours = require(ROOT + "/src/data/moves.json");
const base = ROOT + "/docs/00_기획문서/02_backlog/08_ver.8.0/";
const map = {}; for (const r of require(base + "03_ver.8.3/05_D3-전수검수/자료/D3-검수자료/E10-기술대응표.json")) map[r.ko] = r.id;
// 표에 없는 새 기술은 SD 한글 이름으로 찾는다
const names = fs.readFileSync(SD + "/data/text/ko/moves.ts", "utf8");
for (const m of names.matchAll(/^\t(\w+): \{\n\t\tname: "([^"]+)"/gm)) if (!map[m[2]]) map[m[2]] = m[1];
const unmapped = ours.filter((m) => !map[m.name]); console.log("대응 없음", unmapped.length, unmapped.map((m) => m.name).join());
const ko = Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]));
const bad = [], okk = []; for (const m of ours) { const s = d.moves.get(map[m.name]); if (!s.exists) continue;
  const a = !!s.flags.sound, b = (m.classification ?? []).includes("소리"), t = (m.tags ?? []).includes("소리");
  if (a !== b || a !== t) bad.push([m.name, s.id, "SD " + a, "분류 " + b, "태그 " + t]); else if (a) okk.push(m.name + "=" + s.id); }
console.log("일치", okk.length, okk.join(" ")); console.log("불일치", bad);
const all = d.moves.all().filter((m) => m.flags.sound); const have = new Set(ours.map((m) => map[m.name]));
console.log("SD sound 전체", all.length, "그중 우리 데이터에 없음", all.filter((m) => !have.has(m.id)).map((m) => m.name + "(" + (m.isNonstandard || "-") + ")").join(", "));
// 습득 가능한데 데이터에 없는 소리 기술이 있는가
const ls = d.data.Learnsets; const learn = new Set(); for (const s of d.species.all()) if (!s.isNonstandard && s.tier !== "Illegal") for (const m in ls[s.id]?.learnset ?? {}) learn.add(m);
console.log("배울 수 있는데 데이터에 없는 소리 기술", all.filter((m) => !m.isNonstandard && learn.has(m.id) && !have.has(m.id)).map((m) => m.name));
// 다른 플래그 분류도 같은 방식으로 훑는다
const F = { 펀치: "punch", 물기: "bite", 턱: "bite", 파동: "pulse", 폭탄: "bullet", 구슬: "bullet", 베기: "slicing", 바람: "wind", 춤: "dance", 가루: "powder" };
const cls = {}; for (const m of ours) for (const c of m.classification ?? []) (cls[c] ??= []).push(m);
for (const c in cls) if (F[c]) { const fl = F[c]; const x = ours.filter((m) => d.moves.get(map[m.name]).exists && !!d.moves.get(map[m.name]).flags[fl] !== (m.classification ?? []).includes(c)); console.log("참고", c, fl, cls[c].length, "차이", x.map((m) => m.name).join()); } else console.log("참고", c, cls[c].length);
