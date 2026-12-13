// SD 실측: 회복봉인 누락 장면. usage: node d0-sd.cjs <SD dist 경로>
const { BattleStream, getPlayerStreams, Teams } = require(process.argv[2] + "/sim");
const { Battle } = require(process.argv[2] + "/sim/battle");
const FMT = "gen9championsbssregmc";
const mon = (species, moves, ability, item = "") => ({ species, moves, ability, item, nature: "Hardy", evs: {hp:0,atk:0,def:0,spa:0,spd:0,spe:0}, ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}, level: 50 });
function run(name, p1, p2, setup, turns) {
  const b = new Battle({ formatid: FMT, seed: [1,2,3,4] });
  b.setPlayer("p1", { team: Teams.pack(p1) }); b.setPlayer("p2", { team: Teams.pack(p2) });
  b.makeChoices("team 1", "team 1");
  setup(b);
  const a = b.p1.active[0], d = b.p2.active[0];
  for (const [c1, c2] of turns) {
    const hp = [a.hp, d.hp];
    b.makeChoices(c1, c2);
    const log = b.log.slice(-25).filter(l => /heal|cant|fail|-damage|\|move\|/.test(l));
    console.log(`${name}: p1 ${hp[0]}→${a.hp}  p2 ${hp[1]}→${d.hp}  p2 atk ${d.boosts.atk}`);
    if (process.env.V) console.log("  " + log.join("\n  "));
  }
}
const hb = (p) => { p.addVolatile("healblock"); };
// 1) 치유파동 → 회복봉인 걸린 대상
run("H1 치유파동→봉인 대상",
  [mon("Slowbro", ["Heal Pulse"], "Own Tempo")], [mon("Garchomp", ["Splash"], "Rough Skin")],
  (b) => { const d = b.p2.active[0]; d.sethp(50); hb(d); }, [["move 1", "move 1"]]);
// 1c) 대조: 봉인 없음
run("H1c 대조(봉인 없음)",
  [mon("Slowbro", ["Heal Pulse"], "Own Tempo")], [mon("Garchomp", ["Splash"], "Rough Skin")],
  (b) => { b.p2.active[0].sethp(50); }, [["move 1", "move 1"]]);
// 2) 회복봉인 중 잠꼬대 → HP회복
run("H2 봉인 잠꼬대→HP회복",
  [mon("Snorlax", ["Sleep Talk", "Recover"], "Thick Fat")], [mon("Garchomp", ["Splash"], "Rough Skin")],
  (b) => { const a = b.p1.active[0]; a.sethp(50); a.setStatus("slp"); a.statusState.time = 3; hb(a); }, [["move 1", "move 1"]]);
// 3) 회복봉인 중 흉내쟁이 → HP회복 (상대가 먼저 HP회복)
run("H3 봉인 흉내쟁이→HP회복",
  [mon("Lucario", ["Copycat"], "Inner Focus")], [mon("Aerodactyl", ["Recover"], "Pressure")],
  (b) => { const a = b.p1.active[0]; a.sethp(50); hb(a); a.speed = 1; b.p2.active[0].sethp(50); }, [["move 1", "move 1"]]);
// 4) 회복봉인 중 회생의기도 선택 가능 여부
{
  const b = new Battle({ formatid: FMT, seed: [1,2,3,4] });
  b.setPlayer("p1", { team: Teams.pack([mon("Pawmot", ["Revival Blessing", "Thunder Punch"], "Volt Absorb"), mon("Garchomp", ["Splash"], "Rough Skin")]) });
  b.setPlayer("p2", { team: Teams.pack([mon("Garchomp", ["Splash"], "Rough Skin")]) });
  b.makeChoices("team 12", "team 1");
  const a = b.p1.active[0]; hb(a); b.p1.pokemon[1].faint(); b.p1.pokemon[1].hp = 0; b.p1.pokemon[1].fainted = true;
  b.runEvent("DisableMove", a);
  console.log("H4 봉인 회생의기도 선택:", JSON.stringify(a.moveSlots.map(m => [m.id, !!m.disabled])));
  let err; try { b.makeChoices("move 1", "move 1"); } catch (e) { err = e.message; }
  console.log("  선택 결과:", err ?? "통과", "|", b.log.slice(-12).filter(l => /move|cant|revive|-heal|fail/i.test(l)).join(" / "));
}
run("H2b 봉인 잠꼬대→힘흡수(상대 칼춤)",
  [mon("Vileplume", ["Sleep Talk", "Strength Sap"], "Chlorophyll")], [mon("Garchomp", ["Swords Dance"], "Rough Skin")],
  (b) => { const a = b.p1.active[0]; a.sethp(50); a.setStatus("slp"); a.statusState.time = 3; hb(a); }, [["move 1", "move 1"]]);
{ }
run("H2c 봉인 잠꼬대→기가드레인",
  [mon("Vileplume", ["Sleep Talk", "Giga Drain"], "Chlorophyll")], [mon("Garchomp", ["Swords Dance"], "Rough Skin")],
  (b) => { const a = b.p1.active[0]; a.sethp(50); a.setStatus("slp"); a.statusState.time = 3; hb(a); }, [["move 1", "move 1"]]);
