// fix-61 검수 실행 (Showdown 965a535, gen9championsbssregmc). 사용법: node fix61-review-run.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const FMT = 'gen9championsbssregmc';
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-fail|cant|-activate|-hint|-notarget|-curestatus|-formechange|detailschange|-start|-end)\|/;
const SN = (moves, ab = 'Thick Fat', item) => set('Snorlax', ab, moves, item);
const JO = (moves, ab = 'Volt Absorb', item) => set('Jolteon', ab, moves, item);
function make(p1, p2) {
  const b = new Battle({formatid: FMT, seed: [1, 2, 3, 4]});
  b.setPlayer('p1', {name: 'p1', team: Teams.import([p1, SN(['Splash'])].join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import([p2, SN(['Splash'])].join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const id = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
function scene(label, p2, mv, {p1 = SN(['Splash']), prep, p1move = 'move 1', rc, pre = []} = {}) {
  const b = make(p1, p2);
  for (const [x, y] of pre) b.makeChoices(x, y);
  const P = b.p2.active[0];
  prep?.(b, P);
  if (!P.moveSlots.find(m => m.id === id(mv))) { console.log(label, '!! 기술 없음', mv); return; }
  if (rc) b.randomChance = rc;
  const slot = () => P.moveSlots.find(m => m.id === id(mv));
  const t0 = P.statusState?.time, c0 = P.volatiles.confusion?.time, pp0 = slot().pp, sp0 = P.species.name;
  const n = b.log.length;
  try { b.makeChoices(p1move, 'move 1'); } catch (e) { console.log(label.padEnd(36), '선택 오류:', e.message.slice(0, 80)); return; }
  console.log(`${label.padEnd(36)} | ` + b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ').slice(0, 170) +
    ` | 잠듦 ${t0 ?? '-'}→${P.statusState?.time ?? '-'} 혼란 ${c0 ?? '-'}→${P.volatiles.confusion?.time ?? '-'} PP ${pp0}→${slot().pp} 폼 ${sp0}→${P.species.name}`);
}
const SLP = (b, P) => { P.setStatus('slp'); P.statusState.time = 3; };
const PAR = (b, P) => { P.setStatus('par'); };
const CONF = (b, P) => { P.addVolatile('confusion'); P.volatiles.confusion.time = 3; };
const NO = () => false, YES = () => true;

console.log('### A. 설계서 §1 재실행(Steel Roller 이름 정정)');
for (const asl of [true, false]) {
  const pr = asl ? SLP : undefined, t = asl ? '잠듦' : '깸';
  scene(`A1 아이언롤러 ${t}`, SN(['Steel Roller', 'Splash']), 'Steel Roller', {prep: pr});
  scene(`A2 오로라베일 ${t}`, SN(['Aurora Veil', 'Splash']), 'Aurora Veil', {prep: pr});
  scene(`A3 폴터가이스트 ${t}`, SN(['Poltergeist', 'Splash']), 'Poltergeist', {prep: pr});
  scene(`A4 기습 ${t}`, SN(['Sucker Punch', 'Splash']), 'Sucker Punch', {prep: pr});
}
console.log('### B. 마비·혼란·풀죽음 + 게이트');
scene('B1 마비(행동불능) + 아이언롤러', SN(['Steel Roller', 'Splash']), 'Steel Roller', {prep: PAR, rc: YES});
scene('B2 마비(통과) + 아이언롤러', SN(['Steel Roller', 'Splash']), 'Steel Roller', {prep: PAR, rc: NO});
scene('B3 혼란(자해 없음) + 아이언롤러', SN(['Steel Roller', 'Splash']), 'Steel Roller', {prep: CONF, rc: NO});
scene('B4 혼란(자해) + 아이언롤러', SN(['Steel Roller', 'Splash']), 'Steel Roller', {prep: CONF, rc: YES});
scene('B5 풀죽음 + 아이언롤러', SN(['Steel Roller', 'Splash']), 'Steel Roller', {p1: JO(['Fake Out'])});
scene('B6 마비(행동불능) + 토해내기', SN(['Spit Up', 'Splash']), 'Spit Up', {prep: PAR, rc: YES});
scene('B7 혼란(자해 없음) + 대폭발(상대 습기)', SN(['Explosion', 'Splash']), 'Explosion', {p1: SN(['Splash'], 'Damp'), prep: CONF, rc: NO});
scene('B8 헤롱헤롱(막힘) + 아이언롤러', SN(['Steel Roller', 'Splash']), 'Steel Roller', {prep: (b, P) => { P.addVolatile('attract', b.p1.active[0]); }, rc: YES});
console.log('### C. 사이코필드 + 선제 게이트 기술 (TryHit vs onTry)');
const IND = (moves) => set('Indeedee', 'Psychic Surge', moves);
scene('C1 사이코필드 + 기습(상대 변화기)', SN(['Sucker Punch', 'Splash']), 'Sucker Punch', {p1: IND(['Splash'])});
scene('C2 사이코필드 + 기선제압(상대 비선제)', SN(['Upper Hand', 'Splash']), 'Upper Hand', {p1: IND(['Psychic'])});
scene('C3 사이코필드 + 기습(상대 공격기, 대조)', SN(['Sucker Punch', 'Splash']), 'Sucker Punch', {p1: IND(['Psychic'])});
scene('C4 여왕의위엄 + 기습(상대 변화기)', SN(['Sucker Punch', 'Splash']), 'Sucker Punch', {p1: set('Tsareena', 'Queenly Majesty', ['Splash'])});
console.log('### D. 코골기(깨어 있음/이번 턴 깸) + 혼란·마비·풀죽음');
scene('D1 코골기 깸 + 혼란(자해 없음)', SN(['Snore', 'Splash']), 'Snore', {prep: CONF, rc: NO});
scene('D2 코골기 깸 + 마비(행동불능)', SN(['Snore', 'Splash']), 'Snore', {prep: PAR, rc: YES});
scene('D3 코골기 깸 + 풀죽음', SN(['Snore', 'Splash']), 'Snore', {p1: JO(['Fake Out'])});
scene('D4 코골기 이번 턴 깸 + 혼란', SN(['Snore', 'Splash']), 'Snore', {prep: (b, P) => { SLP(b, P); P.statusState.time = 1; CONF(b, P); }, rc: NO});
scene('D5 잠꼬대 깸 + 혼란', SN(['Sleep Talk', 'Splash']), 'Sleep Talk', {prep: CONF, rc: NO});
console.log('### E. 킬가르도 폼 변화 + 게이트');
const AE = (moves, item) => set('Aegislash', 'Stance Change', moves, item);
scene('E1 킬가르도 폴터가이스트(상대 도구 없음)', AE(['Poltergeist', 'Splash']), 'Poltergeist');
scene('E2 킬가르도 잠듦 + 폴터가이스트', AE(['Poltergeist', 'Splash']), 'Poltergeist', {prep: SLP});
scene('E3 킬가르도 섀도다이브? 아님: 야습 + 여왕의위엄', AE(['Shadow Sneak', 'Splash']), 'Shadow Sneak', {p1: set('Tsareena', 'Queenly Majesty', ['Splash'])});
scene('E4 킬가르도 야습 + 사이코필드', AE(['Shadow Sneak', 'Splash']), 'Shadow Sneak', {p1: IND(['Splash'])});
console.log('### F. 속이기(챔피언스 선택 제한) / 거대해머');
scene('F1 속이기 두 번째 행동', SN(['Fake Out', 'Splash']), 'Fake Out', {pre: [['move 1', 'move 2']]});
scene('F2 속이기 첫 턴 잠듦', SN(['Fake Out', 'Splash']), 'Fake Out', {prep: SLP});
