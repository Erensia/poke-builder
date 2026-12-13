// fix-91 검수 비교: node fix91-review-cmp.cjs sd.json en-A.json [en-B.json ...] — 장면·턴마다 SD와 다른 칸을 적는다(TBL=<자료/D3-검수자료>)
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "tbl");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const koOf = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) koOf[m[2]] = m[1];
const W = { raindance: "비", sunnyday: "쾌청", sandstorm: "모래바람", snowscape: "눈", "": "" };
const T = { electricterrain: "일렉트릭필드", grassyterrain: "그래스필드", psychicterrain: "사이코필드", "": "" };
const [sdF, ...enF] = process.argv.slice(2);
const sd = JSON.parse(fs.readFileSync(sdF)); const ens = enF.map((f) => JSON.parse(fs.readFileSync(f)));
const norm = (t, isSd) => { const x = t.start ?? t; return {
  aLost: t.aLost, dLost: t.dLost, aAb: isSd ? koOf[x.aAb] ?? x.aAb : x.aAb, dAb: isSd ? koOf[x.dAb] ?? x.dAb : x.dAb,
  aB: JSON.stringify(Object.fromEntries(Object.entries(x.aB).sort())), dB: JSON.stringify(Object.fromEntries(Object.entries(x.dB).sort())),
  weather: isSd ? W[x.weather] : x.weather, terrain: isSd ? T[x.terrain] : x.terrain, scr: x.scr, aTf: x.aTf }; };
const tot = ens.map(() => 0);
for (const id of Object.keys(sd)) {
  sd[id].forEach((t, i) => {
    const s = norm(t, true);
    const cells = ens.map((e, j) => { const u = e[id]?.[i]; if (!u || u.err) return "ERR"; const n = norm(u, false);
      const d = Object.keys(s).filter((k) => s[k] !== n[k]).map((k) => `${k} ${n[k]}`); if (d.length) tot[j]++; return d.length ? d.join("; ") : "="; });
    if (cells.some((c) => c !== "=")) console.log(`${id} #${i}\tSD ${JSON.stringify(s)}\n\t${cells.map((c, j) => `[${path.basename(enF[j])}] ${c}`).join("\n\t")}`);
  });
}
console.log("불일치 턴:", enF.map((f, j) => `${path.basename(f)} ${tot[j]}`).join(" / "), "· 전체 턴", Object.values(sd).reduce((n, t) => n + t.length, 0));
