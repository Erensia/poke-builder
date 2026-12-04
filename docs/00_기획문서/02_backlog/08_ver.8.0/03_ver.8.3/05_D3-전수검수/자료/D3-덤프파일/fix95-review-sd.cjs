// fix-95 검수용 Showdown 실행기 — 턴마다 양측 HP 손실·상태이상·랭크·타입·특성·타오르는불꽃 + 관련 프로토콜 줄
// node fix95-review-sd.cjs <SD 빌드 폴더>  (SCEN=./fix95-review-scen.cjs, TBL=<자료/D3-검수자료>). randomChance 항상 참(급소 제외), 최대 난수.
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(require('path').resolve(process.env.SCEN || './fix95-review-scen.cjs'));
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const KEEP = /^\|(move|-status|-boost|-unboost|-damage|-heal|-activate|-fail|-immune|-miss|-ability|-start|-end|-sethp|-typechange|cant)\|/;
const ST = { par: 'paralysis', brn: 'burn', psn: 'poison', tox: 'toxic', slp: 'sleep', frz: 'freeze' };
const fix = (l) => l.replace(/p1a: [^|]+/g, 'A').replace(/p2a: [^|]+/g, 'D').replace(/\|\[still\]|\|\[miss\]/g, '');
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const act = (s) => b[s].active[0];
  if (sc.ahp) act('p1').sethp(Math.floor(act('p1').maxhp * sc.ahp));
  const bo = (p) => Object.fromEntries(Object.entries(p.boosts).filter(([k, v]) => v && k !== 'accuracy'));
  const snap = () => { const A = act('p1'), D = act('p2'); return { aHp: A.hp, aStatus: ST[A.status] || null, aBoosts: bo(A), aTypes: A.getTypes().join('/'), aAbility: A.ability, aFF: !!A.volatiles.flashfire, aSeeded: !!D.volatiles.leechseed || !!A.volatiles.leechseed, dHp: D.hp, dStatus: ST[D.status] || null }; };
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const A0 = act('p1'), D0 = act('p2'), a0 = A0.hp, d0 = D0.hp, n0 = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      turns.push({ aLost: a0 - A0.hp, dLost: d0 - D0.hp, ...snap(), log: b.log.slice(n0).filter((l) => KEEP.test(l)).map(fix) });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 160) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
