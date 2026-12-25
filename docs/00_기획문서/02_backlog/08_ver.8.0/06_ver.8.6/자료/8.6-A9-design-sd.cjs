// node 8.6-A9-design-sd.cjs <showdown bbd68c4f 빌드> <장면.cjs> > sd.json  — 턴마다 a의 getTypes()
const path = require('path'); const { Battle } = require(path.resolve(process.argv[2], 'dist/sim')); const { S, M, A, B } = require(path.resolve(process.argv[3]));
const ev = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
const mk = (species, ability, moves) => ({ species, ability, item: '', moves: moves.length ? moves : ['synthesis'], level: 50, nature: 'Serious', evs: ev, ivs });
const out = {}; for (const s of S) {
  const mv = (i) => [...new Set(s.t.map((t) => t[i]).filter((x) => x !== 1).map((x) => M[x]))];
  const am = mv(0); if (s.n.startsWith('17')) am.push('highjumpkick'); // 잠꼬대가 부를 기술
  const b = new Battle({ formatid: 'gen9championsbssregmd', seed: [1, 2, 3, 4] }); const r = s.r;
  b.randomChance = (x, y) => r < x / y; b.prng.randomChance = b.randomChance; b.random = (x, y) => x === undefined ? r : y === undefined ? Math.floor(r * x) : x + Math.floor(r * (y - x)); b.randomizer = (d) => d;
  const spare = () => mk('corviknight', 'pressure', ['synthesis']);
  try {
    b.setPlayer('p1', { team: [mk(A[s.a][0], A[s.a][1], am), spare()] }); b.setPlayer('p2', { team: [mk(B[s.b][0], B[s.b][1], mv(1)), spare()] });
    if (b.requestState === 'teampreview') b.makeChoices('team 12', 'team 12');
    const me = b.p1.active[0]; const res = [];
    const foe = b.p2.active[0]; foe.maxhp = foe.baseMaxhp = foe.hp = 9999; // 상대가 기절해 뒤 턴이 빠지지 않게
    for (const t of s.t) {
      if (b.ended || !me.isActive || me.fainted || b.requestState !== 'move') break;
      const locked = b.p1.activeRequest.active[0].moves.length === 1;
      b.makeChoices(locked ? 'move 1' : 'move ' + M[t[0]], t[1] === 1 ? 'switch 2' : 'move ' + M[t[1]]); res.push(me.getTypes().join('/'));
    }
    out[s.n] = res;
  } catch (e) { out[s.n] = 'ERR ' + e.message.slice(0, 120); }
}
console.log(JSON.stringify(out, null, 1));
