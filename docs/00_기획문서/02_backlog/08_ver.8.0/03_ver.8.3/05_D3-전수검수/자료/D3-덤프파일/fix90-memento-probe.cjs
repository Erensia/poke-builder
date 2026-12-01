const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
function run(label, setup, dAbility = 'Greedy?') {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'a', team: Teams.import('Garchomp\nLevel: 50\n- Memento\n\nSnorlax\nLevel: 50\n- Sleep Talk') });
  b.setPlayer('p2', { name: 'd', team: Teams.import(`Snorlax\n${dAbility && dAbility !== 'Greedy?' ? 'Ability: ' + dAbility + '\n' : ''}Level: 50\n- Sleep Talk\n- Substitute\n\nSnorlax\nLevel: 50\n- Sleep Talk`) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A = b.p1.active[0], D = b.p2.active[0];
  setup(A, D);
  try { b.makeChoices('move 1', 'move 1'); } catch (e) { console.log(label, 'ERR', e.message.slice(0, 60)); return; }
  console.log(label.padEnd(26), 'A.fainted', A.fainted, 'A.hp', A.hp, 'D boosts', JSON.stringify({ atk: D.boosts.atk, spa: D.boosts.spa }));
}
run('일반', () => {});
run('상대 공격·특공 이미 −6', (A, D) => { D.boosts.atk = -6; D.boosts.spa = -6; });
run('상대 공격만 −6', (A, D) => { D.boosts.atk = -6; });
run('클리어바디 상대', () => {}, 'Clear Body');
run('거울갑옷 상대', () => {}, 'Mirror Armor');
run('방어 상대(대조)', () => {}, 'Greedy?');
// 막힘 유형(사용자가 먼저 기절하지 않는 경우)
function run2(label, dAb, dMove, field) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'a', team: Teams.import('Garchomp\nLevel: 50\n- Memento\n\nSnorlax\nLevel: 50\n- Sleep Talk') });
  b.setPlayer('p2', { name: 'd', team: Teams.import(`Snorlax\n${dAb ? 'Ability: ' + dAb + '\n' : ''}Level: 50\n- ${dMove}\n\nSnorlax\nLevel: 50\n- Sleep Talk`) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  if (field) b.field.setTerrain(field, b.p1.active[0]);
  const A = b.p1.active[0], D = b.p2.active[0];
  b.makeChoices('move 1', 'move 1');
  console.log(label.padEnd(20), 'A.fainted', A.fainted, 'D boosts', JSON.stringify({ atk: D.boosts.atk, spa: D.boosts.spa }));
}
run2('황금몸', 'Good as Gold', 'Sleep Talk');
run2('방어', null, 'Protect');
run2('대타', null, 'Substitute');
run2('미스트필드', null, 'Sleep Talk', 'mistyterrain');
run2('몸 안개(Mist)', null, 'Mist');
