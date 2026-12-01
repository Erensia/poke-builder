// fix-78 Showdown 실행기 — node fix78-review-sd.cjs <빌드폴더> ; SCEN=장면 파일. stdout JSON {fp, res}
const PS = process.argv[2];
const { Battle, Teams, Dex } = require(PS + '/dist/sim');
const { S } = require(process.env.SCEN);
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const fp = {};
for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) for (const mv of m.moves) {
  const x = Dex.moves.get(mv[1]); fp[mv[0]] = x.exists ? { type: x.type, power: x.basePower, acc: x.accuracy, pri: x.priority, cat: x.category } : { missing: mv[1] };
}
const vol = (p) => Object.keys(p.volatiles).filter((v) => !['mustrecharge'].includes(v)).sort();
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A0 = b.p1.active[0], D0 = b.p2.active[0];
  if (sc.dhp) D0.sethp(Math.floor(D0.maxhp * sc.dhp));
  if (sc.dhpAbs) D0.sethp(sc.dhpAbs);
  if (sc.ahpAbs) A0.sethp(sc.ahpAbs);
  for (const v of sc.dvol || []) D0.addVolatile(v);
  for (const v of sc.avol || []) A0.addVolatile(v);
  for (const [i, pp] of Object.entries(sc.dpp || {})) D0.moveSlots[i].pp = pp;
  for (const [i, pp] of Object.entries(sc.app || {})) A0.moveSlots[i].pp = pp;
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const A = b.p1.active[0], D = b.p2.active[0];
      const a0 = A.hp, d0 = D.hp, L = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      const A2 = b.p1.active[0], D2 = b.p2.active[0];
      turns.push({ aLost: a0 - A.hp, dLost: d0 - D.hp, aHp: A.hp, dHp: D.hp, aFainted: A.fainted || A.hp === 0, aItem: A.item || null, dItem: D.item || null, dStatus: D.status || null,
        aVol: vol(A), dVol: vol(D), aPP: A.moveSlots.map((s) => s.pp), dPP: D.moveSlots.map((s) => s.pp), dSub: D.volatiles.substitute ? D.volatiles.substitute.hp : null,
        winner: b.winner || null, forceSwitchA: !!(b.p1.activeRequest && b.p1.activeRequest.forceSwitch),
        log: b.log.slice(L).filter((l) => /-enditem|-item\||-damage|-heal|-activate|-end\||-start|-fail|cant|faint|-immune/.test(l)).join(' ; ') });
      if (b.ended) break;
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 120) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify({ fp, res }));
