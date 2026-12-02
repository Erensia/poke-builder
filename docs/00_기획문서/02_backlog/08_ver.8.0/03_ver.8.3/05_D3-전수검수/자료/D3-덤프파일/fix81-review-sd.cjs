// fix-81 검수 Showdown 실행기 — node fix81-review-sd.cjs <빌드> ; SCEN 장면 파일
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
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A0 = b.p1.active[0], D0 = b.p2.active[0];
  if (sc.ahp) A0.sethp(Math.floor(A0.maxhp * sc.ahp));
  if (sc.ahpAbs) A0.sethp(sc.ahpAbs);
  if (sc.dhpAbs) D0.sethp(sc.dhpAbs);
  if (sc.healblock) A0.addVolatile("healblock");
  const turns = [];
  try {
    for (const [ac, dc, o = {}] of sc.plan) {
      const A = b.p1.active[0], D = b.p2.active[0];
      if (o.ahp) A.sethp(Math.floor(A.maxhp * o.ahp));
      if (o.subHp && D.volatiles.substitute) D.volatiles.substitute.hp = o.subHp;
      const a0 = A.hp, d0 = D.hp, s0 = D.volatiles.substitute ? D.volatiles.substitute.hp : 0, logN = b.log.length;
      b.makeChoices(`move ${ac + 1}${o.mega ? " mega" : ""}`, `move ${dc + 1}`);
      const s1 = D.volatiles.substitute ? D.volatiles.substitute.hp : 0;
      const heals = b.log.slice(logN).filter((l) => /\|-heal\||\|-damage\|.*(drain|Liquid Ooze)/.test(l)).map((l) => l.replace(/\|\[of\].*/, ""));
      turns.push({ aHp: A.hp, aMax: A.maxhp, aDelta: A.hp - a0, dLost: d0 - D.hp, subDmg: s0 - s1, subBroke: !!s0 && !D.volatiles.substitute, sp: A.species.name, log: heals.join(" ; ") });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 120) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify(res));
