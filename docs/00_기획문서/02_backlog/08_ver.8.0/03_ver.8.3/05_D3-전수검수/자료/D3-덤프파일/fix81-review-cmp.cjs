// node fix81-review-cmp.cjs sd.json en.json [sweep] — aDelta·dLost·subDmg·subBroke 비교
const fs = require("fs");
const sd = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), en = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const K = ["aDelta", "dLost", "subDmg", "subBroke", "err"];
let n = 0, bad = 0; const sweep = process.argv[4] === "sweep";
for (const id of Object.keys(sd)) {
  if (sweep !== /^s[wb]-/.test(id)) continue;
  n++;
  const A = sd[id], B = en[id] || [];
  const d = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) for (const k of K) if (JSON.stringify((A[i] || {})[k]) !== JSON.stringify((B[i] || {})[k])) d.push(`턴${i + 1} ${k} SD ${JSON.stringify((A[i] || {})[k])} / EN ${JSON.stringify((B[i] || {})[k])}`);
  const last = A[A.length - 1] || {};
  if (d.length) { bad++; console.log(`✗ ${id}: ${d.join("; ")}${sweep ? "" : `  [SD ${last.log || ""}]`}`); }
  else if (!sweep) console.log(`  ${id}: ${A.map((t) => `d−${t.dLost} sub−${t.subDmg} a${t.aDelta >= 0 ? "+" : ""}${t.aDelta}`).join(" | ")}`);
}
console.log(`장면 ${n}건 중 불일치 ${bad}건`);
