// fix-65 검수 B: -ate 특성 × 웨더볼(Showdown). 사용: node sd-skin.cjs <sd 빌드>
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const set = (sp, ab, moves, item) => `${sp}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => "- " + m).join("\n")}`;
function run(sp, ab, mv, item, mega, weather) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import([set(sp, ab, [mv], item), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import([set("Snorlax", "Thick Fat", ["Splash"]), set("Snorlax", "Thick Fat", ["Splash"])].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2 || m === 4));
  if (weather) b.field.setWeather(weather, b.p1.active[0]);
  const D = b.p2.active[0]; const h0 = D.hp; b.makeChoices(mega ? "move 1 mega" : "move 1", "move 1");
  const type = (b.log.find((l) => l.startsWith("|-") && false) || ""); return { dmg: h0 - D.hp, ab: b.p1.active[0].ability, sp: b.p1.active[0].species.name };
}
const cases = [
  ["님피아", "Sylveon", "Pixilate", null, false], ["아마루르가", "Aurorus", "Refrigerate", null, false],
  ["메가파비코리", "Altaria", "Natural Cure", "Altarianite", true], ["메가얼음귀신", "Glalie", "Inner Focus", "Glalitite", true],
];
for (const [ko, sp, ab, item, mega] of cases) for (const [mv, w] of [["Weather Ball", null], ["Weather Ball", "sunnyday"], ["Hyper Voice", null]]) {
  const r = run(sp, ab, mv, item, mega, w); console.log(JSON.stringify({ ko, mv, w, ...r }));
}
// 대조: 같은 종, 변환 없는 특성으로 웨더볼(날씨 없음)
for (const [ko, sp, ab, item] of [["님피아-대조", "Sylveon", "Cute Charm"], ["아마루르가-대조", "Aurorus", "Snow Warning"]]) console.log(JSON.stringify({ ko, mv: "Weather Ball", ...run(sp, ab, "Weather Ball", item, false, null) }));
