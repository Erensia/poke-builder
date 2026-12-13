// node fix96-review-cmp.cjs out.json [V=1 로그]  — 장면·턴마다 SD / 엔진(현행 또는 패치) 비교
const r = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const KEYS = ["aLost", "dLost", "aStatus", "aItem", "aBoosts", "aCharge", "aVol", "aWeight", "dStatus", "dItem"];
let diff = 0;
for (const [id, { sd, en }] of Object.entries(r)) {
  console.log("■ " + id);
  for (let t = 0; t < Math.max(sd.length, en.length); t++) {
    const s = sd[t] ?? {}, e = en[t] ?? {};
    if (s.err || e.err) { console.log("  ERR", s.err ?? "", e.err ?? ""); continue; }
    const d = KEYS.filter((k) => JSON.stringify(s[k]) !== JSON.stringify(e[k]) && !(k === "aWeight"));
    if (d.length) diff++;
    console.log(`  T${t + 1} ${d.length ? "≠ " + d.join(",") : "="}  SD ${KEYS.map((k) => k + "=" + JSON.stringify(s[k])).join(" ")}`);
    if (d.length || process.env.V) console.log(`        EN ${KEYS.map((k) => k + "=" + JSON.stringify(e[k])).join(" ")}`);
    if (process.env.V) { console.log("        sdlog " + (s.log ?? []).join(" ‖ ")); console.log("        enlog " + (e.log ?? []).join(" ‖ ")); }
  }
}
console.log("불일치 턴:", diff);
