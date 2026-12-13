// SD 포자: 공격자별 난수 소비와 구간 확인. node s16-sd.cjs <SD 빌드>
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
function run(attacker, ability, R) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (s, a, m) => Teams.import(`${s}\nAbility: ${a}\nLevel: 50\n- ${m}\n\nSnorlax\nAbility: Thick Fat\nLevel: 50\n- Splash`);
  b.setPlayer("p1", { team: t(attacker, ability, "Body Slam") });
  b.setPlayer("p2", { team: t("Vileplume", "Effect Spore", "Splash") });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const calls = []; const orig = b.random.bind(b);
  b.random = (m, n) => { calls.push(m); return m === 100 && R !== undefined ? R : orig(m, n); };
  const n0 = b.log.length; b.makeChoices("move 1", "move 1");
  return `${attacker}/${ability} R=${R} random() 호출=${JSON.stringify(calls)} 결과=${b.p1.active[0].status || "-"} :: ${b.log.slice(n0).filter(l => /-status|-immune|-activate/.test(l)).join(" ")}`;
}
for (const R of [0, 10, 11, 20, 21, 29, 30, 99]) console.log(run("Snorlax", "Thick Fat", R));
console.log(run("Venusaur", "Chlorophyll"));
console.log(run("Snorlax", "Overcoat"));
console.log(run("Pikachu", "Static", 15));
console.log(run("Garbodor", "Stench", 25));
