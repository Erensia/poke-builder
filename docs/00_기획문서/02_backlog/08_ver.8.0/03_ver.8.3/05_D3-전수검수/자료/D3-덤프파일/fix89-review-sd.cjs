// fix-89 검수용 Showdown 실행기(fix88-review-sd.cjs 축약 + aboost·amaxAbs, 턴 로그의 -fail·-damage·boost 줄 출력)
// node fix89-review-sd.cjs <SD 빌드 폴더>  (SCEN=./fix89-review-scen.cjs, TBL=<자료/D3-검수자료>)
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(require('path').resolve(process.env.SCEN || './fix89-review-scen.cjs'));
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A = b.p1.active[0];
  if (sc.amaxAbs) { A.maxhp = sc.amaxAbs; A.baseMaxhp = sc.amaxAbs; A.hp = sc.amaxAbs; }
  if (sc.ahpAbs) A.sethp(sc.ahpAbs);
  if (sc.aboost) A.setBoost(sc.aboost);
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const a0 = A.hp, n0 = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      const ao = {}; for (const k of ['atk', 'def', 'spa', 'spd', 'spe']) if (A.boosts[k]) ao[k] = A.boosts[k];
      const log = b.log.slice(n0).filter((l) => /^\|(-fail|-damage|-boost|-unboost|-setboost|-clearboost)\|p1a/.test(l)).map((l) => l.replace(/p1a: \S+/, 'p1'));
      turns.push({ aMax: A.maxhp, aHp: A.hp, aLost: a0 - A.hp, aBoosts: ao, log });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 100) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
