const { Battle, Teams } = require('/home/claude/sdb/dist/sim');
const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
b.setPlayer('p1', { name: 'p1', team: Teams.import(`Garchomp\nAbility: Rough Skin\nLevel: 50\n- Mud-Slap\n- Sleep Talk\n\nSnorlax\nAbility: Thick Fat\nLevel: 50\n- Sleep Talk`) });
b.setPlayer('p2', { name: 'p2', team: Teams.import(`Rotom-Heat @ Eject Button\nAbility: Levitate\nLevel: 50\n- Ingrain\n- Sleep Talk\n\nSnorlax\nAbility: Thick Fat\nLevel: 50\n- Sleep Talk`) });
if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
const R = () => b.p2.active[0];
const step = (c1, c2) => { const h = R().hp, n = R().species.name; const L = b.log.length; b.makeChoices(c1, c2); console.log(n, '→', R().species.name, 'lost', n === R().species.name ? h - R().hp : '-', 'req', b.requestState, b.log.slice(L).filter(l => /move\||-immune|-enditem|switch\|/.test(l)).join(' ')); };
step('move 2', 'move 1');           // 뿌리박기
step('move 1', 'move 2');           // 진흙뿌리기 → 탈출버튼
if (b.requestState === 'switch') { b.makeChoices('', 'switch 2'); console.log('ejected →', R().species.name); }
step('move 2', 'switch 2');         // 로토무 복귀
step('move 1', 'move 2');           // 진흙뿌리기 → 면역?
