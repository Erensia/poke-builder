// fix-58 검수: E8-49(공격측 필드·신비의부적 차단)·E8-50(공격측 회복 열매 즉시 치료). Showdown 965a535 (gen9championsbssregmc).
// 사용법: node fix58-review-run.cjs <ps 폴더>
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const SN = (ab, moves = ['Splash'], item, sp = 'Snorlax') => set(sp, ab, moves, item);
const BENCH = SN('Thick Fat');
const RE = /^\|(move|-status|-curestatus|-immune|-fail|-activate|-enditem|cant|-fieldstart|-sidestart|-damage)\|/;
function make(p1, p2, seed) {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed});
  b.setPlayer('p1', {name: 'p1', team: Teams.import(p1.join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import(p2.join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const fmt = (b, n) => b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1).replace(/\|\[from\]/g, '<').replace(/\|p[12]a: /g, '|')).join(' / ');
// 시드 1~N 중 pred가 처음 참인 판을 보여주고, 반응 여부 빈도도 센다.
function scan(label, p1, p2, pred, {turns = [['move 1', 'move 1']], N = 200, show = true} = {}) {
  let hit = 0, shown = false;
  for (let sd = 1; sd <= N; sd++) {
    const b = make(p1, p2, [sd, sd + 1, sd + 2, sd + 3]);
    let n = 0;
    try { for (const [c1, c2] of turns) { n = b.log.length; b.makeChoices(c1, c2); } } catch (e) { if (sd===1) console.log("   (선택 오류 "+label+": "+b.requestState+" "+JSON.stringify(b.p1.activeRequest?.moves?.map(m=>m.id))+")"); continue; }
    if (pred(b)) {
      hit++;
      if (show && !shown) {
        shown = true;
        const a = b.p1.active[0], d = b.p2.active[0];
        console.log(`--- ${label} (seed ${sd})\n   ${fmt(b, n)}\n   => p1 ${a.name} st=${a.status || '-'} item=${a.item || '-'} | p2 ${d.name} st=${d.status || '-'} item=${d.item || '-'}`);
      }
    }
  }
  console.log(`   [${label}] 조건 충족 ${hit}/${N}`);
}
const gotP1Status = b => b.log.some(l => /^\|-status\|p1a/.test(l));
const gotP1Cure = b => b.log.some(l => /^\|-curestatus\|p1a/.test(l));
const ATK = (mv = ['Iron Head', 'Splash'], item, ab = 'Thick Fat', sp = 'Snorlax') => set(sp, ab, mv, item);
const MISTY = [['move 2', 'move 1'], ['move 1', 'move 2']]; // p2가 1턴에 미스트필드(기술 1번째로 두고 2턴에 때림)

const SPL = ['Iron Head', 'Splash'];
const T2 = [['move 2', 'move 2'], ['move 1', 'move 1']];
scan('P8 부리캐논(2턴째 발동) + 공격측 편 신비의부적', [ATK(['Iron Head', 'Safeguard']), BENCH], [set('Toucannon', 'Keen Eye', ['Beak Blast', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 2'], ['move 1', 'move 1']]});
scan('P8b 부리캐논 + 접지 공격측 + 미스트필드', [ATK(['Iron Head', 'Splash']), BENCH], [set('Toucannon', 'Keen Eye', ['Beak Blast', 'Misty Terrain']), BENCH], gotP1Status, {turns: [['move 2', 'move 2'], ['move 1', 'move 1']]});
scan('P9 토치카 + 공격측 편 신비의부적', [ATK(['Iron Head', 'Safeguard']), BENCH], [SN('Thick Fat', ['Baneful Bunker', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 2'], ['move 1', 'move 1']]});
scan('P9b 토치카 + 접지 공격측 + 미스트필드', [ATK(['Iron Head', 'Splash']), BENCH], [SN('Thick Fat', ['Baneful Bunker', 'Misty Terrain']), BENCH], gotP1Status, {turns: [['move 2', 'move 2'], ['move 1', 'move 1']]});
scan('Q5 체스토열매 + 포자(잠듦)', [ATK(SPL, 'Chesto Berry'), BENCH], [SN('Effect Spore'), BENCH], b => b.log.some(l => /^\|-status\|p1a: [^|]*\|slp/.test(l)));
scan('Q5b 체스토열매 포자 잠듦 → 치료됨?', [ATK(SPL, 'Chesto Berry'), BENCH], [SN('Effect Spore'), BENCH], b => b.log.some(l => /^\|-curestatus\|p1a/.test(l)) , {show: true});
scan('Q8 방어측 긴장감 + 토치카 + 리샘열매', [ATK(SPL, 'Lum Berry'), BENCH], [SN('Unnerve', ['Baneful Bunker', 'Splash']), BENCH], b => b.log.some(l => /^\|-enditem\|p1a/.test(l)));
scan('Q8b 같은 장면 상태이상은 남음?', [ATK(SPL, 'Lum Berry'), BENCH], [SN('Unnerve', ['Baneful Bunker', 'Splash']), BENCH], b => b.p1.active[0].status === 'psn');
// 방어측 기절하는 접촉기(반응 뒤 보유자 쓰러짐)·공격측 기절: 열매 시점 — 다단 보강
// 이미 상태이상이 걸린 공격측엔 반응이 없음 (열매 무관) — 생략
// 공격측 Knock Off 같은 아이템 제거와 무관. 열매 + 포자(독) = Pecha
scan('Q12 모모열매 + 포자(독)', [ATK(SPL, 'Pecha Berry'), BENCH], [SN('Effect Spore'), BENCH], b => b.log.some(l => /^\|-enditem\|p1a.*Pecha/.test(l)));
// 갇힌 공격측 대타 장면: 공격측이 대타 아닌 경우만 — 생략
