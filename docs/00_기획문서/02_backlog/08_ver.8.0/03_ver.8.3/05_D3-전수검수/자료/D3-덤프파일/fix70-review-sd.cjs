// fix-70 검수 — Showdown 965a535 getDamage 실측(스탯 직접 지정). 사용: node fix70-review-sd.cjs <showdown 경로> > sd.json
const { Battle, Teams } = require(process.argv[2] + '/dist/sim');
const set = (sp, ab, moves, item = '') => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => '- ' + m).join('\n')}`;
const out = [];
function mk(A, D) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(A) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(D) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
// case: {id, A:[sp,ab,item], D:[sp,ab,item], move, atkKey, defKey, atks, defs, prep, hit2}
function sweep(c) {
  const b = mk(set(c.A[0], c.A[1], [c.move], c.A[2] || ''), set(c.D[0], c.D[1], ['Sleep Talk'], c.D[2] || ''));
  const p = b.p1.active[0], t = b.p2.active[0];
  c.prep?.(b, p, t);
  for (const a of c.atks) for (const d of c.defs) for (let roll = 85; roll <= 100; roll++) {
    p.storedStats[c.atkKey] = a; t.storedStats[c.defKey] = d;
    const m = b.dex.getActiveMove(c.move); m.willCrit = false;
    if (c.hit2) { m.multihitType = 'parentalbond'; m.hit = 2; }
    const save = b.random; b.random = () => 100 - roll;
    const dmg = b.actions.getDamage(p, t, m, true);
    b.random = save;
    out.push({ id: c.id, a, d, roll, sd: dmg });
  }
}
const R = (lo, hi, s = 1) => Array.from({ length: Math.floor((hi - lo) / s) + 1 }, (_, i) => lo + i * s);
const ATK = R(100, 260), DEF = [100, 137];
// 공격 스탯 ×0.5 4종 (노말 vs 노말, 자속 없음)
sweep({ id: 'thickfat-spa', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Thick Fat'], move: 'Flamethrower', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
sweep({ id: 'thickfat-atk-ice', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Thick Fat'], move: 'Ice Punch', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'heatproof', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Heatproof'], move: 'Fire Punch', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'waterbubble-def', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Water Bubble'], move: 'Flamethrower', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
sweep({ id: 'purifyingsalt', A: ['Snorlax', 'Gluttony'], D: ['Garganacl', 'Purifying Salt'], move: 'Shadow Ball', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
// 맹화(HP 1/3) + 두꺼운지방
sweep({ id: 'blaze+thickfat', A: ['Snorlax', 'Blaze'], D: ['Snorlax', 'Thick Fat'], move: 'Flamethrower', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF, prep: (b, p) => p.sethp(Math.floor(p.maxhp / 3)) });
sweep({ id: 'blaze-only', A: ['Snorlax', 'Blaze'], D: ['Snorlax', 'Gluttony'], move: 'Flamethrower', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF, prep: (b, p) => p.sethp(Math.floor(p.maxhp / 3)) });
// 건조피부(위력 ×1.25), + 목탄(위력 ×1.2)
sweep({ id: 'dryskin', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Dry Skin'], move: 'Flamethrower', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
sweep({ id: 'dryskin+charcoal', A: ['Snorlax', 'Gluttony', 'Charcoal'], D: ['Snorlax', 'Dry Skin'], move: 'Flamethrower', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
// 수포 공격 물 ×2 단독 / + 신비의물방울(위력 ×1.2)
sweep({ id: 'waterbubble-atk', A: ['Snorlax', 'Water Bubble'], D: ['Snorlax', 'Gluttony'], move: 'Surf', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
sweep({ id: 'waterbubble-atk+mysticwater', A: ['Snorlax', 'Water Bubble', 'Mystic Water'], D: ['Snorlax', 'Gluttony'], move: 'Surf', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
// 일치 7종 회귀 + 사이코쇼크(특수기가 방어를 읽음)
sweep({ id: 'furcoat-phys', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Fur Coat'], move: 'Body Slam', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'furcoat-psyshock', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Fur Coat'], move: 'Psyshock', atkKey: 'spa', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'marvelscale-psyshock', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Marvel Scale'], move: 'Psyshock', atkKey: 'spa', defKey: 'def', atks: ATK, defs: DEF, prep: (b, p, t) => t.setStatus('par') });
sweep({ id: 'grasspelt-psyshock', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Grass Pelt'], move: 'Psyshock', atkKey: 'spa', defKey: 'def', atks: ATK, defs: DEF, prep: (b, p) => b.field.setTerrain('grassyterrain', b.p1.active[0]) });
sweep({ id: 'multiscale', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Multiscale'], move: 'Body Slam', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'auraguard', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Aura Guard'], move: 'Body Slam', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'fluffy-firepunch', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Fluffy'], move: 'Fire Punch', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'punkrock', A: ['Snorlax', 'Gluttony'], D: ['Snorlax', 'Punk Rock'], move: 'Hyper Voice', atkKey: 'spa', defKey: 'spd', atks: ATK, defs: DEF });
// 부자유친 둘째 타(노말 자속: 메가캥카 누르기 85)
sweep({ id: 'pbond-hit1', A: ['Kangaskhan-Mega', 'Parental Bond'], D: ['Snorlax', 'Gluttony'], move: 'Body Slam', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF });
sweep({ id: 'pbond-hit2', A: ['Kangaskhan-Mega', 'Parental Bond'], D: ['Snorlax', 'Gluttony'], move: 'Body Slam', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF, hit2: true });
sweep({ id: 'pbond-hit2-tech', A: ['Kangaskhan-Mega', 'Technician'], D: ['Snorlax', 'Gluttony'], move: 'Fake Out', atkKey: 'atk', defKey: 'def', atks: ATK, defs: DEF, hit2: true });
console.log(JSON.stringify(out));
