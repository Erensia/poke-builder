// fix-93 검수용 Showdown 실행기 — 턴마다 양측 활성 포켓몬·HP 손실·대타 HP·교체 관련 프로토콜 줄
// node fix93-review-sd.cjs <SD 빌드 폴더>  (SCEN=./fix93-review-scen.cjs, TBL=<자료/D3-검수자료>)
// 명중·확률은 randomChance 항상 참(급소 제외), 데미지 최대 난수. 교체 요청(유턴·탈출버튼 등)은 첫 살아 있는 예비로 답한다.
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const { S } = require(require('path').resolve(process.env.SCEN || './fix93-review-scen.cjs'));
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const KEEP = /^\|(drag|switch|-activate|-end|-fail|-immune|-miss|-enditem|-item|-ability)\|/;
const fix = (l) => l.replace(/p1a: [^|]+/g, 'A').replace(/p2a: [^|]+/g, 'D').replace(/\|\d+\/\d+/g, '');
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const act = (side) => b[side].active[0];
  const snap = () => ({ aMon: act('p1').species.name, dMon: act('p2').species.name, dSub: act('p2').volatiles.substitute?.hp ?? null });
  const turns = [{ start: snap() }];
  try {
    for (const [ac, dc] of sc.plan) {
      const A0 = act('p1'), D0 = act('p2'), a0 = A0.hp, d0 = D0.hp, n0 = b.log.length;
      b.makeChoices('move ' + (ac + 1), 'move ' + (dc + 1));
      const forced = [];
      for (let g = 0; g < 4 && (b.p1.requestState === 'switch' || b.p2.requestState === 'switch'); g++) {
        for (const s of ['p1', 'p2']) if (b[s].requestState === 'switch') { forced.push(s === 'p1' ? 'A' : 'D'); b.choose(s, 'switch 2'); }
      }
      turns.push({ aLost: a0 - A0.hp, dLost: d0 - D0.hp, ...snap(), forced, log: b.log.slice(n0).filter((l) => KEEP.test(l)).map(fix) });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 160) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
