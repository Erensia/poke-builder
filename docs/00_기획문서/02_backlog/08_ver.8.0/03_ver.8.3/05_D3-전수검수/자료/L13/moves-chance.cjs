// L13-a 기술 부가효과 확률 전수 대조: SD(champions Dex) vs 엔진 moves.json — node moves-chance.cjs <빌드폴더> <대응표.json> <moves.json>
const [PS, TBL, MV] = process.argv.slice(2);
const { Dex } = require(PS + "/dist/sim");
const dex = Dex.forFormat("gen9championsbssregmc");
const tbl = require(TBL), mvs = require(MV);
const byName = Object.fromEntries(mvs.map((m) => [m.name, m]));
const ST = { poison: "psn", toxic: "tox", burn: "brn", paralysis: "par", sleep: "slp", freeze: "frz", badlypoison: "tox", "badly-poisoned": "tox" };
const sdEff = (m) => {
  const out = [];
  const add = (s, self) => {
    if (!s) return;
    const ch = s.chance ?? 100, pfx = self ? "self:" : "";
    if (s.status) out.push(`${pfx}status:${s.status}@${ch}`);
    if (s.volatileStatus) out.push(`${pfx}vol:${s.volatileStatus}@${ch}`);
    if (s.boosts) for (const [k, v] of Object.entries(s.boosts)) out.push(`${pfx}boost:${k}${v > 0 ? "+" : ""}${v}@${ch}`);
    if (s.self) { if (s.self.boosts) for (const [k, v] of Object.entries(s.self.boosts)) out.push(`self:boost:${k}${v > 0 ? "+" : ""}${v}@${ch}`); if (s.self.volatileStatus) out.push(`self:vol:${s.self.volatileStatus}@${ch}`); }
  };
  if (m.secondaries) for (const s of m.secondaries) add(s); else if (m.secondary) add(m.secondary);
  return out.filter((x) => !x.endsWith("@100") || true);
};
const enEff = (e) => {
  const out = [];
  for (const s of e.inflictsStatus ?? []) out.push(`status:${ST[s.status] ?? s.status}@${s.chance ?? 100}`);
  for (const v of e.inflictsVolatile ?? []) out.push(`vol:${v.volatile ?? v.name ?? v.type ?? JSON.stringify(v)}@${v.chance ?? 100}`);
  for (const c of e.statChanges ?? []) if (c.chance !== undefined && c.chance < 100) out.push(`${c.target === "self" ? "self:" : ""}boost:${c.stat}${c.delta > 0 ? "+" : ""}${c.delta}@${c.chance}`);
  if (e.inflictsRandomStatus) out.push(`random@${JSON.stringify(e.inflictsRandomStatus)}`);
  return out;
};
const rows = [];
for (const t of tbl) {
  const m = dex.moves.get(t.id), e = byName[t.ko];
  if (!m.exists || !e) { rows.push({ ko: t.ko, miss: true }); continue; }
  // 확률이 100 미만인 항목만 비교(결정적 효과는 E10-a·b 실행 대조에서 이미 봄)
  const sd = sdEff(m).filter((x) => !x.endsWith("@100")).sort();
  const en = enEff(e).filter((x) => !x.endsWith("@100")).sort();
  const sdCh = sd.map((x) => x.split("@")[1]).sort().join(","), enCh = en.map((x) => x.split("@")[1]).sort().join(",");
  rows.push({ ko: t.ko, id: t.id, sd, en, same: JSON.stringify(sd) === JSON.stringify(en), chSame: sdCh === enCh });
}
const diff = rows.filter((r) => !r.miss && !r.chSame);
console.log(JSON.stringify({ total: rows.length, miss: rows.filter((r) => r.miss).map((r) => r.ko), withChance: rows.filter((r) => (r.sd?.length || r.en?.length)).length, sameKind: rows.filter((r) => r.same).length, chanceDiff: diff }, null, 1));
