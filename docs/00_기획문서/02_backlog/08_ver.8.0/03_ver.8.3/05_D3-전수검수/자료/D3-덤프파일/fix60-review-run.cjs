// fix-60 검수 실행: 사용 조건·여왕의위엄·사이코필드 실패, 행동금지류의 PP (Showdown 965a535, gen9customgame)
// 사용법: node fix60-review-run.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item, extra = '') => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${extra}${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-status|-curestatus|-fail|cant|-activate|-start|-end|-notarget|-fieldstart|-hint)\|/;
const BENCH = set('Snorlax', 'Thick Fat', ['Splash']);
function make(p1, p2, seed = [1, 2, 3, 4]) {
  const b = new Battle({formatid: 'gen9customgame', seed});
  b.setPlayer('p1', {name: 'p1', team: Teams.import([p1, BENCH].join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import([p2, BENCH].join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const pps = (b) => b.p2.active[0].moveSlots.map(m => `${m.id}:${m.pp}`).join(' ');
// pre: 준비 턴 선택 목록 [[c1,c2],...], prep: 상태 조작, last: 관찰 턴 선택
function run(label, p1, p2, {pre = [], prep, last = ['move 1', 'move 1'], seed} = {}) {
  const b = make(p1, p2, seed);
  for (const [c1, c2] of pre) b.makeChoices(c1, c2);
  prep?.(b);
  const before = pps(b); const n = b.log.length;
  b.makeChoices(...last);
  console.log(`--- ${label}\n  로그: ` + b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ') +
    `\n  p2 PP ${before}  →  ${pps(b)}`);
}
const FAST = (moves, ab = 'Volt Absorb', item) => set('Jolteon', ab, moves, item);
const SLOW = (moves, ab = 'Thick Fat', item) => set('Snorlax', ab, moves, item);

// A. 사용 조건 실패(엔진 usageCondition) — PP가 깎이는지
run('U1 속이기(첫 턴 아님)', FAST(['Splash']), SLOW(['Fake Out', 'Splash']), {pre: [['move 1', 'move 2']]});
run('U2 아이언롤러(필드 없음)', FAST(['Splash']), SLOW(['Steel Roller']));
run('U3 기습(상대 변화기)', FAST(['Splash']), SLOW(['Sucker Punch']));
run('U4 폴터가이스트(상대 도구 없음)', FAST(['Splash']), SLOW(['Poltergeist']));
run('U5 토해내기(비축 0)', FAST(['Splash']), SLOW(['Spit Up']));
run('U6 비장의무기(미사용 기술 있음)', FAST(['Splash']), SLOW(['Last Resort', 'Splash']));
run('U7 코골기(깨어 있음)', FAST(['Splash']), SLOW(['Snore']));
// B. 여왕의위엄·사이코필드
run('U8 여왕의위엄 + 전광석화', set('Tsareena', 'Queenly Majesty', ['Splash']), SLOW(['Quick Attack']));
run('U9 사이코필드 + 전광석화', set('Indeedee', 'Psychic Surge', ['Splash']), SLOW(['Quick Attack']));
// C. 행동금지류(같은 턴에 빠른 쪽이 건다)
run('U10 도발(같은 턴) → 칼춤', FAST(['Taunt']), SLOW(['Swords Dance']));
run('U11 사슬묶기(같은 턴) → 몸통박치기', FAST(['Disable', 'Splash']), SLOW(['Body Slam']), {pre: [['move 2', 'move 1']]});
run('U12 봉인(같은 턴) → 몸통박치기', FAST(['Imprison', 'Body Slam']), SLOW(['Body Slam', 'Splash']));
run('U13 회복봉인(같은 턴) → HP회복', FAST(['Heal Block']), SLOW(['Recover']), {prep: b => { b.p2.active[0].sethp(100); }});
run('U14 지옥찌르기(같은 턴) → 하이퍼보이스', FAST(['Throat Chop']), SLOW(['Hyper Voice']));
run('U15 중력(같은 턴) → 무릎차기', FAST(['Gravity', 'Splash']), SLOW(['High Jump Kick', 'Splash']), );
run('U16 트집(같은 턴) → 같은 기술 재사용', FAST(['Torment', 'Splash']), SLOW(['Body Slam']), {pre: [['move 2', 'move 1']]});
run('U17 앙코르(같은 턴, 다른 기술 선택)', FAST(['Encore', 'Splash']), SLOW(['Body Slam', 'Swords Dance']), {pre: [['move 2', 'move 1']], last: ['move 1', 'move 2']});
// D. 상태이상
run('U18 얼음', FAST(['Splash']), SLOW(['Body Slam']), {prep: b => { b.p2.active[0].setStatus('frz'); }, seed: [5, 6, 7, 8]});
run('U19 잠듦 + 코골기', FAST(['Splash']), SLOW(['Snore']), {prep: b => { b.p2.active[0].setStatus('slp'); b.p2.active[0].statusState.time = 3; }});
run('U20 잠듦 + 아이언롤러(E8-53)', FAST(['Splash']), SLOW(['Steel Roller']), {prep: b => { b.p2.active[0].setStatus('slp'); b.p2.active[0].statusState.time = 3; }});
run('U21 반동 턴 + 프레셔', set('Jolteon', 'Pressure', ['Splash']), SLOW(['Hyper Beam']), {pre: [['move 1', 'move 1']]});
