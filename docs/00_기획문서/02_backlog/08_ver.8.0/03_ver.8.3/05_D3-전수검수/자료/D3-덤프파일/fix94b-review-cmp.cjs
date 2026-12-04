// fix-94 추가 검수 비교 — 장면·턴마다 SD / 엔진(여러 개). 불일치 행에 *, 뒤에 어긋난 열
// node fix94b-review-cmp.cjs sd.json en-현행.json [en-패치.json …]  (V=1 로그, ONLY=<정규식>, ALL=1 일치 행도)
const fs = require("fs");
const [sd, ...ens] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const KEYS = ["dLost", "aLost", "dSub", "aIt", "dIt", "aB", "dB", "aSt", "dSt", "aFail"];
const v = (t) => (!t ? "?" : t.err ? "ERR " + t.err.slice(0, 120) : KEYS.map((k) => `${k}=${t[k] ?? "-"}`).join(" "));
const bad = ens.map(() => 0); let rows = 0;
for (const id of Object.keys(sd)) {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(id)) continue;
  for (let i = 1; i < sd[id].length; i++) {
    rows++;
    const s = sd[id][i];
    const diffs = ens.map((e) => { const t = e[id]?.[i]; if (!t || t.err || s.err) return ["ERR"]; return KEYS.filter((k) => String(s[k] ?? "-") !== String(t[k] ?? "-")); });
    diffs.forEach((d, j) => { if (d.length) bad[j]++; });
    if (!process.env.ALL && !diffs.some((d) => d.length)) continue;
    console.log(`${diffs.some((d) => d.length) ? "*" : " "} ${id} T${i} | SD ${v(s)}`);
    ens.forEach((e, j) => console.log(`      E${j} ${diffs[j].length ? diffs[j].map((k) => `${k}=${e[id]?.[i]?.[k] ?? e[id]?.[i]?.err?.slice(0, 150) ?? "-"}`).join(" ") : "="}`));
    if (process.env.V) { console.log("    SD:", s.log?.join(" ; ")); ens.forEach((e) => console.log("    EN:", e[id]?.[i]?.log?.join(" ; ") ?? e[id]?.[i]?.err)); }
  }
}
console.log(`행 ${rows}, 불일치: ${bad.join(" / ")}`);
