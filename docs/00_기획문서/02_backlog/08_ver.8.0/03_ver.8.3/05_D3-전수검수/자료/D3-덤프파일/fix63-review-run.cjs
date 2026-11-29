// fix-63 검수 실행: 전광쌍격 (Showdown 965a535, gen9championsbssregmc, Lv50, 최대 난수·급소 없음). 사용법: node fix63-review-run.cjs <ps 폴더>
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\nLevel: 50\n${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-damage|-fail|-miss|-immune|-activate|-start|-end|cant|faint|switch|-heal|-boost|-ability|-enditem)\|/;
function make(p1, p2, opt = {}) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  const bench = set('Snorlax', 'Thick Fat', ['Splash']);
  b.setPlayer('p1', { name: 'p1', team: Teams.import([p1, bench].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([p2, bench].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => (m === 100 && opt.miss) ? false : !(n === 1 && (m === 24 || m === 8 || m === 2 || m === 4 || m === 10));
  return b;
}
const A = (b) => b.p1.active[0], D = (b) => b.p2.active[0];
const ds = (b) => A(b).moveSlots.find(m => m.id === 'doubleshock');
function step(b, label, c1 = 'move 1', c2 = 'move 1') {
  const n = b.log.length, hp0 = D(b).hp;
  b.makeChoices(c1, c2);
  const a = A(b);
  console.log(`${label}\n  로그: ${b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ')}`
    + `\n  피해 ${hp0 - (D(b)?.hp ?? 0)}, p1 ${a.species.name} 타입 ${a.getTypes().join('/')}, 전광쌍격 PP ${ds(b)?.pp ?? '-'}`);
}
const PAW = (ab = 'Volt Absorb', moves = ['Double Shock', 'Splash'], item) => set('Pawmot', ab, moves, item);
const SNOR = (moves = ['Splash']) => set('Snorlax', 'Thick Fat', moves);
let b;
// ── A. 설계서 §1 재현
b = make(PAW(), SNOR()); step(b, 'A1 명중'); step(b, 'A7 둘째 사용(전기 없음)');
b = make(PAW('Iron Fist'), SNOR()); step(b, 'A1b 철주먹');
b = make(PAW(), SNOR(), { miss: true }); step(b, 'A2 빗나감');
b = make(PAW(), set('Garchomp', 'Rough Skin', ['Splash'])); step(b, 'A3 땅 타입 무효');
b = make(PAW(), SNOR(['Protect'])); step(b, 'A4 방어');
b = make(PAW(), SNOR()); D(b).addVolatile('substitute'); step(b, 'A5 대타를 때림(대타를 미리 세움)');
b = make(set('Jolteon', 'Volt Absorb', ['Double Shock', 'Splash']), SNOR()); step(b, 'A6 순수 전기');
// ── B1. PP: 실패 때도 차감되는가, 프레셔 추가 차감
b = make(PAW(), SNOR()); step(b, 'B1 1회'); step(b, 'B1 2회(실패)'); step(b, 'B1 3회(실패)');
b = make(PAW(), set('Dusclops', 'Pressure', ['Splash'])); step(b, 'B1p 프레셔 1회'); step(b, 'B1p 프레셔 2회(실패)');
// ── B2. "맞았다"의 범위
b = make(PAW(), SNOR()); D(b).sethp(1); step(b, 'B2a 일격 기절');
b = make(PAW(), set('Garchomp', 'Rough Skin', ['Splash'])); step(b, 'B2b-ctl (참고) 한카리아스는 땅이라 무효');
b = make(PAW(), set('Druddigon', 'Rough Skin', ['Splash'])); A(b).sethp(1); step(b, 'B2b 까칠한피부로 사용자 기절');
b = make(PAW(), set('Pikachu', 'Static', ['Splash'])); step(b, 'B2c 정전기 상대');
b = make(PAW(), set('Golisopod', 'Emergency Exit', ['Splash'])); step(b, 'B2d 위기회피(교체 발생)', 'move 1', 'move 1');
b = make(PAW(), set('Mimikyu', 'Disguise', ['Splash'])); step(b, 'B2e 탈 (피해 0)');
b = make(PAW(), set('Snorlax', 'Thick Fat', ['Splash'], 'Focus Sash')); D(b).sethp(D(b).maxhp); step(b, 'B2f 기합의띠 버팀');
b = make(PAW(), set('Weavile', 'Pressure', ['Fake Out', 'Splash'])); step(b, 'B2g 풀죽음(사용자 못 움직임)');
b = make(PAW(), SNOR()); A(b).trySetStatus('slp'); console.log('  (B2h 상태)', A(b).status); step(b, 'B2h 잠듦으로 못 움직임 (전기는 마비 면역이라 잠듦으로 대체)');
// ── B3. 흡수·방어측 무효 특성
for (const [sp, ab] of [['Lanturn', 'Volt Absorb'], ['Raichu', 'Lightning Rod'], ['Electivire', 'Motor Drive'], ['Shedinja', 'Wonder Guard']])
  { b = make(PAW(), set(sp, ab, ['Splash'])); step(b, `B3 ${sp} ${ab}`); }
// ── B4. 무타입(???) 방어 상성
b = make(set('Jolteon', 'Volt Absorb', ['Double Shock', 'Splash']), SNOR(['Splash', 'Earthquake']));
step(b, 'B4 졸트 무타입화');
{ const j = A(b); const eff = (t) => `${t}:${j.runEffectiveness(b.dex.getActiveMove(t === 'Ground' ? 'earthquake' : t === 'Fighting' ? 'closecombat' : 'thunderbolt'))}/${j.runImmunity(b.dex.getActiveMove(t === 'Ground' ? 'earthquake' : t === 'Fighting' ? 'closecombat' : 'thunderbolt')) ? '면역아님' : '면역'}`;
  console.log('  ??? 방어 상성(log2):', ['Ground', 'Fighting', 'Electric'].map(eff).join(' '), '| 자속 여부 getTypes:', j.getTypes()); }
step(b, 'B4 무타입 졸트가 지진 맞음', 'move 2', 'move 2');
// ── B5. 타입 복원: 교체 후 복귀
b = make(PAW(), SNOR()); step(b, 'B5 명중'); step(b, 'B5 교체', 'switch 2', 'move 1'); step(b, 'B5 복귀', 'switch 2', 'move 1'); step(b, 'B5 복귀 후 다시 사용');
// ── B6. 실패(-fail, onTryMove null) 다음 턴 분함의발구르기 2배 여부(moveLastTurnResult === false 판정)
b = make(PAW('Volt Absorb', ['Double Shock', 'Stomping Tantrum']), SNOR()); step(b, 'B6 명중'); step(b, 'B6 실패'); step(b, 'B6 다음 턴 분함의발구르기', 'move 2');
b = make(PAW('Volt Absorb', ['Double Shock', 'Stomping Tantrum']), SNOR()); step(b, 'B6c 기준: 분함의발구르기(직전 성공 없음)', 'move 2');
b = make(PAW('Volt Absorb', ['Double Shock', 'Stomping Tantrum']), SNOR(), { miss: true }); step(b, 'B6m 빗나감'); b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2 || m === 4 || m === 10)); step(b, 'B6m 다음 턴 분함의발구르기', 'move 2');
// ── B7. 정전기 반응 시점: 타입 소실 뒤라 전기 면역 없이 마비되는가 (정전기 30% 강제 성공)
b = make(PAW(), set('Pikachu', 'Static', ['Splash'])); { const rc = b.randomChance; b.randomChance = (n, m) => (n === 3 && m === 10) ? true : rc(n, m); }
step(b, 'B7 정전기 강제 발동'); console.log('  p1 상태:', A(b).status || '없음');
b = make(set('Pawmot', 'Volt Absorb', ['Thunder Punch', 'Splash']), set('Pikachu', 'Static', ['Splash'])); { const rc = b.randomChance; b.randomChance = (n, m) => (n === 3 && m === 10) ? true : rc(n, m); }
step(b, 'B7c 대조: 번개펀치(타입 유지) + 정전기'); console.log('  p1 상태:', A(b).status || '없음');
