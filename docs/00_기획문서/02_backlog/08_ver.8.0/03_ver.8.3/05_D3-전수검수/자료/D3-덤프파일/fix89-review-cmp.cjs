// node fix89-review-cmp.cjs sd.json en-현행.json [en-패치.json] — 장면·턴별 HP 손실·공격 랭크를 SD / 현행 / 패치로 나란히, 불일치 표시
const fs = require('fs');
const [sd, cur, pat] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const f = (t) => (t ? (t.err ? 'ERR ' + t.err : `손실${t.aLost} HP${t.aHp}/${t.aMax} ${JSON.stringify(t.aBoosts)}`) : '-');
const same = (x, y) => x && y && x.aLost === y.aLost && x.aHp === y.aHp && JSON.stringify(x.aBoosts) === JSON.stringify(y.aBoosts);
let dc = 0, dp = 0;
for (const id of Object.keys(sd)) for (let i = 0; i < sd[id].length; i++) {
  const s = sd[id][i], c = cur[id]?.[i], p = pat?.[id]?.[i];
  const mc = same(s, c) ? '' : '≠현행', mp = !pat ? '' : same(s, p) ? '' : '≠패치';
  if (mc) dc++; if (mp) dp++;
  console.log(`${id} T${i + 1} | SD ${f(s)} ${s.log ? s.log.join(' ') : ''} | 현행 ${f(c)} ${c?.log?.join(' ') ?? ''}${pat ? ` | 패치 ${f(p)} ${p?.log?.join(' ') ?? ''}` : ''} ${mc} ${mp}`);
}
console.log(`현행 불일치 ${dc}턴` + (pat ? `, 패치 불일치 ${dp}턴` : ''));
