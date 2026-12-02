// node fix87-review-cmp.cjs sd.json en.json [en2.json] — 장면별 턴마다 상대가 잃은 HP(dLost)·작아지기 상태(dMin)를 나란히 출력
const fs = require("fs");
const [sd, ...ens] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
for (const e of ens) if ((e.fp.__missing || []).length) console.log("!! 엔진에 없는 이름:", e.fp.__missing.join(", "));
let bad = 0; for (const [k, a] of Object.entries(sd.fp)) { const b = ens[0].fp[k]; if (!b || a.missing || b.missing || a.power !== b.power || a.type == null) { console.log("지문", k, JSON.stringify(a), JSON.stringify(b)); bad++; } }
console.log(bad ? `지문 차이 ${bad}건(무게 위력 기술은 0/null 차이만이면 무시)` : "지문 일치");
const cnt = ens.map(() => 0);
for (const id of Object.keys(sd.res)) {
  const A = sd.res[id];
  const row = A.map((t, i) => {
    if (t.err) return `T${i + 1} SD오류 ${t.err}`;
    const parts = ens.map((e) => e.res[id]?.[i] ?? {});
    return `T${i + 1} ${t.dLost}${t.dMin ? "*" : ""}/` + parts.map((p) => (p.err ? "오류" : `${p.dLost}${p.dMin ? "*" : ""}`)).join("/");
  });
  const diff = ens.map((e, j) => A.some((t, i) => (e.res[id]?.[i]?.dLost ?? "x") !== t.dLost || !!e.res[id]?.[i]?.dMin !== !!t.dMin));
  diff.forEach((d, j) => d && cnt[j]++);
  console.log(`${diff.map((d) => (d ? "✗" : "○")).join("")} ${id.padEnd(22)} ${row.join("  ")}`);
}
console.log("불일치 장면(SD 기준):", cnt.join(" / "), "/", Object.keys(sd.res).length);
