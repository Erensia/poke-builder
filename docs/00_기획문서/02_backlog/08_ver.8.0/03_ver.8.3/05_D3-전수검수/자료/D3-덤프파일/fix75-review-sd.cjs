// fix-75 검수 — Showdown 965a535 실행(node fix75-review-sd.cjs <빌드 폴더>). 난수 최대·확률 이벤트 참(e8a6-sd와 같은 덮어쓰기).
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(process.env.SCEN || './fix75-review-scen.cjs');
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A0 = b.p1.active[0], D0 = b.p2.active[0];
  if (sc.aHp) A0.sethp(sc.aHp === 'half' ? Math.floor(A0.maxhp / 2) : sc.aHp);
  if (sc.dAtk) D0.boosts.atk = sc.dAtk;
  const turns = [];
  for (const [ac, dc] of sc.plan) {
    const A = b.p1.active[0], D = b.p2.active[0];
    const a0 = A.hp, mark = b.log.length;
    b.p1.choose('move ' + (ac + 1)); b.p2.choose('move ' + (dc + 1));
    if (sc.aHealBlock && !A.volatiles.healblock) A.addVolatile('healblock');
    b.commitChoices();
    const lines = b.log.slice(mark).filter((l) => /^\|(move|-heal|-damage|-fail|cant|-boost|-unboost|-activate|faint|-ability|-start|-immune|-miss)\|/.test(l) && !/\/100( |$|\|)/.test(l));
    turns.push({ aHp0: a0, aHp: A.hp, aLost: a0 - A.hp, aFnt: A.fainted || A.hp === 0, dAtk: D.boosts.atk, aAtk: A.boosts.atk, log: lines });
  }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res, null, 1));
