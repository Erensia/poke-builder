const PS = process.argv[2];
const { Battle, Teams, Dex } = require(PS + '/dist/sim');
const sp = Dex.species.all().filter((s) => s.baseStats.hp > 40 && !s.isNonstandard && !s.forme && s.num > 0 && s.num < 1000).slice(0, 160);
const out = [];
for (const move of ['Draining Kiss', 'Giga Drain']) for (const s of sp) {
  try {
    const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
    b.setPlayer('p1', { name: 'a', team: Teams.import(`Garchomp\nAbility: Sand Veil\nLevel: 50\n- Sleep Talk\n- ${move}\n\nSnorlax\nLevel: 50\n- Sleep Talk`) });
    b.setPlayer('p2', { name: 'd', team: Teams.import(`${s.name}\nLevel: 50\n- Substitute\n- Sleep Talk\n\nSnorlax\nLevel: 50\n- Sleep Talk`) });
    if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
    b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
    b.makeChoices('move 1', 'move 1');
    const A = b.p1.active[0], D = b.p2.active[0];
    const sub0 = D.volatiles.substitute && D.volatiles.substitute.hp; if (!sub0) continue;
    A.sethp(Math.floor(A.maxhp / 2)); const a0 = A.hp;
    b.makeChoices('move 2', 'move 2');
    const sub1 = D.volatiles.substitute ? D.volatiles.substitute.hp : 0;
    const dmg = sub0 - sub1, heal = A.hp - a0; const [n, d] = move === 'Draining Kiss' ? [3, 4] : [1, 2];
    out.push({ move, sp: s.name, dmg, heal, round: Math.round(dmg * n / d), ceil: Math.ceil(dmg * n / d) });
  } catch (e) {}
}
const diff = out.filter((o) => o.round !== o.ceil);
console.log('n', out.length, 'ceil일치', out.filter((o) => o.heal === o.ceil).length, 'round일치', out.filter((o) => o.heal === o.round).length, 'round≠ceil 사례', diff.length);
console.log(JSON.stringify(diff.slice(0, 6)));
