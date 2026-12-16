// 8.5 N3 설계 대조 장면(Showdown bbd68c4f). 사용: node n3-design-sd.cjs <SD 빌드 폴더(절대 경로)>
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const mk = (species, ability, moves, item = "") => ({ name: species, species, ability, moves, item, nature: "Serious", evs: {}, level: 50 });
function run(label, a, b, turns, read, opt = {}) {
  const bt = new Battle({ formatid: "gen9championsbssregmd", seed: opt.seed ?? [1, 2, 3, 4] });
  bt.setPlayer("p1", { team: Teams.pack(a) }); bt.setPlayer("p2", { team: Teams.pack(b) });
  if (bt.requestState === "teampreview") bt.makeChoices("team 123".slice(0, 5 + a.length), "team 123".slice(0, 5 + b.length));
  const out = [];
  for (const [x, y] of turns) { while (bt.requestState === "switch") bt.makeChoices(); bt.makeChoices(x, y); out.push(read(bt, bt.p1.active[0], bt.p2.active[0])); }
  console.log(label, JSON.stringify(out));
  if (opt.log) console.log(bt.log.filter((l) => l.startsWith(opt.log) || l.includes(opt.log)).filter((l, i, s) => l !== s[i - 1]).join("\n"));
}
const splash = mk("Snorlax", "Gluttony", ["swordsdance", "tackle", "surf", "protect"]);
const M = "move 1";
const M2 = "move 2";
{
// 다운로드
const dl = (foe) => [mk("Porygon-Z", "Download", ["splash"])];
run("download def<spd", dl(), [mk("Snorlax", "Gluttony", ["splash"])], [[M, M]], (_, p) => [p.boosts.atk, p.boosts.spa, p.getStat("def", false, true) , p.opp]);
run("download vs Skarmory(def>spd)", dl(), [mk("Skarmory", "Keen Eye", ["splash"])], [[M, M]], (_, p) => [p.boosts.atk, p.boosts.spa]);
run("download vs substitute lead switch", [mk("Snorlax","Gluttony",["splash"]), mk("Porygon-Z","Download",["splash"])], [mk("Skarmory","Sturdy",["substitute","irondefense"])], [[M, M],["switch 2","move 1"]], (_, p) => [p.species.name, p.boosts.atk, p.boosts.spa]);
run("download after foe iron defense", [mk("Snorlax","Gluttony",["splash"]), mk("Porygon-Z","Download",["splash"])], [mk("Snorlax","Gluttony",["amnesia","splash"])], [[M, M],["switch 2","move 2"]], (_, p) => [p.species.name, p.boosts.atk, p.boosts.spa]);
// 슬로스타트
const rg = mk("Regigigas", "Slow Start", ["splash", "bodypress", "foulplay", "crushgrip"]);
run("slowstart lead counter/spe", [rg], [mk("Snorlax","Gluttony",["splash"])], Array(6).fill([M, M]), (_, p) => [p.abilityState.counter ?? 0, p.getStat("spe")]);
run("slowstart switch-in mid-turn", [splash, rg], [mk("Snorlax","Gluttony",["splash"])], [["switch 2", M], [M, M], [M, M], [M, M], [M, M], [M, M], [M, M]], (_, p) => [p.abilityState.counter ?? 0]);
const dmg = (move, on, turns = 1) => { let hp; run(`slowstart ${move} ${on}`, [mk("Regigigas", on ? "Slow Start" : "Gluttony", ["bodypress","foulplay","crushgrip","hyperbeam"])], [mk("Snorlax","Gluttony",["splash"])], [[move, M]], (_, p, q) => q.maxhp - q.hp); };
for (const m of ["move 1","move 2","move 3","move 4"]) { dmg(m, true); dmg(m, false); }
// 변색
const kec = (i="") => mk("Kecleon", "Color Change", ["splash","substitute"], i);
run("colorchange surf", [mk("Snorlax","Gluttony",["surf"])], [kec()], [[M, M]], (_, p, q) => q.types);
run("colorchange sheerforce flamethrower", [mk("Snorlax","Sheer Force",["flamethrower"])], [kec()], [[M, M]], (_, p, q) => q.types);
run("colorchange multihit", [mk("Cinccino","Skill Link",["bulletseed"])], [kec()], [[M, M]], (_, p, q) => [q.types, q.maxhp - q.hp], { log: "Color Change" });
run("colorchange substitute", [mk("Snorlax","Gluttony",["splash","surf"])], [kec()], [[M, "move 2"], ["move 2", M]], (_, p, q) => [q.types, !!q.volatiles.substitute]);
run("colorchange dragontail", [mk("Snorlax","Gluttony",["dragontail"])], [kec(), splash], [[M, M]], (bt) => bt.p2.pokemon.map((x) => [x.species.name, x.types, x.isActive]));
run("colorchange uturn", [mk("Snorlax","Gluttony",["uturn"]), splash], [kec()], [[M, M]], (_, p, q) => q.types);
// 꾸덕꾸덕굳기
const ht = mk("Heatran", "Water Compaction", ["splash","substitute"], "");
run("compaction surf", [mk("Snorlax","Gluttony",["surf"])], [ht], [[M, M]], (_, p, q) => [q.boosts.def, q.hp]);
run("compaction watershuriken x5", [mk("Cinccino","Skill Link",["watershuriken"])], [ht], [[M, M]], (_, p, q) => [q.boosts.def, q.hp]);
run("compaction moldbreaker", [mk("Snorlax","Mold Breaker",["watergun"])], [ht], [[M, M]], (_, p, q) => q.boosts.def);
run("compaction substitute", [mk("Snorlax","Gluttony",["splash","watergun"])], [ht], [[M, "move 2"], ["move 2", M]], (_, p, q) => q.boosts.def);
}
{
// 특상 (mega)
run("specialorder mega", [mk("Tatsugiri","Storm Drain",["splash"],"Tatsugirinite")], [splash], [["move 1 mega", M]], (_, p) => [p.species.name, p.ability, p.boosts.spa]);
// 텍스처
const pz = mk("Porygon-Z", "Adaptability", ["thunderbolt","conversion","conversion2","splash"]);
run("conversion", [pz], [splash], [["move 2", M], ["move 2", M]], (_, p) => p.types);
run("conversion first=normal", [mk("Porygon-Z","Adaptability",["splash","conversion"])], [splash], [["move 2", M]], (_, p) => p.types);
// 텍스처2
for (const seed of [[1,1,1,1],[2,2,2,2],[3,3,3,3]]) run("conv2 vs surf", [pz], [mk("Snorlax","Gluttony",["surf"])], [["move 3", M]], (_, p) => p.types, { seed });
run("conv2 no last move (faster)", [pz], [mk("Snorlax","Gluttony",["splash"])], [["move 3", M]], (_, p) => p.types, { log: "Conversion" });
run("conv2 through protect", [pz], [mk("Snorlax","Gluttony",["surf","protect"])], [["move 4", M], ["move 3", "move 2"]], (_, p) => p.types);
run("conv2 pixilate return type", [pz], [mk("Sylveon","Pixilate",["hypervoice"])], [["move 4", M], ["move 3", M]], (_, p, q) => [p.types, q.lastMoveUsed?.type]);
run("conv2 after foe switched", [pz], [mk("Snorlax","Gluttony",["surf"]), splash], [["move 4", M], ["move 3", "switch 2"]], (_, p) => p.types);
}
{
// 사령탑·스킬스왑
run("skillswap commander (target)", [mk("Snorlax","Gluttony",["skillswap"])], [mk("Tatsugiri","Commander",["splash"])], [[M, M]], (_, p, q) => [p.ability, q.ability]);
run("skillswap commander (source)", [mk("Tatsugiri","Commander",["skillswap"])], [splash], [[M, "move 1"]], (_, p, q) => [p.ability, q.ability]);
}
{
const gb = mk("Greninja-Bond", "Battle Bond", ["surf","splash","uturn","toxic"]);
const pz = mk("Porygon-Z", "Adaptability", ["thunderbolt","conversion","conversion2","splash"]);
const M2="move 2";
for (const seed of [[1,1,1,1],[5,6,7,8],[9,9,9,9],[4,3,2,1]]) run("conv2 vs surf(2nd turn)", [pz], [mk("Snorlax","Gluttony",["surf","splash"])], [["move 4","move 1"],["move 3","move 2"]], (_, p, q) => [p.types, q.lastMoveUsed.id], { seed });
run("conv2 vs swordsdance", [pz], [mk("Snorlax","Gluttony",["swordsdance"])], [["move 4",M],["move 3",M]], (_, p) => p.types);
}
{
run("slowstart via skillswap", [mk("Snorlax","Gluttony",["skillswap","splash"])], [mk("Regigigas","Slow Start",["splash"])], [[M,M],[M2,M]], (_, p, q) => [p.ability, p.abilityState.counter, q.ability]);
run("download via skillswap", [mk("Snorlax","Gluttony",["skillswap"])], [mk("Porygon-Z","Download",["splash"])], [[M,M]], (_, p, q) => [p.ability, p.boosts.atk, p.boosts.spa]);
run("colorchange status/same type", [mk("Snorlax","Gluttony",["thunderwave","tackle"])], [mk("Kecleon","Color Change",["splash"])], [[M,M],[M2,M]], (_, p, q) => q.types);
run("specialorder switch-in", [splash, mk("Tatsugiri","Special Order",["splash"])], [splash], [["switch 2",M]], (_, p) => p.boosts.spa);
}
{
const karp = () => mk("Magikarp","Swift Swim",["splash"]);
const gb = (moves) => mk("Greninja-Bond", "Battle Bond", moves);
const r = (bt) => [bt.turn, bt.p1.pokemon[0].boosts.atk, !!bt.p1.pokemon[0].bondTriggered, bt.p2.pokemon.map((x) => x.hp), bt.ended];
const rep = (n, t) => Array(n).fill(t);
run("bond normal KO", [gb(["surf"])], [karp(), karp(), karp()], rep(3,["move 1","move 1"]), r);
run("bond last foe KO", [gb(["surf"])], [karp()], rep(2,["move 1","move 1"]), r);
run("bond future sight KO", [gb(["futuresight","splash"])], [karp(), karp()], [["move 1","move 1"],["move 2","move 1"],["move 2","move 1"],["move 1","move 1"],["move 2","move 1"],["move 2","move 1"]], r);
run("bond uturn KO", [gb(["uturn"]), mk("Snorlax","Gluttony",["splash"])], [karp(), karp(), karp()], rep(2,["move 1","move 1"]), (bt) => [bt.p1.pokemon.map((x) => [x.species.name, x.boosts.atk, !!x.bondTriggered, x.isActive]), bt.p2.pokemon.map((x)=>x.hp)]);
}
{
const kec = () => mk("Kecleon", "Color Change", ["splash"]);
const pz = mk("Porygon-Z", "Adaptability", ["thunderbolt","conversion","conversion2","splash"]);
run("conv2 after foe asleep", [mk("Porygon-Z","Adaptability",["spore","conversion2","splash"])], [mk("Snorlax","Gluttony",["surf","swordsdance"])], [["move 3","move 1"],["move 1","move 2"],["move 2","move 2"]], (_, p, q) => [p.types, q.lastMoveUsed?.id, q.status]);
run("conv2 vs missed move", [pz], [mk("Snorlax","Gluttony",["splash","hydropump"])], [["move 4","move 2"],["move 3","move 1"]], (_, p, q) => [p.types, q.lastMoveUsed?.id]);
run("conv2 vs weatherball in rain", [mk("Porygon-Z","Adaptability",["raindance","conversion2","splash"])], [mk("Snorlax","Gluttony",["weatherball","splash"])], [["move 1","move 1"],["move 2","move 2"]], (_, p, q) => [p.types, q.lastMoveUsed?.id]);
run("wanderingspirit vs commander", [mk("Snorlax","Wandering Spirit",["splash"])], [mk("Tatsugiri","Commander",["tackle"])], [["move 1","move 1"]], (_, p, q) => [p.ability, q.ability]);
run("magicbounce conv2", [pz], [mk("Hatterene","Magic Bounce",["splash"])], [["move 4","move 1"],["move 3","move 1"]], (_, p, q) => [p.types, q.types]);
}
{
run("colorchange future sight", [mk("Snorlax","Gluttony",["futuresight","splash"])], [mk("Kecleon","Color Change",["splash"])], [["move 1","move 1"],["move 2","move 1"],["move 2","move 1"]], (_, p, q) => [q.types, q.maxhp - q.hp]);
}
