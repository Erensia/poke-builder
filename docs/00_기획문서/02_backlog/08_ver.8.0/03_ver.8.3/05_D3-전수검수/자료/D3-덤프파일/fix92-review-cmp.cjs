// fix-92 검수 비교: node fix92-review-cmp.cjs sd.json en-A.json [en-B.json ...] — 장면·턴마다 SD와 다른 칸(랭크·상태이상, rnd 0.999 장면만 피해)
const fs = require("fs"), path = require("path");
const { S } = require(path.resolve(process.env.SCEN || "./fix92-review-scen.cjs"));
const byId = Object.fromEntries(S.map((s) => [s.id, s]));
const [sdF, ...enF] = process.argv.slice(2);
const sd = JSON.parse(fs.readFileSync(sdF)); const ens = enF.map((f) => JSON.parse(fs.readFileSync(f)));
const so = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).sort()));
const norm = (t, dmg) => { const x = t.start ?? t; return { ...(dmg ? { aLost: t.aLost, dLost: t.dLost } : {}), aB: so(x.aB), dB: so(x.dB), aSt: x.aSt, dSt: x.dSt }; };
const tot = ens.map(() => 0);
for (const id of Object.keys(sd)) {
  const dmg = (byId[id].rnd ?? 0.999) >= 0.999;
  sd[id].forEach((t, i) => {
    const s = norm(t, dmg);
    const cells = ens.map((e, j) => { const u = e[id]?.[i]; if (!u || u.err) return "ERR " + (u?.err ?? ""); const n = norm(u, dmg);
      const d = Object.keys(s).filter((k) => s[k] !== n[k]).map((k) => `${k} ${n[k]}`); if (d.length) tot[j]++; return d.length ? d.join("; ") : "="; });
    console.log(`${cells.every((c) => c === "=") ? "  " : "≠ "}${id} #${i}\tSD ${JSON.stringify(s)}\n\t${cells.map((c, j) => `[${path.basename(enF[j])}] ${c}`).join("\n\t")}`);
  });
}
console.log("불일치 턴:", enF.map((f, j) => `${path.basename(f)} ${tot[j]}`).join(" / "), "· 전체 턴", Object.values(sd).reduce((n, t) => n + t.length, 0));
