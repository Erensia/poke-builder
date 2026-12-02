// node fix86-review-sd.cjs <SD 빌드> > sd.json — 하드프레스 BP(디버그 로그)·상대 잃은 HP
const { Battle, Teams } = require(process.argv[2] + '/dist/sim');
const { S } = require(process.env.SCEN || './fix86-review-scen.cjs');
const set = (m) => `${m.sp[1]}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4], debug: true });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(set).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(set).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  if (sc.dhpAbs) b.p2.active[0].sethp(sc.dhpAbs);
  if (sc.ahpAbs) b.p1.active[0].sethp(sc.ahpAbs);
  const D = b.p2.active[0], d0 = D.hp, max = D.maxhp;
  const from = b.log.length;
  b.makeChoices('move 1', 'move 1');
  const bpLine = b.log.slice(from).find((l) => l.includes('BP for') || l.includes('|debug|BP: '));
  res[sc.id] = { max, hp: d0, bp: bpLine ? Math.floor(Number(bpLine.match(/: ([\d.]+)$/)[1])) : null, aHp: b.p1.active[0].maxhp, dLost: d0 - b.p2.active[0].hp };
}
console.log(JSON.stringify(res));
