// fix-62 검수 실행: 트집 타이밍 추가 장면 (Showdown 965a535, gen9championsbssregmc). 사용법: node fix62-review-run.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves) => `${sp}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-start|-end|cant|-fail)\|/;
function make(p1, p2) {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4]});
  const bench = set('Snorlax', 'Thick Fat', ['Splash']);
  b.setPlayer('p1', {name: 'p1', team: Teams.import([p1, bench].join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import([p2, bench].join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const moves = (b) => b.p2.activeRequest?.active?.[0]?.moves?.map(m => m.id + ':' + (m.disabled ? 'X' : 'o')).join(' ');
const pp = (b) => b.p2.active[0].moveSlots.find(m => m.id === 'bodyslam')?.pp ?? '-';
const step = (b, label, c1, c2) => { const n = b.log.length; b.makeChoices(c1, c2);
  console.log(`${label}\n  로그: ${b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ')}\n  p2 몸통박치기 PP ${pp(b)}, 다음 턴 선택: ${moves(b)}`); };
// S1: 느린 쪽이 트집(p2가 먼저 몸통박치기) → 다음 턴부터 막힘
let b = make(set('Snorlax', 'Thick Fat', ['Torment', 'Splash']), set('Dragapult', 'Clear Body', ['Body Slam', 'Splash']));
step(b, 'S1-T1 p2 몸통박치기', 'move 2', 'move 1');
step(b, 'S1-T2 p1(느림) 트집, p2 먼저 몸통박치기', 'move 1', 'move 1');
// S2: 같은 턴 트집 직후 교체 후 복귀 — 교체로 트집 해제
b = make(set('Dragapult', 'Clear Body', ['Torment', 'Splash']), set('Snorlax', 'Thick Fat', ['Body Slam', 'Splash']));
step(b, 'S2-T1 p2 몸통박치기', 'move 2', 'move 1');
step(b, 'S2-T2 같은 턴 트집 + 몸통박치기', 'move 1', 'move 1');
step(b, 'S2-T3 p2 교체', 'move 2', 'switch 2');
step(b, 'S2-T4 p2 복귀', 'move 2', 'switch 2');
