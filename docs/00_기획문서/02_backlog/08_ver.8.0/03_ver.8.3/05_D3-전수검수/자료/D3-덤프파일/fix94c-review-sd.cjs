// fix-94 재검수(부자유친)용 Showdown 실행기 — fix94b-review-sd.cjs에 -hitcount 줄만 더함. HP 손실·대타·도구·랭크·직전 턴 실패
// node fix94-review-sd.cjs <SD 빌드 폴더>  (SCEN=./fix94b-review-scen.cjs, TBL=<자료/D3-검수자료>)
// 명중·확률은 randomChance 항상 참(급소 제외), 데미지 최대 난수.
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(require('path').resolve(process.env.SCEN || './fix94b-review-scen.cjs'));
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const KEEP = /^\|(move|-hitcount|drag|switch|replace|-boost|-damage|-heal|-activate|-end|-fail|-immune|-miss|-enditem|-item|-ability|-start|cant)\|/;
const fix = (l) => l.replace(/p1a: [^|]+/g, 'A').replace(/p2a: [^|]+/g, 'D').replace(/\|\[still\]|\|\[miss\]/g, '');
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const act = (side) => b[side].active[0];
  if (sc.dBoost) act('p2').boosts.atk = act('p2').boosts.spa = sc.dBoost;
  if (sc.aBoost) act('p1').boosts.atk = act('p1').boosts.spa = sc.aBoost;
  if (sc.dhpAbs) act('p2').sethp(sc.dhpAbs);
  if (sc.ahpAbs) act('p1').sethp(sc.ahpAbs);
  b.sample = (a) => a[a.length - 1];
  const KO = {}; for (const m of [...sc.a, ...sc.d]) if (m.item) KO[m.item[1].toLowerCase().replace(/[^a-z]/g, '')] = m.item[0];
  const bs = (m) => ['atk', 'def', 'spa', 'spd', 'spe'].filter((k) => m.boosts[k]).map((k) => k + m.boosts[k]).join(',') || '-';
  const info = (A0, D0) => ({ aIt: KO[A0.item] || A0.item || '-', dIt: KO[D0.item] || D0.item || '-', aB: A0.isActive && A0.hp ? bs(A0) : '.', dB: D0.isActive && D0.hp ? bs(D0) : '.', dSt: D0.hp ? D0.status || '-' : '.', aSt: A0.hp ? A0.status || '-' : '.', aFail: A0.isActive && A0.hp ? !!(A0.moveLastTurnResult === false) : '.' });
  const snap = () => ({ aMon: act('p1').species.name, dMon: act('p2').species.name, aHp: act('p1').hp, dHp: act('p2').hp, dMax: act('p2').maxhp, dSub: act('p2').volatiles.substitute?.hp ?? null, dIll: act('p2').illusion?.species.name ?? null, dSpa: act('p2').boosts.spa });
  const turns = [{ start: snap() }];
  try {
    for (const [ac, dc] of sc.plan) {
      const A0 = act('p1'), D0 = act('p2'), a0 = A0.hp, d0 = D0.hp, n0 = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      for (let g = 0; g < 4 && (b.p1.requestState === 'switch' || b.p2.requestState === 'switch'); g++)
        for (const s of ['p1', 'p2']) if (b[s].requestState === 'switch') b.choose(s, 'switch 2');
      turns.push({ aLost: a0 - A0.hp, dLost: d0 - D0.hp, ...snap(), ...info(A0, D0), log: b.log.slice(n0).filter((l) => KEEP.test(l)).map(fix) });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 160) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
