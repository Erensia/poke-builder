// E8-a ② 능력치·데미지 배율 대조 도구 (2026-11-29). 경로는 이 PC 임시 폴더 기준이라 실행 시 바꾼다. 사용법은 영역 문서 §16 참고.
// Showdown 데미지 대조 — node sd-dmg.cjs <빌드폴더> ; 출력: 장면ID<TAB>데미지 (최대 난수·급소/추가효과 없음)
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const S = require('./scen.cjs');
function set(sp, ab, moves, item) {
  return `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\nLevel: 50\n${moves.map(m => '- ' + m).join('\n')}`;
}
const out = {};
for (const sc of S.list) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([set(sc.a.sp, sc.a.ab, sc.mv2 ? [sc.mv, sc.mv2] : [sc.mv], sc.a.item), set('Snorlax', 'Thick Fat', ['Splash']) ].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([set(sc.d.sp, sc.d.ab, [sc.dmv || 'Splash'], sc.d.item), set('Snorlax', 'Thick Fat', ['Splash'])].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2)); // 최대 난수, 급소·추가효과·명중실패 없음
  const A = b.p1.active[0], D = b.p2.active[0];
  try { if (sc.prep) sc.prep.sd(b, A, D);
  const hp0 = D.hp; const n = b.log.length;
  let c1 = sc.choice1 || 'move 1';
  if (sc.seq) { for (const i of sc.seq) { b.makeChoices('move ' + i, 'move 1'); } } else b.makeChoices(c1, 'move 1'); const fa = A.hp <= 0, fd = D.hp <= 0;
  out[sc.id] = { dmg: hp0 - D.hp, atk: A.getStat('atk', false, true), maxA: A.maxhp, maxD: D.maxhp, fa, fd, form: A.species.name, hpA: A.hp, sA: A.status, sD: D.status, log: sc.showLog ? b.log.slice(n).filter(l => /^\|(move|-damage|-immune|switch|detailschange|-formechange)/.test(l)).join(' / ') : undefined }; } catch (e) { out[sc.id] = { err: String(e.message).slice(0, 80) }; }
}
console.log(JSON.stringify(out));
