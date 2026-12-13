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

// ===== E8-49 =====
// P1: 접지 공격측 + 방어측 미스트필드 + 정전기 (Y1 재확인)
scan('P1 접지 공격측 + 미스트필드 + 정전기', [ATK(['Iron Head', 'Splash']), BENCH], [SN('Static', ['Misty Terrain', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 2']]});
// P2: 비접지(비행) 공격측 + 미스트필드 + 정전기 → 마비 가능
scan('P2 비행 공격측 + 미스트필드 + 정전기', [set('Togekiss', 'Thick Fat', ['Iron Head', 'Splash']), BENCH], [SN('Static', ['Misty Terrain', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 2']]});
// P3: 공격측 편 신비의부적 + 정전기
scan('P3 공격측 편 신비의부적 + 정전기', [ATK(['Iron Head', 'Safeguard']), BENCH], [SN('Static'), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 1']]});
// P4: 방어측 편 신비의부적(공격측과 무관)은 막지 못함
scan('P4 방어측 편 신비의부적 + 정전기', [ATK(['Iron Head', 'Splash']), BENCH], [SN('Static', ['Safeguard', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 2']]});
// P5: 불꽃몸 + 공격측 미스트필드 (방어측이 미스트필드를 쓰는 접지 판)
scan('P5 접지 공격측 + 미스트필드 + 불꽃몸', [ATK(['Iron Head', 'Splash']), BENCH], [SN('Flame Body', ['Misty Terrain', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 2']]});
// P6: 독가시 + 신비의부적
scan('P6 공격측 편 신비의부적 + 독가시', [ATK(['Iron Head', 'Safeguard']), BENCH], [SN('Poison Point'), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 1']]});
// P7: 포자 + 일렉트릭필드(잠듦 차단) / 포자 + 신비의부적
scan('P7 접지 공격측 + 일렉트릭필드 + 포자', [ATK(['Iron Head', 'Splash']), BENCH], [SN('Effect Spore', ['Electric Terrain', 'Splash']), BENCH], b => b.p1.active[0].status === 'slp', {turns: [['move 2', 'move 1'], ['move 1', 'move 2']]});
scan('P7b 접지 공격측 + 일렉트릭필드 + 포자(마비·독은 걸림?)', [ATK(['Iron Head', 'Splash']), BENCH], [SN('Effect Spore', ['Electric Terrain', 'Splash']), BENCH], b => b.p1.active[0].status === 'par' || b.p1.active[0].status === 'psn', {turns: [['move 2', 'move 1'], ['move 1', 'move 2']]});
scan('P7c 공격측 편 신비의부적 + 포자', [ATK(['Iron Head', 'Safeguard']), BENCH], [SN('Effect Spore'), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 1']]});
// P8: 부리캐논 + 미스트필드·신비의부적 (엔진에 이미 있음 — 확인)
scan('P8 부리캐논 + 공격측 편 신비의부적', [ATK(['Iron Head', 'Safeguard']), BENCH], [set('Toucannon', 'Keen Eye', ['Beak Blast', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 1']]});
// P9: 토치카 + 신비의부적
scan('P9 토치카 + 공격측 편 신비의부적', [ATK(['Iron Head', 'Safeguard']), BENCH], [SN('Thick Fat', ['Baneful Bunker', 'Splash']), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 1']]});
// P10: 신비의부적 + 틈새포착(Infiltrator) 공격측 → 반응은? (특성 효과는 move 효과가 아님)
scan('P10 틈새포착 공격측 + 공격측 편 신비의부적 + 정전기', [ATK(['Iron Head', 'Safeguard'], undefined, 'Infiltrator'), BENCH], [SN('Static'), BENCH], gotP1Status, {turns: [['move 2', 'move 1'], ['move 1', 'move 1']]});

// ===== E8-50 =====
const SPLASH = ['Iron Head', 'Splash'];
function berry(label, item, defAb, status) {
  scan(label, [ATK(SPLASH, item), BENCH], [SN(defAb), BENCH], b => b.log.some(l => new RegExp('^\\|-status\\|p1a.*\\|' + status).test(l)) || b.log.some(l => /^\|-status\|p1a/.test(l)));
}
berry('Q1 리샘열매 + 정전기(마비)', 'Lum Berry', 'Static', 'par');
berry('Q2 체리열매 + 정전기(마비)', 'Cheri Berry', 'Static', 'par');
berry('Q3 복숭아열매 + 불꽃몸(화상)', 'Rawst Berry', 'Flame Body', 'brn');
berry('Q4 모모열매 + 독가시(독)', 'Pecha Berry', 'Poison Point', 'psn');
// Q5 포자: 수면 → 체스토열매
scan('Q5 체스토열매 + 포자(잠듦)', [ATK(SPLASH, 'Chesto Berry'), BENCH], [SN('Effect Spore'), BENCH], b => b.log.some(l => /^\|-status\|p1a\|slp/.test(l)));
// Q6 부리캐논 + 리샘열매 (X2)
scan('Q6 부리캐논 + 리샘열매 + 접촉기', [ATK(SPLASH, 'Lum Berry'), BENCH], [set('Toucannon', 'Keen Eye', ['Beak Blast', 'Splash']), BENCH], gotP1Status);
// Q7 토치카 + 리샘열매
scan('Q7 토치카 + 리샘열매 + 접촉기', [ATK(SPLASH, 'Lum Berry'), BENCH], [SN('Thick Fat', ['Baneful Bunker', 'Splash']), BENCH], gotP1Status);
// Q8 방어측 긴장감 → 열매 못 먹음
scan('Q8 방어측 긴장감 + 리샘열매 + 정전기', [ATK(SPLASH, 'Lum Berry'), BENCH], [SN('Static', ['Splash'], undefined, 'Snorlax'), BENCH], b => false, {show: false});
scan('Q8b 상대 긴장감(보유자 Static 아님) 확인용: 방어측 Unnerve + 정전기는 한 특성만 가능 → 긴장감 쪽 동료로 확인', [ATK(SPLASH, 'Lum Berry'), BENCH], [SN('Unnerve'), BENCH], gotP1Status, {show: false});
// Q9 다단히트(Double Hit) + 정전기 + 리샘열매: 열매가 타 사이에 먹히는가·정전기 재반응
scan('Q9 다단 Double Kick + 정전기 + 리샘열매', [ATK(['Double Kick', 'Splash'], 'Lum Berry'), BENCH], [SN('Static'), BENCH], gotP1Status);
scan('Q9b 다단 Double Kick + 정전기(열매 없음)', [ATK(['Double Kick', 'Splash']), BENCH], [SN('Static'), BENCH], gotP1Status);
// Q10 다단 로그 순서 확인(마비→치료→재반응 여부)
(function(){
  for (let sd = 1; sd <= 200; sd++) {
    const b = make([ATK(['Double Kick', 'Splash'], 'Lum Berry'), BENCH], [SN('Static'), BENCH], [sd, sd+1, sd+2, sd+3]);
    const n = b.log.length; b.makeChoices('move 1', 'move 1');
    if (gotP1Status(b) && b.log.filter(l => /^\|-status\|p1a/.test(l)).length >= 1) {
      console.log(`--- Q10 다단 로그 (seed ${sd})\n   ` + b.log.slice(n).filter(l => /^\|(move|-status|-curestatus|-enditem|-damage|-hitcount|-activate)\|/.test(l)).map(l => l.slice(1)).join(' / '));
      return;
    }
  }
})();
// Q11 공격측 방어(HP 절반 이하 열매)는 범위 밖. 대신 같은 턴 끝: 열매 소모 시점(Q1 로그의 -enditem 위치)은 Q1 출력 참고.
