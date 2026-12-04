// fix-93 검수: 시드별 regress 해시 비교 — node fix93-review-seeddiff.cjs 기준.err 패치.err
// 줄 형식: SEED <시드> <승자> <턴> <해시16> <플래그 4자리: 드래곤테일·배대뒤치기·대타출동이 로그에 있는지, 강제 교체 데미지 기술이 대타를 맞힌 행동이 있는지>
const fs = require("fs");
const read = (f) => new Map(fs.readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("SEED ")).map((l) => { const [, s, w, t, h, fl] = l.split(" "); return [+s, { w, t: +t, h, fl }]; }));
const [A, B] = process.argv.slice(2).map(read);
const NAMES = ["드래곤테일", "배대뒤치기", "대타출동", "대타적중"];
let changed = [], winner = [], dTurn = 0;
const byFlag = {};
for (const [s, a] of A) {
  const b = B.get(s); if (!b) continue;
  if (a.h !== b.h) {
    changed.push(s); dTurn += b.t - a.t; if (a.w !== b.w) winner.push(`${s} ${a.w}→${b.w}`);
    const fl = NAMES.filter((_, i) => a.fl[i] === "1").join("+") || "없음"; byFlag[fl] = (byFlag[fl] ?? 0) + 1;
  }
}
const flagged = {}; for (const [, a] of A) NAMES.forEach((n, i) => { if (a.fl[i] === "1") flagged[n] = (flagged[n] ?? 0) + 1; });
const hitSubSeeds = [...A].filter(([, a]) => a.fl[3] === "1").map(([s]) => s);
console.log(`비교 ${A.size}판 · 바뀐 판 ${changed.length} · 승자 바뀐 판 ${winner.length} (${winner.join(", ")}) · 턴 합 차 ${dTurn >= 0 ? "+" : ""}${dTurn} · 시드 1~200 중 ${changed.filter((s) => s <= 200).length}`);
console.log("바뀐 판의 기준 플래그:", JSON.stringify(byFlag));
console.log("기준에서 플래그가 선 판:", JSON.stringify(flagged));
console.log(`기준 '대타적중' 판 ${hitSubSeeds.length} 중 바뀐 판 ${hitSubSeeds.filter((s) => changed.includes(s)).length} · 바뀐 판 중 '대타적중' 아닌 판 ${changed.filter((s) => !hitSubSeeds.includes(s)).length}`);
