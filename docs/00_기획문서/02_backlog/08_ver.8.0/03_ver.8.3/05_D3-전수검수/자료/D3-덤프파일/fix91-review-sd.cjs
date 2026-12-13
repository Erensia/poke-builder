// fix-91 검수용 Showdown 실행기(fix89-review-sd.cjs 바탕) — 턴마다 양측 HP 손실·랭크(회피 포함)·특성·날씨·필드·스크린·변신과 관련 프로토콜 줄
// node fix91-review-sd.cjs <SD 빌드 폴더>  (SCEN=./fix91-review-scen.cjs, TBL=<자료/D3-검수자료>)
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(require('path').resolve(process.env.SCEN || './fix91-review-scen.cjs'));
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const KEEP = /^\|(-ability|-weather|-fieldstart|-fieldend|-boost|-unboost|-activate|-immune|-fail|-transform|-sidestart|-sideend|-enditem|-clearnegativeboost|-endability|-start)\|/;
const nz = (b) => Object.fromEntries(Object.entries(b).filter(([, v]) => v));
const snap = (b) => {
  const A = b.p1.active[0], D = b.p2.active[0];
  return { aAb: A.ability, dAb: D.ability, aB: nz(A.boosts), dB: nz(D.boosts), weather: b.field.weather || '', terrain: b.field.terrain || '',
    scr: [...Object.keys(b.p1.sideConditions), '/', ...Object.keys(b.p2.sideConditions)].join(','), aTf: !!A.transformed, aSpecies: A.species.name };
};
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A = b.p1.active[0], D = b.p2.active[0];
  const silent = (P, id) => { P.ability = id; P.baseAbility = id; P.abilityState = b.initEffectState({ id, target: P }); };
  if (sc.aSetAb) silent(A, sc.aSetAb[1]);
  if (sc.dSetAb) silent(D, sc.dSetAb[1]);
  if (sc.afaint) { const B = b.p1.pokemon[1]; B.hp = 0; B.fainted = true; B.status = 'fnt'; b.p1.totalFainted = 1; b.p1.pokemonLeft--; }
  const turns = [{ start: snap(b), log: b.log.filter((l) => KEEP.test(l)).map((l) => l.replace(/p1a: [^|]+/g, 'A').replace(/p2a: [^|]+/g, 'D')) }];
  try {
    for (const [ac, dc] of sc.plan) {
      const a0 = A.hp, d0 = D.hp, n0 = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      const log = b.log.slice(n0).filter((l) => KEEP.test(l)).map((l) => l.replace(/p1a: [^|]+/g, 'A').replace(/p2a: [^|]+/g, 'D'));
      turns.push({ aLost: a0 - A.hp, dLost: d0 - D.hp, ...snap(b), log });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 160) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
