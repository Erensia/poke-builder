// 8.5 B11 설계 — 노말주얼 소모 Showdown(bbd68c4f) 장면 실행. node b11-design-sd.cjs <SD 빌드 폴더>
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const mk = (sp, ab, mvs, item) => `${sp}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n${mvs.map((m) => "- " + m).join("\n")}`;
const bench = "Snorlax\nAbility: Gluttony\nLevel: 50\n- Swords Dance";
const A = ["Body Slam", "Hyper Voice", "Weather Ball", "Quick Attack", "Horn Drill", "Endeavor", "Tail Slap", "Super Fang", "Flail", "Spit Up", "Double-Edge"];
const B = ["Swords Dance", "Protect", "Fly"];
// [이름, 상대종, 상대특성, a기술, b기술, 옵션]
const S = [
  ["1 맞음", "Snorlax", "Gluttony", "Body Slam", "Swords Dance"],
  ["2 빗나감", "Snorlax", "Gluttony", "Body Slam", "Swords Dance", { miss: 1 }],
  ["3 방어", "Snorlax", "Gluttony", "Body Slam", "Protect"],
  ["4 고스트 무효", "Gengar", "Cursed Body", "Body Slam", "Swords Dance"],
  ["5 대타", "Snorlax", "Gluttony", "Body Slam", "Swords Dance", { sub: 100 }],
  ["6 방음에 하이퍼보이스", "Kommo-o", "Soundproof", "Hyper Voice", "Swords Dance"],
  ["7 방탄에 웨더볼", "Kommo-o", "Bulletproof", "Weather Ball", "Swords Dance"],
  ["8 여왕의위엄에 전광석화", "Tsareena", "Queenly Majesty", "Quick Attack", "Swords Dance"],
  ["9 옹골참에 뿔드릴", "Skarmory", "Sturdy", "Horn Drill", "Swords Dance"],
  ["9b 뿔드릴 명중", "Snorlax", "Gluttony", "Horn Drill", "Swords Dance", { hit: 1 }],
  ["10 죽기살기 실패(HP)", "Snorlax", "Gluttony", "Endeavor", "Swords Dance", { dHp: 50 }],
  ["11 상대가 하늘을 날아 빗나감", "Aerodactyl", "Pressure", "Body Slam", "Fly", { spdB: 1 }],
  ["12 연속기", "Snorlax", "Gluttony", "Tail Slap", "Swords Dance", { hit: 1 }],
  ["13 분노의앞니", "Snorlax", "Gluttony", "Super Fang", "Swords Dance", { hit: 1 }],
  ["14 바둥바둥", "Snorlax", "Gluttony", "Flail", "Swords Dance"],
  ["15 비축 없는 토해내기", "Snorlax", "Gluttony", "Spit Up", "Swords Dance"],
  ["16 반동기", "Snorlax", "Gluttony", "Double-Edge", "Swords Dance"],
  ["17 배짱이면 고스트에게도 소모", "Gengar", "Cursed Body", "Body Slam", "Swords Dance", { ab: "Scrappy" }],
  ["18 탈이 막아도 소모", "Mimikyu", "Disguise", "Body Slam", "Swords Dance", { ab: "Scrappy" }],
  ["19 페어리스킨이면 유지", "Snorlax", "Gluttony", "Body Slam", "Swords Dance", { ab: "Pixilate" }],
];
for (const [name, bsp, bab, am, bm, o = {}] of S) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { team: Teams.import([mk("Kangaskhan", o.ab ?? "Early Bird", A, "Normal Gem"), bench].join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([mk(bsp, bab, B), bench].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  const orig = b.randomChance.bind(b);
  b.randomizer = (d) => d;
  b.randomChance = (n, d) => (o.miss && d === 100 && n < 100 ? false : (n === 1 && (d === 24 || d === 8 || d === 10)) ? false : o.hit && d === 100 ? true : orig(n, d));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (o.spdB) d.boosts.spe = 6;
  if (o.miss) { a.boosts.accuracy = -6; d.boosts.evasion = 6; }
  if (o.dHp) d.sethp(o.dHp);
  if (o.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = o.sub; }
  const hp = d.hp, sh = d.volatiles.substitute?.hp;
  b.makeChoices(`move ${A.indexOf(am) + 1}`, `move ${B.indexOf(bm) + 1}`);
  const tags = b.log.filter((l) => /immune|miss|fail|activate|enditem|-damage|cant|block/.test(l)).map((l) => l.split("|")[1]).filter((t, i, x) => x.indexOf(t) === i);
  console.log(`${name} | 주얼 ${a.item ? "남음" : "소모"} | bΔ ${hp - d.hp}${sh ? ` sub ${sh}→${d.volatiles.substitute?.hp ?? "파괴"}` : ""} | ${tags.join(",")}`);
}
