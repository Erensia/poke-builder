// node fix86-review-cmp.cjs sd.json en.json [라벨]
const fs = require('fs');
const sd = JSON.parse(fs.readFileSync(process.argv[2])), en = JSON.parse(fs.readFileSync(process.argv[3]));
const by = {}; let maxBad = 0;
for (const [id, s] of Object.entries(sd)) {
  const e = en[id], sp = id.split('-')[0];
  const r = by[sp] ??= { max: s.max, n: 0, bp: 0, dmg: 0, ev: 0, list: [] };
  if (e.max !== s.max) maxBad++;
  r.n++;
  const bpD = s.bp !== e.bp, dD = s.dLost !== e.dLost, evD = s.bp !== e.evBp;
  if (bpD) r.bp++; if (dD) r.dmg++; if (evD) r.ev++;
  if (bpD || dD || evD) r.list.push(`${s.hp}: SD ${s.bp}/${s.dLost} EN ${e.bp}/${e.dLost} 평가기 ${e.evBp}`);
}
console.log(process.argv[4] || '', '최대 HP 불일치', maxBad);
for (const [sp, r] of Object.entries(by)) console.log(`${sp}(${r.max}) 장면 ${r.n} — 위력 차이 ${r.bp}, 피해 차이 ${r.dmg}, 평가기 위력 차이 ${r.ev}${r.list.length ? '\n   ' + r.list.join(' | ') : ''}`);
