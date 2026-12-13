// P1: 부자유친 누르기(30%)의 부가 효과 굴림이 타마다 몇 번 소비되는지(SD 965a535). 사용: node p1-rolls.cjs <SD 빌드>
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const t = (s, a, m, i) => `${s}${i ? " @ " + i : ""}\nAbility: ${a}\nLevel: 50\nEVs: 0 HP\n- ${m}`;
function run(subHp, forceProc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { team: Teams.import(t("Kangaskhan", "Parental Bond", "Body Slam")) });
  b.setPlayer("p2", { team: Teams.import(t("Snorlax", "Thick Fat", "Calm Mind", "Leftovers")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  if (subHp) { const p = b.p2.active[0]; p.addVolatile("substitute"); p.volatiles.substitute.hp = subHp; }
  const rolls = []; const orig = b.random.bind(b);
  b.random = (m, n) => { const st = new Error().stack; if (/\.secondaries \(/.test(st)) { const tgt = b.p2.active[0].volatiles.substitute ? "sub" : "body"; rolls.push(tgt); if (forceProc) return 0; } return orig(m, n); };
  const ah = b.actions.secondaries.bind(b.actions); const seen = [];
  b.actions.secondaries = (targets, ...r) => { seen.push(targets.map((x) => (x === null ? "null" : x === false ? "false" : x.name)).join(",")); return ah(targets, ...r); };
  b.makeChoices("move 1", "move 1");
  return `secondaries 호출 대상=[${seen.join(" | ")}] 굴림=${rolls.length} 상태=${b.p2.active[0].status || "-"}`;
}
console.log("대타 1(첫 타에 깨짐), 강제 발동:", run(1, true));
console.log("대타 999(안 깨짐), 강제 발동:  ", run(999, true));
console.log("대타 없음, 강제 발동:           ", run(0, true));
