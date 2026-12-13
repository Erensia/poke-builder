// fix-92 검수용 Showdown 실행기(fix91-review-sd.cjs 바탕) — 턴마다 양측 HP 손실·랭크·상태이상·관련 프로토콜 줄
// node fix92-review-sd.cjs <SD 빌드 폴더>  (SCEN=./fix92-review-scen.cjs, TBL=<자료/D3-검수자료>)
// 추가 효과 굴림: 장면 roll이 있으면 battle.random(100)을 그 값으로 둔다(0 = 통과, 99 = 실패). 명중은 randomChance로 항상 참, 급소 없음, 데미지 최대 난수.
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(require('path').resolve(process.env.SCEN || './fix92-review-scen.cjs'));
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const KEEP = /^\|(-boost|-unboost|-activate|-immune|-fail|-miss|-status|-enditem|-hint|-start|-ability|-fieldstart)\|/;
const nz = (b) => Object.fromEntries(Object.entries(b).filter(([, v]) => v));
const snap = (b) => { const A = b.p1.active[0], D = b.p2.active[0]; return { aB: nz(A.boosts), dB: nz(D.boosts), aSt: A.status || '', dSt: D.status || '' }; };
const fix = (l) => l.replace(/p1a: [^|]+/g, 'A').replace(/p2a: [^|]+/g, 'D');
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  if (sc.roll !== undefined) { const orig = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? sc.roll : orig(m, n)); }
  const A = b.p1.active[0], D = b.p2.active[0];
  if (sc.dstatus) D.setStatus(sc.dstatus[1]);
  const turns = [{ start: snap(b) }];
  try {
    for (const [ac, dc] of sc.plan) {
      const a0 = A.hp, d0 = D.hp, n0 = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      turns.push({ aLost: a0 - A.hp, dLost: d0 - D.hp, ...snap(b), log: b.log.slice(n0).filter((l) => KEEP.test(l)).map(fix) });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 160) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
