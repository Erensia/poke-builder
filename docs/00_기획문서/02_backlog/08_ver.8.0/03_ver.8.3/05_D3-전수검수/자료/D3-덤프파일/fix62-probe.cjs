// fix-62(E8-54) 프로브: 트집(Torment) 타이밍 (Showdown 965a535). 사용법: node fix62-probe.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-start|-end|cant|-fail|-damage|-notarget)\|/;
const SN = (moves) => set('Snorlax', 'Thick Fat', moves);
const FAST = set('Dragapult', 'Clear Body', ['Torment', 'Splash']);
function make() {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4]});
  b.setPlayer('p1', {name: 'p1', team: Teams.import([FAST, SN(['Splash'])].join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import([SN(['Body Slam', 'Splash']), SN(['Splash'])].join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const moves = (b) => JSON.stringify(b.p2.activeRequest?.active?.[0]?.moves?.map(m => m.id + ':' + (m.disabled ? 'X' : 'o')));
const pp = (b) => b.p2.active[0].moveSlots.find(m => m.id === 'bodyslam').pp;
const show = (b, n, label) => console.log(`${label}\n  로그: ` + b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ') + `\n  p2 몸통박치기 PP ${pp(b)}, 선택 가능: ${moves(b)}`);
const b = make();
// 턴 1: p2가 몸통박치기를 쓴다(직전 기술 기록). p1은 Splash.
let n = b.log.length; b.makeChoices('move 2', 'move 1'); show(b, n, 'T1 p2 몸통박치기(트집 없음)');
// 턴 2: p1(빠름)이 트집을 건다, p2는 이미 고른 몸통박치기를 다시 쓴다.
n = b.log.length; b.makeChoices('move 1', 'move 1'); show(b, n, 'T2 같은 턴 트집 + p2 몸통박치기 재사용');
// 턴 3: p2가 몸통박치기를 다시 고르려 한다(트집 이후 턴 선택 가능 여부)
console.log('T3 선택 가능:', moves(b));
try { b.makeChoices('move 2', 'move 1'); console.log('T3 몸통박치기 선택 → 성공?'); } catch (e) { console.log('T3 몸통박치기 선택 → 거부(' + String(e.message).slice(0, 40) + ')'); }
n = b.log.length; b.makeChoices('move 2', 'move 2'); show(b, n, 'T3 p2 Splash(다른 기술)');
