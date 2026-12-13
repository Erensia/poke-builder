// fix-88 검수 비교 — node fix88-review-cmp.cjs sd.json en-현행.json [en-패치.json]
// 회복량 = −aLost(자기 회복) 또는 −dLost(치유파동·저수). 장면마다 마지막 턴 값을 SD / 현행 / 패치로 나란히 낸다.
const fs = require("fs");
const [sd, cur, pat] = process.argv.slice(2).map((f) => (f ? JSON.parse(fs.readFileSync(f, "utf8")) : null));
const pick = (id, t) => (/^(hp-|t1-치유|absorb-)/.test(id) ? (t.dLost == null ? "x" : -t.dLost) : -t.aLost);
let n = 0, curDiff = 0, patDiff = 0;
const rows = [];
for (const id of Object.keys(sd.res)) {
  n++;
  const last = (r) => (r && r.res[id] ? r.res[id][r.res[id].length - 1] : null);
  const s = last(sd), c = last(cur), p = last(pat);
  if (!s || s.err || !c || c.err) { rows.push(`${id}\tERR\t${JSON.stringify(s && s.err)}\t${JSON.stringify(c && c.err)}`); continue; }
  const max = /^(hp-|t1-치유|absorb-)/.test(id) ? `${s.dMax}/${c.dMax}` : `${s.aMax}/${c.aMax}`;
  const vs = pick(id, s), vc = pick(id, c), vp = p ? pick(id, p) : "";
  if (vs !== vc) curDiff++;
  if (p && vs !== vp) patDiff++;
  rows.push(`${vs !== vc ? "≠" : " "}${p ? (vs !== vp ? "✗" : "✓") : ""} ${id}\tmaxHP ${max}\tSD ${vs}\t현행 ${vc}${p ? `\t패치 ${vp}` : ""}`);
}
console.log(rows.join("\n"));
console.log(`장면 ${n}건 — 현행 불일치 ${curDiff}건${pat ? `, 패치 불일치 ${patDiff}건` : ""}`);
