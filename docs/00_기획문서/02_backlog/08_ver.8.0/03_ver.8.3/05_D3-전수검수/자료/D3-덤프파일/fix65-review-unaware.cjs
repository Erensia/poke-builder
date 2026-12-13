// fix-65 검수 C: 천진 × 명중·회피 랭크 (Showdown). 명중 굴림 randomChance(n,100)의 n을 기록한다.
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const set = (sp, ab, moves) => `${sp}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => "- " + m).join("\n")}`;
function acc(aAb, dAb, aAcc, dEva, mv = "Moonblast", aSp = "Clefable", dSp = "Snorlax") {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import([set(aSp, aAb, [mv]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import([set(dSp, dAb, ["Splash"]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  const A = b.p1.active[0], D = b.p2.active[0]; A.boosts.accuracy = aAcc; D.boosts.evasion = dEva;
  let n = "필중"; const rc = b.randomChance.bind(b); b.randomChance = (x, m) => { if (m === 100 && n === "필중") n = x; return true; };
  b.makeChoices("move 1", "move 1"); return n;
}
const R = [
  ["사용자 천진, 상대 회피 +6", "Unaware", "Thick Fat", 0, 6],
  ["사용자 천진, 상대 회피 −6", "Unaware", "Thick Fat", 0, -6],
  ["사용자 천진, 자기 명중 +2·상대 회피 +6", "Unaware", "Thick Fat", 2, 6],
  ["대조(매직가드), 상대 회피 +6", "Magic Guard", "Thick Fat", 0, 6],
  ["대조(매직가드), 상대 회피 −6", "Magic Guard", "Thick Fat", 0, -6],
  ["날카로운눈, 상대 회피 +6 / −6", "Keen Eye", "Thick Fat", 0, 6], ["", "Keen Eye", "Thick Fat", 0, -6],
  ["방어자 천진, 사용자 명중 −6", "Magic Guard", "Unaware", -6, 0],
  ["방어자 천진, 사용자 명중 +6·자기 회피 +2", "Magic Guard", "Unaware", 6, 2],
  ["방어자 천진, 사용자 명중 −6(틀깨기)", "Mold Breaker", "Unaware", -6, 0],
  ["양쪽 천진, 명중 +3·회피 +3", "Unaware", "Unaware", 3, 3],
];
for (const [l, a, d, x, y] of R) console.log(JSON.stringify({ l, a, d, x, y, n: acc(a, d, x, y, "Moonblast", "Clefable", d === "Unaware" ? "Clefable" : "Snorlax") }));
console.log(JSON.stringify({ l: "천진 사용자 화염방사(라우드본) 회피 +6", n: acc("Unaware", "Thick Fat", 0, 6, "Flamethrower", "Skeledirge") }));
