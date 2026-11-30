const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const set = (sp, ab, moves) => `${sp}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => "- " + m).join("\n")}`;
function acc(aAb, dEva, mv) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import([set("Pidgeot", aAb, [mv]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import([set("Snorlax", "Thick Fat", ["Splash"]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.p2.active[0].boosts.evasion = dEva;
  let n = "필중"; b.randomChance = (x, m) => { if (m === 100 && n === "필중") n = x; return true; };
  b.makeChoices("move 1", "move 1"); return n;
}
for (const ab of ["Keen Eye", "Illuminate", "Unaware", "Big Pecks"]) for (const e of [-2, -1, 0, 2]) console.log(ab, "회피", e, "Hurricane(70) →", acc(ab, e, "Hurricane"));
