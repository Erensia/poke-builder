// fix-92 검수: 시드별 regress 해시 비교 — node fix92-review-seeddiff.cjs 기준.err 패치.err
// 줄 형식: SEED <시드> <승자> <턴> <해시16> <플래그 4자리: 하바네로엑기스·셸암즈·트릭룸·코트체인지가 로그에 있는지>
const fs = require("fs");
const read = (f) => new Map(fs.readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("SEED ")).map((l) => { const [, s, w, t, h, fl] = l.split(" "); return [+s, { w, t: +t, h, fl }]; }));
const [A, B] = process.argv.slice(2).map(read);
const NAMES = ["하바네로엑기스", "셸암즈", "트릭룸", "코트체인지"];
let changed = [], winner = [], dTurn = 0;
const byFlag = {};
for (const [s, a] of A) { const b = B.get(s); if (!b) continue; if (a.h !== b.h) { changed.push(s); dTurn += b.t - a.t; if (a.w !== b.w) winner.push(`${s} ${a.w}→${b.w}`);
  const fl = NAMES.filter((_, i) => a.fl[i] === "1" || b.fl[i] === "1").join("+") || "없음"; byFlag[fl] = (byFlag[fl] ?? 0) + 1; } }
const flagged = {}; for (const [, a] of A) NAMES.forEach((n, i) => { if (a.fl[i] === "1") flagged[n] = (flagged[n] ?? 0) + 1; });
console.log(`바뀐 판 ${changed.length} · 승자 바뀐 판 ${winner.length} (${winner.join(", ")}) · 턴 합 차 ${dTurn >= 0 ? "+" : ""}${dTurn} · 시드 1~200 중 ${changed.filter((s) => s <= 200).length}(${changed.filter((s) => s <= 200).join(",")})`);
console.log("바뀐 판의 기술 등장:", JSON.stringify(byFlag), "· 기준에서 기술이 나온 판:", JSON.stringify(flagged));
