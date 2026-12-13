// fix-68 검수 — Showdown 965a535 로그 대조(방진·가루·매직미러·분노가루·방어·대타·풀 타입 매직미러)
const { Battle, Teams } = require(process.argv[2] + '/dist/sim');
const set = (sp, ab, moves) => `${sp}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => '- ' + m).join('\n')}`;
const FILL = set('Snorlax', 'Gluttony', ['Sleep Talk']);
function run(id, A, D, plan, prep) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([A, FILL].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([D, FILL].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomChance = () => true;
  prep?.(b);
  const out = [];
  for (const [c1, c2] of plan) {
    const n0 = b.log.length; b.makeChoices(c1, c2);
    out.push(b.log.slice(n0).filter((l) => /^\|(move|-immune|-fail|-activate|-status|-start|-singleturn|-unboost|-miss|-damage|-sethp|-curestatus|cant)/.test(l)).join('  '));
  }
  const p1 = b.p1.active[0], p2 = b.p2.active[0];
  console.log(`## ${id}\n  ${out.join('\n  ')}\n  => p1 ${p1.status || '-'} [${p1.getTypes()}] / p2 ${p2.status || '-'} [${p2.getTypes()}] spe ${p2.boosts.spe}`);
}
const SN = (ab, mv) => set('Snorlax', ab, mv);
run('P1 수면가루 vs 방진', set('Garchomp', 'Rough Skin', ['Sleep Powder']), SN('Overcoat', ['Sleep Talk']), [['move 1', 'move 1']]);
run('P3 마법가루 vs 방진', set('Garchomp', 'Rough Skin', ['Magic Powder']), SN('Overcoat', ['Sleep Talk']), [['move 1', 'move 1']]);
run('P3c 마법가루 vs 대조', set('Garchomp', 'Rough Skin', ['Magic Powder']), SN('Gluttony', ['Sleep Talk']), [['move 1', 'move 1']]);
run('P4 방진 사용자 수면가루 → 매직미러', SN('Overcoat', ['Sleep Powder']), set('Espeon', 'Magic Bounce', ['Sleep Talk']), [['move 1', 'move 1']]);
run('P5 풀 타입 + 방진', set('Garchomp', 'Rough Skin', ['Sleep Powder']), SN('Overcoat', ['Sleep Talk']), [['move 1', 'move 1']], (b) => b.p2.active[0].setType('Grass'));
run('P5b 풀 타입 + 방진, 틀깨기', set('Garchomp', 'Mold Breaker', ['Sleep Powder']), SN('Overcoat', ['Sleep Talk']), [['move 1', 'move 1']], (b) => b.p2.active[0].setType('Grass'));
run('P6 분노가루 vs 방진', set('Garchomp', 'Rough Skin', ['Rage Powder']), SN('Overcoat', ['Sleep Talk']), [['move 1', 'move 1']]);
run('P6b 분노가루 vs 풀(라플레시아)', set('Garchomp', 'Rough Skin', ['Rage Powder']), set('Vileplume', 'Chlorophyll', ['Sleep Talk']), [['move 1', 'move 1']]);
run('P7 방진 + 방어', set('Garchomp', 'Rough Skin', ['Sleep Powder']), SN('Overcoat', ['Protect']), [['move 1', 'move 1']]);
run('P8 방진 + 대타', set('Garchomp', 'Rough Skin', ['Sleep Powder']), SN('Overcoat', ['Substitute']), [['move 1', 'move 1'], ['move 1', 'move 1']]);
run('P8c 풀 + 대타', set('Garchomp', 'Rough Skin', ['Sleep Powder']), set('Vileplume', 'Chlorophyll', ['Substitute']), [['move 1', 'move 1'], ['move 1', 'move 1']]);
run('P11 풀 타입 매직미러 ← 수면가루', set('Garchomp', 'Rough Skin', ['Sleep Powder']), set('Espeon', 'Magic Bounce', ['Sleep Talk']), [['move 1', 'move 1']], (b) => b.p2.active[0].setType('Grass'));
run('P12 짓궂은마음 수면가루 → 악 + 방진', set('Whimsicott', 'Prankster', ['Sleep Powder']), SN('Overcoat', ['Sleep Talk']), [['move 1', 'move 1']], (b) => b.p2.active[0].setType('Dark'));
// 포자: 방진 공격자 — 시드 40개
let hit = { 방진: 0, 대조: 0 };
for (const [n, ab] of [['방진', 'Overcoat'], ['대조', 'Gluttony']]) for (let s = 1; s <= 40; s++) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [s, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([SN(ab, ['Iron Head']), FILL].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([set('Vileplume', 'Effect Spore', ['Sleep Talk']), FILL].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.makeChoices('move 1', 'move 1'); if (b.p1.active[0].status) hit[n]++;
}
console.log('## P9 포자 40시드 — 상태 이상 걸린 횟수', JSON.stringify(hit));
