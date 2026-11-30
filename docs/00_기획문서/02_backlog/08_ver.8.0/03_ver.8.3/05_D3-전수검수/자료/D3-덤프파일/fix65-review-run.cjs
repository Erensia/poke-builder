const PS = process.argv[2]; const { Battle, Teams } = require(PS + "/dist/sim"); const S = require("./fix65-review-scen.cjs");
const set = (sp, ab, moves, item) => `${sp}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => "- " + m).join("\n")}`;
function dmg(ab, mv, o) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import([set("Scizor", ab, [mv], o.item?.[1]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import([set(o.d?.[1] || "Snorlax", "Static", [o.dmv?.[1] || "Splash"], o.ditem?.[1]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2 || m === 4));
  const A = b.p1.active[0], D = b.p2.active[0];
  if (o.boost) A.boosts.atk = o.boost; if (o.dspe) D.boosts.spe = o.dspe; if (o.ddef) D.boosts.def = o.ddef; if (o.hp1) A.sethp(1); if (o.dhalf) D.sethp(Math.floor(D.maxhp / 2));
  if (o.dpar) D.setStatus("par"); if (o.dpsn) D.setStatus("psn"); if (o.abrn) A.setStatus("brn");
  if (o.field) b.field.setTerrain(o.field[1], A); if (o.weather) b.field.setWeather(o.weather[1], A);
  if (o.item2) { A.setItem("Power Herb"); }
  let snap = null, out = 0; const add = b.addMove.bind(b);
  b.addMove = (...a) => { if (a[0] === "move") { if (snap !== null) { out += snap - D.hp; snap = null; } if (a[1]?.side?.id === "p1") snap = D.hp; } return add(...a); };
  b.makeChoices("move 1", "move 1"); if (snap !== null) out += snap - D.hp;
  return out;
}
for (const [ko, en, label, o] of S) { const t = dmg("Technician", en, o), c = dmg("Swarm", en, o); console.log(JSON.stringify({ ko, label, t, c })); }
