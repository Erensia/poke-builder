// fix-59 프로브: 먼저 움직인 상대(p1)가 반동으로 쓰러진 턴, 느린 p2의 "대상 없음" 판정 순서 (Showdown 965a535)
// 사용법: node fix59-probe.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-status|-curestatus|-fail|-notarget|cant|-activate|-start|-end|-damage|faint|-enditem)\|/;
function make(p1, p2) {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4]});
  b.setPlayer('p1', {name: 'p1', team: Teams.import(p1.join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import(p2.join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const BENCH = set('Snorlax', 'Thick Fat', ['Splash']);
const KILLER = set('Dragapult', 'Clear Body', ['Brave Bird', 'Splash']); // 빠름, 반동으로 쓰러짐
const state = (b) => {
  const d = b.p2.active[0];
  return `hp=${d.hp} st=${d.status || '-'} slpTime=${d.statusState?.time ?? '-'} vol=${Object.keys(d.volatiles).join(',') || '-'} confTime=${d.volatiles.confusion?.time ?? '-'} choice=${d.volatiles.choicelock?.move ?? '-'} pp=${d.moveSlots.map(m => m.id + ':' + m.pp).join(',')} lastMove=${d.lastMove?.id ?? '-'}`;
};
function scene(label, p2set, prep, p2choice = 'move 1') {
  const b = make([KILLER, BENCH], [p2set, BENCH]);
  b.p1.active[0].hp = 1;
  prep?.(b);
  console.log(`--- ${label}\n  전 : ${state(b)}`);
  const n = b.log.length;
  b.makeChoices('move 1', p2choice);
  console.log('  로그: ' + b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / '));
  console.log(`  후 : ${state(b)}`);
}
const SN = (moves, item) => set('Snorlax', 'Thick Fat', moves, item);
scene('F0 기준: 느린 쪽 일반 기술(대상 없음)', SN(['Body Slam', 'Splash']));
scene('F1 잠듦 카운터', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].setStatus('slp'); });
scene('F2 혼란 카운터', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].addVolatile('confusion'); });
scene('F3 구애 밴드 고정', SN(['Body Slam', 'Splash'], 'Choice Band'));
scene('F4 마비(행동불능 25% 판정)', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].setStatus('par'); });
scene('F5 풀죽음', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].addVolatile('flinch'); });
scene('F6 PP 확인(기준과 동일 기대)', SN(['Body Slam', 'Splash']));
scene('F7 연속 사용 기록(lastMove)', SN(['Body Slam', 'Splash']));

// ── 보강: 잠듦 마지막 턴(깨어남), 마비 행동불능 시드 탐색, 혼란 자해 시드 탐색
function scan(label, p2set, prep, pred) {
  for (let sd = 1; sd <= 400; sd++) {
    const b = new Battle({formatid: 'gen9championsbssregmc', seed: [sd, sd + 1, sd + 2, sd + 3]});
    b.setPlayer('p1', {name: 'p1', team: Teams.import([KILLER, BENCH].join('\n\n'))});
    b.setPlayer('p2', {name: 'p2', team: Teams.import([p2set, BENCH].join('\n\n'))});
    if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
    b.p1.active[0].hp = 1; prep(b);
    const n = b.log.length; b.makeChoices('move 1', 'move 1');
    if (pred(b)) {
      console.log(`--- ${label} (seed ${sd})\n  로그: ` + b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ') + `\n  후 : ${state(b)}`);
      return;
    }
  }
  console.log(`--- ${label}: 해당 장면 없음`);
}
scan('F1b 잠듦 카운터 1 → 깨어남 뒤 대상 없음', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].setStatus('slp'); b.p2.active[0].statusState.time = 1; }, () => true);
scan('F4b 마비 행동불능(PP·lastMove 불변?)', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].setStatus('par'); }, (b) => b.log.some(l => /^\|cant\|p2a.*par/.test(l)));
scan('F2b 혼란 자해(PP·lastMove 불변?)', SN(['Body Slam', 'Splash']), (b) => { b.p2.active[0].addVolatile('confusion'); }, (b) => b.log.some(l => /^\|-activate\|p2a.*confusion/.test(l)) && b.log.some(l => /confusion/.test(l) && /-damage/.test(l)));
