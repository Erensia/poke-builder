// fix-70 검수 — 엔진 실전투 프로브(B1~B4)와 같은 장면의 Showdown 피해(난수 93%, 급소 없음)
const { Battle, Teams } = require(process.argv[2] + '/dist/sim');
const set = (sp, ab, mv) => `${sp}\nAbility: ${ab}\nLevel: 50\n- ${mv}`;
for (const [id, A, D, mvName] of [
  ['B1', set('Charizard', 'Solar Power', 'Flamethrower'), set('Snorlax', 'Thick Fat', 'Sleep Talk'), 'Flamethrower'],
  ['B2', set('Charizard', 'Solar Power', 'Flamethrower'), set('Toxicroak', 'Dry Skin', 'Sleep Talk'), 'Flamethrower'],
  ['B3', set('Garchomp', 'Mold Breaker', 'Fire Fang'), set('Snorlax', 'Thick Fat', 'Sleep Talk'), 'Fire Fang'],
  ['B4', set('Espeon', 'Synchronize', 'Psyshock'), set('Furfrou', 'Fur Coat', 'Sleep Talk'), 'Psyshock'],
]) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(A) }); b.setPlayer('p2', { name: 'p2', team: Teams.import(D) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  const p = b.p1.active[0], t = b.p2.active[0];
  const m = b.dex.getActiveMove(mvName); m.willCrit = false;
  b.random = () => 7; // 난수 93%
  // 틀깨기: 실제 기술 사용 경로처럼 방어측 특성 억제
  if (p.hasAbility('moldbreaker')) { b.activeMove = m; b.activePokemon = p; b.activeTarget = t; m.ignoreAbility = true; }
  console.log(`${id}: spa=${p.storedStats.spa} atk=${p.storedStats.atk} → SD ${b.actions.getDamage(p, t, m, true)}`);
}
