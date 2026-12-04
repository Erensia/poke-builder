// node fix95-review-seeddiff.cjs 기준-seeds.err 패치-seeds.err — 시드별 해시를 비교해 바뀐 판·승자 바뀐 판·턴 합 차·플래그별 분포를 낸다
const fs = require("fs");
const rd = (f) => new Map(fs.readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("SEED ")).map((l) => { const [, s, w, t, h, fl = ""] = l.trim().split(" "); return [+s, { w, t: +t, h, fl }]; }));
const A = rd(process.argv[2]), B = rd(process.argv[3]);
const changed = [], winner = []; let dt = 0; const byFlag = {};
for (const [s, a] of A) { const b = B.get(s); if (!b || a.h === b.h) continue; changed.push(s); dt += b.t - a.t; if (a.w !== b.w) winner.push(`${s}(${a.w}→${b.w})`); const k = `기준[${a.fl || "-"}] 패치[${b.fl || "-"}]`; byFlag[k] = (byFlag[k] || 0) + 1; }
console.log(`바뀐 판 ${changed.length} · 승자 바뀐 판 ${winner.length} ${winner.join(" ")} · 턴 합 차 ${dt >= 0 ? "+" : ""}${dt}`);
console.log(`시드 1~200 중 바뀐 판: ${changed.filter((s) => s <= 200).join(",") || "없음"}`);
for (const [k, n] of Object.entries(byFlag)) console.log(`  ${k}: ${n}`);
console.log(`바뀐 시드: ${changed.join(",")}`);
