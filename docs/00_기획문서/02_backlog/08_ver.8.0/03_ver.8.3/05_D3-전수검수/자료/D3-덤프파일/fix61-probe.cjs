// fix-61(E8-53) 프로브: 잠든 포켓몬이 사용 조건이 있는 기술을 고를 때 (Showdown 965a535). 사용법: node fix61-probe.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const RE = /^\|(move|-fail|cant|-activate|-hint|-damage|-notarget|-curestatus|faint)\|/;
const SN = (moves, ab = 'Thick Fat', item) => set('Snorlax', ab, moves, item);
function make(p1, p2) {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4]});
  b.setPlayer('p1', {name: 'p1', team: Teams.import([p1, SN(['Splash'])].join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import([p2, SN(['Splash'])].join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const slot = (b, id) => b.p2.active[0].moveSlots.find(m => m.id === id);
// p2가 mv를 쓴다. asleep=true면 잠듦(카운터 3). 결과: 로그, 잠듦 카운터, PP.
function scene(label, mv, {asleep = true, p1 = SN(['Splash']), prep, p1move = 'move 1'} = {}) {
  const id = mv.toLowerCase().replace(/[^a-z]/g, '');
  const b = make(p1, SN([mv, 'Splash']));
  if (asleep) b.p2.active[0].setStatus('slp');
  prep?.(b);
  const t0 = b.p2.active[0].statusState?.time, pp0 = slot(b, id)?.pp;
  const n = b.log.length;
  try { b.makeChoices(p1move, 'move 1'); } catch (e) { console.log(label, '선택 오류', JSON.stringify(b.p2.activeRequest?.active?.[0]?.moves?.map(m=>m.id+':'+(m.disabled?'X':'o'))), b.requestState); return; }
  console.log(`${label.padEnd(34)} ${asleep ? '잠듦' : '깸  '} | ` + b.log.slice(n).filter(l => RE.test(l) && /p2a|^\|-fail|^\|-hint/.test(l)).map(l => l.slice(1).replace(/\|p[12]a: /g, '|')).join(' / ').slice(0, 120) + ` | 카운터 ${t0}→${b.p2.active[0].statusState?.time ?? '-'} PP ${pp0}→${slot(b, id)?.pp}`);
}
// 첫 턴 아님(속이기): 한 턴 먼저 지나가게 한다
const turnPass = (b) => { b.makeChoices('move 1', 'move 2'); };
for (const asleep of [true, false]) {
  scene('속이기(첫 턴 아님)', 'Fake Out', {asleep, prep: turnPass});
  scene('아이언롤러(필드 없음)', 'Iron Roller', {asleep});
  scene('오로라베일(눈 아님)', 'Aurora Veil', {asleep});
  scene('비장의무기(다른 기술 미사용)', 'Last Resort', {asleep});
  scene('토해내기(비축 0)', 'Spit Up', {asleep});
  scene('폴터가이스트(상대 도구 없음)', 'Poltergeist', {asleep});
  scene('기습(상대 변화기)', 'Sucker Punch', {asleep});
  scene('기선제압(상대 선제기 아님)', 'Upper Hand', {asleep});
  scene('배수의진(두 번째)', 'No Retreat', {asleep, prep: (b) => { b.p2.active[0].addVolatile('noretreat'); }});
  scene('비축하기(3스택)', 'Stockpile', {asleep, prep: (b) => { b.p2.active[0].addVolatile('stockpile'); b.p2.active[0].volatiles.stockpile.layers = 3; }});
  scene('대폭발(상대 습기)', 'Explosion', {asleep, p1: SN(['Splash'], 'Damp')});
}
