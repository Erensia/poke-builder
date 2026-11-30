// 로킥(=Low Sweep) vs 안다리걸기(=Low Kick) 이름 혼동 확인 — Showdown 쪽. 사용: node fix65-lowkick-name-check-sd.cjs <출력 폴더>
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const set = (sp, ab, moves) => `${sp}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => '- ' + m).join('\n')}`;
for (const [mv, def, dab] of [['Low Kick', 'Snorlax', 'Thick Fat'], ['Low Sweep', 'Snorlax', 'Thick Fat'], ['Low Kick', 'Pikachu', 'Static'], ['Low Sweep', 'Pikachu', 'Static']]) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([set('Scizor', 'Swarm', [mv]), set('Snorlax', 'Thick Fat', ['Splash'])].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([set(def, dab, ['Splash']), set('Snorlax', 'Thick Fat', ['Splash'])].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const D = b.p2.active[0], hp0 = D.hp;
  b.makeChoices('move 1', 'move 1');
  console.log(mv.padEnd(10), '→', def, '피해', hp0 - D.hp);
}
