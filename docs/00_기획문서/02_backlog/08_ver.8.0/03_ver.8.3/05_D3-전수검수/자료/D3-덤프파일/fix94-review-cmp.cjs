// fix-94 검수 비교 — 장면·턴마다 SD / 엔진(여러 개) 의 상대 HP 손실·사용자 HP 손실·상대 대타 HP. 불일치 행에 *
// node fix94-review-cmp.cjs sd.json en-현행.json [en-패치.json …]  (V=1이면 로그도)
const fs = require('fs');
const NM = { Snorlax: '잠만보', Garchomp: '한카리아스', Sceptile: '나무킹', Raichu: '라이츄', Gengar: '팬텀', Tyranitar: '마기라스', Mimikyu: '따라큐', Bastiodon: '바리톱스' };
const [sd, ...ens] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const v = (t0) => { const t = t0 && !t0.err ? { ...t0, aMon: NM[t0.aMon] ?? t0.aMon, dMon: NM[t0.dMon] ?? t0.dMon } : t0; return v0(t); };
const v0 = (t) => (t ? (t.err ? 'ERR' : `d-${t.dLost} a-${t.aLost} sub=${t.dSub ?? '-'} spa=${t.dSpa ?? '?'} ill=${t.dIll ? 'Y' : 'N'}${process.env.NONAME ? '' : ' ' + t.aMon + '/' + t.dMon}`) : '?');
const bad = ens.map(() => 0); let rows = 0;
for (const id of Object.keys(sd)) {
  for (let i = 1; i < sd[id].length; i++) {
    rows++;
    const s = v(sd[id][i]); const es = ens.map((e) => v(e[id]?.[i]));
    es.forEach((e, j) => { if (e !== s) bad[j]++; });
    console.log(`${es.some((e) => e !== s) ? '*' : ' '} ${id} T${i} | SD ${s} | ${es.join(' | ')}`);
    if (process.env.V) { console.log('    SD:', sd[id][i].log?.join(' ; ')); ens.forEach((e) => console.log('    EN:', e[id]?.[i]?.log?.join(' ; ') ?? e[id]?.[i]?.err)); }
  }
}
console.log(`행 ${rows}, 불일치: ${bad.join(' / ')}`);
