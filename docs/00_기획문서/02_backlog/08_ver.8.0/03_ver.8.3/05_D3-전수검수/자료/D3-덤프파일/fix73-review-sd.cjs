// node fx73-sd.cjs <빌드폴더> — Showdown 쪽
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(process.env.SCEN || './fx73-scen.cjs');
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const cmd = (c) => c === 's' ? 'switch 2' : typeof c === 'number' ? 'move ' + (c + 1) : 'move ' + (c.m + 1) + (c.mega ? ' mega' : '');
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  if (sc.sun) b.field.setWeather('sunnyday', b.p1.active[0]);
  if (sc.aHp) b.p1.active[0].sethp(sc.aHp);
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const L0 = b.log.length;
      b.makeChoices(cmd(ac), cmd(dc));
      const A = b.p1.active[0], D = b.p2.active[0];
      const lines = b.log.slice(L0).filter((l) => /Solar Power|-weather|faint\||-ability|-endability|detailschange|-status|\|-damage\|/.test(l)).map((l) => l.replace(/\|\[of\][^|]*/, ''));
      turns.push({ a: `${A.species.name}(${A.getAbility().name}) ${A.hp}/${A.maxhp}`, d: `${D.species.name}(${D.getAbility().name}) ${D.hp}/${D.maxhp}`, w: b.field.weather || '-', lines });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 120) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
