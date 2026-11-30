const { Battle, Teams } = require('/home/claude/sdb/dist/sim');
const set = (s) => s;
for (const [sp, ab] of [['Rotom-Heat', 'Levitate'], ['Trevenant', 'Natural Cure']]) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(`Garchomp\nAbility: Rough Skin\nLevel: 50\n- Earthquake\n\nSnorlax\nAbility: Thick Fat\nLevel: 50\n- Sleep Talk`) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(`${sp}\nAbility: ${ab}\nLevel: 50\n- Ingrain\n- Sleep Talk\n\nSnorlax\nAbility: Thick Fat\nLevel: 50\n- Sleep Talk`) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.makeChoices('move 1', 'move 1');
  const ok = b.choose('p2', 'switch 2'); console.log(sp, 'switch after ingrain:', ok, JSON.stringify(b.p2.activeRequest?.active?.[0]?.trapped));
}
