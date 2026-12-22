// 8.5 B10 설계 — 힘껏펀치 Showdown(bbd68c4f) 장면 실행. node b10-design-sd.cjs <SD 빌드 폴더>  (빌드: 8.3 D3-덤프파일/showdown-build.cjs)
const { Battle, Teams } = require(process.argv[2] + "/dist/sim");
const mk = (sp, ab, mvs, item) => `${sp}${item ? " @ " + item : ""}\nAbility: ${ab}\nLevel: 50\n${mvs.map((m) => "- " + m).join("\n")}`;
const bench = "Snorlax\nAbility: Gluttony\nLevel: 50\n- Swords Dance";
// [이름, a종, a특성, a기술들, b종, b특성, b기술들, 옵션, 턴별 [a번호,b번호]]
const FP = ["Focus Punch", "Stomping Tantrum"], B = ["Swords Dance", "Body Slam", "Fake Out", "Counter", "Endeavor"];
const S = [
  ["1 상대 변화기: 힘껏펀치 성공", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, {}, [[0, 0]]],
  ["2 상대 누르기에 맞음", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, {}, [[0, 1]]],
  ["3 대타가 대신 맞음", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, { sub: 60 }, [[0, 1]]],
  ["4 상대 기술이 빗나감", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, { miss: 1 }, [[0, 1]]],
  ["5 상대 기술이 무효(고스트)", "Gengar", "Cursed Body", FP, "Whimsicott", "Prankster", B, {}, [[0, 1]]],
  ["6 속이기(풀죽음 시도) + 불굴의마음", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, {}, [[0, 2]]],
  ["7 맞은 다음 턴 분함의발구르기", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, {}, [[0, 1], [1, 0]]],
  ["7b (대조) 성공한 다음 턴 분함의발구르기", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, {}, [[0, 0], [1, 0]]],
  ["8 카운터(−5)보다 먼저 나감", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, {}, [[0, 3]]],
  ["9 죽기살기에 맞음", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, { aHp: 150, bHp: 30 }, [[0, 4]]],
  ["10 대타 + 누르기 다음 턴 (대타 유지)", "Lucario", "Steadfast", FP, "Whimsicott", "Prankster", B, { sub: 60 }, [[0, 1], [0, 0]]],
];
for (const [name, asp, aab, am, bsp, bab, bm, o, plan] of S) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { team: Teams.import([mk(asp, aab, am), bench].join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([mk(bsp, bab, bm), bench].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  const orig = b.randomChance.bind(b);
  b.randomizer = (d) => d; b.randomChance = (n, d) => (o.miss && d === 100 && n < 100 ? false : (n === 1 && (d === 24 || d === 8 || d === 10)) ? false : d === 100 && n === 100 ? true : orig(n, d));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (o.miss) { d.boosts.accuracy = -6; a.boosts.evasion = 6; }
  if (o.sub) { a.addVolatile("substitute"); a.volatiles.substitute.hp = o.sub; }
  if (o.aHp) a.sethp(o.aHp); if (o.bHp) d.sethp(o.bHp);
  const rows = [];
  for (const [x, y] of plan) { const bh = d.hp, ah = a.hp; const n0 = b.log.length; b.makeChoices(`move ${x + 1}`, `move ${y + 1}`);
    const L = b.log.slice(n0).filter((l, i, arr) => l !== arr[i - 1]).filter((l) => /cant|singleturn|flinch|fail|immune|miss|Substitute|-damage/.test(l)).map((l) => l.replace(/\|\[from\].*/, ""));
    rows.push(`t: aΔ${a.hp - ah} bΔ${d.hp - bh}`); name === "x" || console.log("   ", L.join(" ; ").slice(0, 330)); }
  console.log(`${name} | ${rows.join(" | ")} | a.sub=${a.volatiles.substitute?.hp ?? "-"} FP pp=${a.moveSlots[0].pp} spe=${a.boosts.spe} aHp=${a.hp} bHp=${d.hp}`);
}
