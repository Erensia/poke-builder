// fix-93 검수 비교 — 장면·턴마다 SD / 엔진 현행 / 패치의 "상대 교체 여부·사용자 교체 여부·대타 남은 HP·상대 HP 손실"
// node fix93-review-cmp.cjs sd.json en-현행.json en-패치.json  (SCEN=./fix93-review-scen.cjs, TBL=…)
const [sd, cur, pat] = process.argv.slice(2).map((f) => require(require('path').resolve(f)));
const { S } = require(require('path').resolve(process.env.SCEN || './fix93-review-scen.cjs'));
const en = Object.fromEntries(S.flatMap((s) => [...s.a, ...s.d]).map((m) => [m.sp[1], m.sp[0]]));
// SD는 영문 종 이름 → 한글로. 교체 판정은 "턴 앞 활성 → 턴 뒤 활성"이 바뀌었는가(같은 종 예비도 forced/drag로 본다)
const view = (t, prev, isSd) => {
  if (t.err) return 'ERR ' + t.err.slice(0, 60);
  const dMon = isSd ? en[t.dMon] ?? t.dMon : t.dMon;
  const dOut = isSd ? t.log.some((l) => l.startsWith('|drag|D')) : t.log.some((l) => l.startsWith('switch:b'));
  const aOut = t.forced.includes('A');
  return `상대${dOut ? '교체→' + dMon : '그대로'}${aOut ? '·사용자교체' : ''}·대타${t.dSub ?? '-'}·피해${t.dLost}`;
};
let bad = [0, 0], rows = 0;
for (const sc of S) {
  const T = sd[sc.id].length;
  for (let i = 1; i < T; i++) {
    const v = [view(sd[sc.id][i], null, true), view(cur[sc.id][i], null, false), view(pat[sc.id][i], null, false)];
    // 대타 HP·피해는 끌려 나가면 엔진이 새 포켓몬 기준이라, 교체 여부·사용자 교체 여부만 비교한다
    const key = (s) => s.split('·').filter((x) => !x.startsWith('대타') && !x.startsWith('피해')).join('·');
    const m = [key(v[1]) === key(v[0]), key(v[2]) === key(v[0])];
    rows++; if (!m[0]) bad[0]++; if (!m[1]) bad[1]++;
    console.log(`${sc.id} t${i} | SD ${v[0]} | 현행 ${m[0] ? '=' : '✗ ' + v[1]} | 패치 ${m[1] ? '=' : '✗ ' + v[2]}`);
  }
}
console.log(`행 ${rows}, 불일치 현행 ${bad[0]} / 패치 ${bad[1]}`);
