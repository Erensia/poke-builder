// fix-67 검수 Showdown 실행: node fix67-review-run.cjs <sd 빌드 폴더>. 강철정신 ÷ 대조(전투무장)
const PS = process.argv[2]; const { Battle, Teams } = require(PS + "/dist/sim"); const S = require("./fix67-review-scen.cjs");
const set = (sp, ab, moves, item) => `${sp}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => "- " + m).join("\n")}`;
function dmg(row, ab) {
  const [, A, mv, item, D, dab, dmv, who] = row;
  const aAb = who === "a" ? ab : "Clear Body", dAb = who === "d" ? ab : dab[1];
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import([set(A[1], aAb, [mv[1]], item?.[1]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import([set(D[1], dAb, [dmv[1]]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2 || m === 4));
  const P = b.p2.active[0]; let snap = null, out = 0; const add = b.addMove.bind(b);
  b.addMove = (...a) => { if (a[0] === "move") { if (snap !== null) { out += snap - P.hp; snap = null; } if (a[1]?.side?.id === "p1") snap = P.hp; } return add(...a); };
  b.makeChoices("move 1", "move 1"); if (snap !== null) out += snap - P.hp;
  return out;
}
for (const row of S) { const t = dmg(row, "Steely Spirit"), c = dmg(row, "Battle Armor"); console.log(JSON.stringify({ l: row[0], t, c, r: c ? +(t / c).toFixed(3) : null })); }
