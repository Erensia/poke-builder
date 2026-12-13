// fix-94 재검수 — regress 시드별 해시 비교(바뀐 판·승자·턴 합 차·시드 1~200·플래그). 플래그: ct 반격, ctsub 반격이 대타, ctpb 부자유친 반격 둘째 타, pbsub 부자유친 둘째 타 + 대타, shellbell 조개껍질방울 회복
// node fix94-review-seeddiff.cjs 기준-seeds.err 패치-seeds.err
const fs = require('fs');
const rd = (f) => new Map(fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.startsWith('SEED ')).map((l) => { const [, s, w, t, h, fl] = l.split(' '); return [+s, { w, t: +t, h, fl }]; }));
const [A, B] = process.argv.slice(2).map(rd);
let changed = 0, dTurn = 0; const win = [], low = [], flags = {};
for (const [s, a] of A) {
  const b = B.get(s); if (!b || a.h === b.h) continue;
  changed++; dTurn += b.t - a.t; if (s <= 200) low.push(s);
  if (a.w !== b.w) win.push(`${s} ${a.w}→${b.w}`);
  const k = `${a.fl} / ${b.fl}`; flags[k] = (flags[k] || 0) + 1;
}
const cnt = (M, f) => [...M.values()].filter((x) => x.fl.split(',').includes(f)).length;
console.log({ changed, winnerChanged: win.length, win, turnDiff: dTurn, seedsUpTo200: low, flags });
for (const f of ['ct', 'ctsub', 'ctpb', 'pbsub', 'shellbell']) console.log(f, '기준', cnt(A, f), '패치', cnt(B, f));
