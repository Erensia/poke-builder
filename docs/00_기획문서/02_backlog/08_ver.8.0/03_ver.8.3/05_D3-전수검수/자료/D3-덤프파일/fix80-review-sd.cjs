// Showdown 쪽 실행기 — node fix80-review-sd.cjs <빌드폴더> ; stdout = JSON {fp, res}
const PS = process.argv[2];
const { Battle, Teams, Dex } = require(PS + '/dist/sim');
const { S } = require(process.env.SCEN);
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const fp = {};
for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) for (const mv of m.moves) {
  const x = Dex.mod('champions').moves.get(mv[1]);
  fp[mv[0]] = x.exists ? { type: x.type, power: x.basePower, acc: x.accuracy, pri: x.priority, cat: x.category } : { missing: mv[1] };
}
const pp = (p) => { const s = p.moveSlots.find((m) => m.id === 'belch'); return s ? s.pp : null; };
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  if (sc.a[0].half) b.p1.active[0].sethp(Math.floor(b.p1.active[0].maxhp / 2));
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const A = b.p1.active[0], D = b.p2.active[0];
      const a0 = A.hp, d0 = D.hp, an = A.species.name, dn = D.species.name, p0 = pp(A);
      const c1 = typeof ac === 'number' ? 'move ' + (ac + 1) : ac === 's' ? 'switch 2' : 'move ' + (+ac.slice(1) + 1) + ' mega';
      const c2 = dc === 's1' ? 'switch 2' : 'move ' + (dc + 1);
      const L = b.log.length;
      b.makeChoices(c1, c2);
      const A2 = b.p1.active[0], D2 = b.p2.active[0];
      turns.push({ a: A2.species.name, dLost: dn === D2.species.name ? d0 - D2.hp : null, aLost: an === A2.species.name ? a0 - A2.hp : null, aItem: A2.item || null, dItem: D2.item || null, aPp: an === A2.species.name && p0 !== null ? p0 - pp(A2) : null, aAte: !!A2.ateBerry, dAte: !!D2.ateBerry, aStatus: A2.status || null, aDef: A2.boosts.def,
        log: b.log.slice(L).filter((l) => /\|move\||-fail|-enditem|-eat|-activate|-heal\||-mega|detailschange|-damage/.test(l)).map((l) => l.replace(/\|\[still\]|\|\[from\] [^|]*$/g, '')).join(' ; ').slice(0, 400) });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 100) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify({ fp, res }));
