// fix-83 검수 Showdown 실행기 — SCEN=<장면> node fix83-review-sd.cjs <빌드> > sd.json
const PS = process.argv[2];
const { Battle, Teams } = require(PS + "/dist/sim");
const { S } = require(process.env.SCEN);
const setStr = (m) => `${m.sp[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
const res = {};
for (const sc of S) {
  let b; try {
    b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
    b.setPlayer("p1", { name: "p1", team: Teams.import(sc.a.map(setStr).join("\n\n")) });
    b.setPlayer("p2", { name: "p2", team: Teams.import(sc.d.map(setStr).join("\n\n")) });
    if (b.requestState === "teampreview") b.makeChoices("default", "default");
  } catch (e) { res[sc.id] = [{ err: "setup " + String(e.message).slice(0, 80) }]; continue; }
  b.randomizer = (d) => d;
  // 확률 이벤트는 참(설계서 하네스와 같음). miss: 명중 판정(n<100, m=100)만 거짓
  b.randomChance = (n, m) => (sc.miss && m === 100 && n < 100 ? false : !(n === 1 && (m === 24 || m === 8 || m === 2)));
  const A0 = b.p1.active[0], D0 = b.p2.active[0];
  if (sc.ahp) A0.sethp(Math.floor(A0.maxhp * sc.ahp));
  if (sc.ahpAbs) A0.sethp(sc.ahpAbs);
  if (sc.dhpAbs) D0.sethp(sc.dhpAbs);
  if (sc.asleep) A0.setStatus("slp");
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      if (b.ended) break;
      const A = b.p1.active[0], D = b.p2.active[0];
      const a0 = A.hp, d0 = D.hp, s0 = D.volatiles.substitute ? D.volatiles.substitute.hp : 0, logN = b.log.length;
      b.makeChoices(`move ${ac + 1}`, `move ${dc + 1}`);
      const s1 = D.volatiles.substitute ? D.volatiles.substitute.hp : 0;
      const log = b.log.slice(logN).filter((l) => /\|move\||-damage\|p1a|-heal\|p1a|-enditem\|p1a|-boost\|p1a|-activate|faint\||-fail|-miss|cant\||^\|win/.test(l)).map((l) => l.replace(/\|\[of\].*/, ""));
      const bo = {}; for (const k in A.boosts) if (A.boosts[k]) bo[k] = A.boosts[k];
      turns.push({ aMax: A.maxhp, aLost: a0 - A.hp, dLost: d0 - D.hp, subDmg: s0 - s1, aFnt: !!A.fainted || A.hp === 0, dFnt: !!D.fainted || D.hp === 0, aItem: A.item || null, aBoosts: bo, winner: b.winner === "p1" ? "a" : b.winner === "p2" ? "b" : b.ended ? "draw" : null, log: log.join(" ; ") });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 120) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
