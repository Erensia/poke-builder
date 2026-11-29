// fix-60 프로브: 행동하지 못한 턴·실패한 턴의 PP 소모 (Showdown 965a535). 사용법: node fix60-probe.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item, extra = '') => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${extra}${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-status|-curestatus|-fail|cant|-activate|-start|-end|-damage|faint|-enditem|-notarget)\|/;
const SN = (moves, ab = 'Thick Fat', item, extra) => set('Snorlax', ab, moves, item, extra);
const BENCH = SN(['Splash']);
function make(p1, p2, seed = [1, 2, 3, 4]) {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed});
  b.setPlayer('p1', {name: 'p1', team: Teams.import([p1, BENCH].join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import([p2, BENCH].join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const pp = (b, id = 'bodyslam') => b.p2.active[0].moveSlots.find(m => m.id === id)?.pp;
function run(label, p1, p2, prep, c1 = 'move 1', c2 = 'move 1', {seeds = [[1, 2, 3, 4]], pred} = {}) {
  for (const seed of seeds) {
    const b = make(p1, p2, seed); prep?.(b);
    const before = pp(b); const n = b.log.length;
    b.makeChoices(c1, c2);
    if (pred && !pred(b)) continue;
    console.log(`--- ${label}\n  로그: ` + b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ') + `\n  p2 bodyslam PP ${before} → ${pp(b)}`);
    return;
  }
  console.log(`--- ${label}: 해당 장면 없음`);
}
const ATK = SN(['Splash', 'Fake Out', 'Taunt', 'Hyper Beam']);
const TGT = SN(['Body Slam', 'Splash', 'Hyper Beam']);
const many = Array.from({length: 300}, (_, i) => [i + 1, i + 2, i + 3, i + 4]);
run('G8 프레셔 상대 + 정상 사용', SN(['Splash'], 'Pressure'), TGT);
run('G9 프레셔 상대 + 잠듦', SN(['Splash'], 'Pressure'), TGT, (b) => { b.p2.active[0].setStatus('slp'); });
run('G10 헤롱헤롱 행동불능', SN(['Splash']), TGT, (b) => { b.p2.active[0].addVolatile('attract', b.p1.active[0]); }, 'move 1', 'move 1', {seeds: many, pred: b => b.log.some(l => /^\|cant\|p2a.*Attract/i.test(l))});
