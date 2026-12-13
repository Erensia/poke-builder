// node fix83-review-cmp.cjs sd.json en.json [키,...] — 장면별 차이
const fs = require("fs");
const sd = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), en = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const keys = (process.argv[4] || "aMax,aLost,dLost,subDmg,aFnt,dFnt,aBoosts,winner,err").split(",");
let n = 0, bad = 0;
for (const id of Object.keys(sd)) {
  n++; const A = sd[id], B = en[id] || [];
  const ds = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const x = A[i] || {}, y = B[i] || {};
    const d = keys.filter((k) => JSON.stringify(x[k] ?? null) !== JSON.stringify(y[k] ?? null));
    if (d.length) ds.push(`턴${i + 1}: ` + d.map((k) => `${k} SD ${JSON.stringify(x[k])} / EN ${JSON.stringify(y[k])}`).join("; "));
  }
  const brief = A.map((t) => `a−${t.aLost} d−${t.dLost}${t.subDmg ? " sub−" + t.subDmg : ""}${t.winner ? " W:" + t.winner : ""}`).join(" | ");
  if (ds.length) { bad++; console.log(`✗ ${id} [${brief}]\n   ` + ds.join("\n   ")); } else console.log(`  ${id} 일치 [${brief}]`);
}
console.log(`장면 ${n}건 중 불일치 ${bad}건`);
