// 캥카 습득기 중 SD secondaries가 있는 공격기와 엔진 필드 대응(fix-118). 사용: node kang.cjs <SD 빌드> <E10-기술대응표.json> <pokemon.json> <moves.json> (절대 경로)
const map = require(process.argv[3]); const P = require(process.argv[4]); const M = require(process.argv[5]);
const byKo = Object.fromEntries(map.map((x) => [x.ko, x.id]));
const L = (Array.isArray(P) ? P : Object.values(P)); const ML = (Array.isArray(M) ? M : Object.values(M));
const k = L.find((x) => (x.id ?? x.name) === "캥카");
const rows = [];
for (const ko of k.learnset) {
  const en = byKo[ko]; const s = sd[en]; const e = ML.find((x) => x.id === ko);
  if (!s || !e || s.category === "Status") continue;
  const sec = s.secondaries ?? (s.secondary ? [s.secondary] : []);
  if (!sec.length) continue;
  rows.push(`${ko}(${en}) SD: ${JSON.stringify(sec.map((x) => ({ c: x.chance, st: x.status, v: x.volatileStatus, b: x.boosts, self: x.self?.boosts })))} | 엔진: sc=${JSON.stringify(e.statChanges ?? null)} is=${JSON.stringify(e.inflictsStatus ?? null)} iv=${JSON.stringify(e.inflictsVolatile ?? null)}`);
}
console.log(rows.length); console.log(rows.join("\n"));
