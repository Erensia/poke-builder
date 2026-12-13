// fix-67 검수: 스킬스왑으로 강철정신이 옮겨 간 뒤(Showdown). 1턴: 픽시 스킬스왑 → 나이킹 아이언헤드 / 2턴: 픽시 코멧펀치
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const set = (sp, ab, moves) => `${sp}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => "- " + m).join("\n")}`;
for (const ab of ["Steely Spirit", "Battle Armor"]) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import([set("Clefable", "Magic Guard", ["Skill Swap", "Meteor Mash"]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import([set("Perrserker", ab, ["Iron Head"]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2 || m === 4));
  const C = b.p1.active[0], P = b.p2.active[0];
  const h0 = C.hp; b.makeChoices("move 1", "move 1"); const t1 = h0 - C.hp;
  const h1 = P.hp; b.makeChoices("move 2", "move 1"); const t2 = h1 - P.hp;
  console.log(JSON.stringify({ ab, 나이킹아이언헤드1턴: t1, 픽시코멧펀치2턴: t2, 픽시특성: C.ability, 나이킹특성: P.ability }));
}
