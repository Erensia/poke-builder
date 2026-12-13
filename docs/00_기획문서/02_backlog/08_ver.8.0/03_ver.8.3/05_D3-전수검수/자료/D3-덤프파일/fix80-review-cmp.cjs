const fs = require("fs");
const sd = JSON.parse(fs.readFileSync(process.argv[2])), en = JSON.parse(fs.readFileSync(process.argv[3]));
if (en.fp.__missing.length) console.log("!! 엔진에 없음", en.fp.__missing);
for (const [k, a] of Object.entries(sd.fp)) { const b = en.fp[k]; const acc = (x) => x === true ? 0 : x; if (!b || a.missing || a.power !== b.power || acc(a.acc) !== acc(b.acc) || a.pri !== b.pri) console.log("지문 차이", k, JSON.stringify(a), JSON.stringify(b)); }
let bad = 0;
for (const id of Object.keys(sd.res)) {
  const A = sd.res[id], B = en.res[id] || [];
  const out = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const x = A[i] || {}, y = B[i] || {};
    const d = ["dLost", "aLost", "aPp", "aItem", "dItem", "aDef", "err"].filter((k) => JSON.stringify(x[k] ?? null) !== JSON.stringify(y[k] ?? null) && !(k.endsWith("Item") && !!x[k] === !!y[k]));
    out.push(`T${i + 1} SD d−${x.dLost} a−${x.aLost} pp−${x.aPp} ate${+x.aAte}/${+x.dAte} | EN d−${y.dLost} a−${y.aLost} pp−${y.aPp} ate${+y.aAte}/${+y.dAte} def${y.aDef} ai${y.aiBlocked ? "X" : "o"}${d.length ? "  ✗ " + d.join(",") : ""}${y.err ? " ERR " + y.err : ""}`);
    if (d.length) bad++;
  }
  console.log(id + "\n  " + out.join("\n  "));
}
console.log("불일치 턴", bad);
