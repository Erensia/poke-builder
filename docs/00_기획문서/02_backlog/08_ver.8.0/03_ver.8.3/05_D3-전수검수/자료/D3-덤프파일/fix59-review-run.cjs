// fix-59 검수: Showdown 965a535 — 대상 없음 + 행동방해 판정 순서 보강 장면
// node fix59-review-run.cjs [formatid]   (pokemon-showdown 965a535을 /home/claude/ps 에 빌드)
const {Battle} = require('/home/claude/ps/dist/sim/battle.js');
const FMT = process.argv[2] || 'gen9customgame';
const P = (species, moves, x = {}) => ({name: x.name || species, species, moves, ability: x.ability || 'noability', item: x.item || '', evs: {hp: 84, atk: 84, def: 84, spa: 84, spd: 84, spe: 84}, level: 50, ...x});
const lax = (n, moves = ['tackle'], x = {}) => P('Snorlax', moves, {name: n, ...x});
const st = x => x ? `${x.side.id}:${x.name}(${x.species.name}) ${x.hp}/${x.maxhp}${x.fainted ? ' FNT' : ''} status=${x.status || '-'}${x.statusState?.time !== undefined ? '(' + x.statusState.time + ')' : ''} vol=[${Object.keys(x.volatiles)}] types=${x.getTypes().join('/')} last=${x.lastMove?.id || '-'} pp=${x.moveSlots.map(m => m.pp).join(',')}` : '-';
function run(title, {p1Spare1 = {}, p2, pre = () => {}}) {
  const b = new Battle({formatid: FMT, seed: [1, 2, 3, 4]});
  b.setPlayer('p1', {team: [lax('A'), lax('Spare1', ['tackle'], p1Spare1), lax('C')]}); b.setPlayer('p2', {team: p2});
  b.makeChoices('default', 'default');
  b.p1.addSideCondition('stealthrock', b.p2.active[0]); b.p1.pokemon[1].hp = 1; pre(b);
  const start = b.log.length;
  try { b.makeChoices('switch 2', 'move 1'); } catch (e) { console.log('  !choice error', e.message); }
  console.log('\n=== ' + title);
  for (const l of b.log.slice(start)) if (!/^\|(t:|split|upkeep|)\|/.test(l) && l !== '|' && !l.startsWith('|request') && !l.startsWith('|-hint')) console.log('  ' + l);
  console.log('  >> ' + st(b.p2.active[0]));
}
console.log('# format', FMT);
// 1. 쓰러진 대상이 여왕의위엄 — 우선도 기술
run('QM: fainted Spare1 Queenly Majesty, p2 Extreme Speed', {p1Spare1: {ability: 'queenlymajesty'}, p2: [P('Arcanine', ['extremespeed'])]});
run('AT: fainted Spare1 Armor Tail, p2 Quick Attack', {p1Spare1: {ability: 'armortail'}, p2: [P('Arcanine', ['quickattack'])]});
// 2. 사이코필드 + 우선도 기술
run('PSY: psychic terrain, p2 Quick Attack', {p2: [P('Arcanine', ['quickattack'])], pre: b => b.field.setTerrain('psychicterrain', b.p2.active[0])});
// 3. 쓰러진 대상이 습기 + 잠듦 사용자 대폭발 / 깨어 있는 사용자
run('DAMP: fainted Spare1 Damp, p2 Explosion', {p1Spare1: {ability: 'damp'}, p2: [P('Mew', ['explosion']), P('Mew', ['splash'], {name: 'Mew2'})]});
run('DAMP+SLP: fainted Spare1 Damp, p2 asleep(3) Explosion', {p1Spare1: {ability: 'damp'}, p2: [P('Mew', ['explosion']), P('Mew', ['splash'], {name: 'Mew2'})], pre: b => { b.p2.active[0].setStatus('slp'); b.p2.active[0].statusState.time = 3; }});
// 4. 아이언롤러(필드 없음) + 잠듦
run('STEELROLLER no terrain, p2 asleep(3)', {p2: [P('Mew', ['steelroller'])], pre: b => { b.p2.active[0].setStatus('slp'); b.p2.active[0].statusState.time = 3; }});
run('STEELROLLER no terrain, awake', {p2: [P('Mew', ['steelroller'])]});
// 5. 폴터가이스트·토해내기·비장의무기 + 잠듦
run('POLTERGEIST, p2 asleep(3)', {p2: [P('Mew', ['poltergeist'])], pre: b => { b.p2.active[0].setStatus('slp'); b.p2.active[0].statusState.time = 3; }});
run('SPITUP 0 stock, awake', {p2: [P('Mew', ['spitup'])]});
// 6. 배틀스위치 — 실드폼 섀도볼
run('STANCE: Aegislash Shadow Ball', {p2: [P('Aegislash', ['shadowball'], {ability: 'stancechange'})]});
// 7. 변환자재
run('PROTEAN: Greninja Body Slam', {p2: [P('Greninja', ['bodyslam'], {ability: 'protean'})]});
// 8. 구애스카프 + 혼란 자해 없는 혼란
run('CHOICE+CONF: scarf, confused', {p2: [P('Mew', ['bodyslam', 'splash'], {item: 'choicescarf'})], pre: b => { b.p2.active[0].addVolatile('confusion'); b.p2.active[0].volatiles.confusion.time = 4; }});
// 9. 메트로놈 도구 카운터
run('METRONOME item', {p2: [P('Mew', ['bodyslam'], {item: 'metronome'})]});
