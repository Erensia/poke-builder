// fix-58 검수 보강 2: 1타에 불꽃몸 화상 → 2타 피해(복숭아 유/무). Showdown 965a535.
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const BENCH = set('Blissey', 'Natural Cure', ['Splash']);
for (const item of ['Rawst Berry', 'Leftovers']) {
  const out = [];
  for (let sd = 1; sd <= 400 && out.length < 5; sd++) {
    const b = new Battle({formatid: 'gen9championsbssregmc', seed: [sd,sd+1,sd+2,sd+3]});
    b.setPlayer('p1', {name: 'p1', team: Teams.import([set('Snorlax','Thick Fat',['Double Kick'],item), BENCH].join('\n\n'))});
    b.setPlayer('p2', {name: 'p2', team: Teams.import([set('Snorlax','Flame Body',['Splash']), BENCH].join('\n\n'))});
    if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
    const n = b.log.length; b.makeChoices('move 1','move 1');
    const L = b.log.slice(n);
    const hp = []; let burnAfter = -1;
    for (const l of L) { const m = /^\|-damage\|p2a: Snorlax\|(\d+)\/235$/.exec(l); if (m) hp.push(+m[1]); if (/^\|-status\|p1a.*brn/.test(l) && burnAfter < 0) burnAfter = hp.length; }
    if (burnAfter === 1 && hp.length === 2) out.push(`seed ${sd}: 1타 ${235-hp[0]}, 2타 ${hp[0]-hp[1]}`);
  }
  console.log(item + ' — 1타 직후 화상: ' + out.join(' | '));
}
