// fix-70 검수 — Showdown 부자유친 × 멀티스케일 실전투(메가캥카 누르기 → 망나뇽)
const { Battle, Teams } = require(process.argv[2] + '/dist/sim');
const set = (sp, ab, mv, item = '') => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\nLevel: 50\n- ${mv}`;
for (const ab of ['Multiscale', 'Inner Focus']) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(set('Kangaskhan', 'Scrappy', 'Body Slam', 'Kangaskhanite')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(set('Dragonite', ab, 'Sleep Talk')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.random = (n) => (n === 16 ? 7 : 99); b.randomChance = (n, d) => n >= d; // 난수 93%, 급소·부가효과 없음
  const hp0 = b.p2.active[0].hp, n0 = b.log.length;
  b.makeChoices('move 1 mega', 'move 1');
  const dmg = b.log.slice(n0).filter((l) => /^\|-damage\|p2a/.test(l)).map((l) => l.split('|')[3]);
  console.log(`${ab}: hp ${hp0} → ${dmg.join(' → ')} (atk=${b.p1.active[0].storedStats.atk}, def=${b.p2.active[0].storedStats.def})`);
}
