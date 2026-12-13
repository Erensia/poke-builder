// fix-100 설계 실측 — SD(965a535) vs 엔진 runTurn. node fix100-probe.mjs <SD 빌드 폴더> <저장소 절대 경로>
// p0(엔진 포인트 0 / SD 노력치 0·Lv50), 최대 난수, 급소 없음.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const S = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");

// 종·특성·기술·도구는 [한글, 영문]
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const SNORLAX = ["잠만보", "Snorlax"], THICK = ["두꺼운지방", "Thick Fat"], SD_ = ["칼춤", "Swords Dance"], LEFT = ["먹다남은음식", "Leftovers"];
const cases = [
  ["S28 탁쳐서떨구기 × 단단한발톱", mon(["나이킹", "Perrserker"], ["단단한발톱", "Tough Claws"], [["탁쳐서떨구기", "Knock Off"]]), mon(SNORLAX, THICK, [SD_], LEFT), {}],
  ["S30 매지션 → 대타(단타)", mon(["마폭시", "Delphox"], ["매지션", "Magician"], [["화염방사", "Flamethrower"]]), mon(["프테라", "Aerodactyl"], ["프레셔", "Pressure"], [["대타출동", "Substitute"]], LEFT), {}],
  ["S30c 매지션 → 본체(대조)", mon(["마폭시", "Delphox"], ["매지션", "Magician"], [["화염방사", "Flamethrower"]]), mon(["프테라", "Aerodactyl"], ["프레셔", "Pressure"], [SD_], LEFT), {}],
  ["S30f 매지션 × 내던지기", mon(["마폭시", "Delphox"], ["매지션", "Magician"], [["내던지기", "Fling"]], ["검은안경", "Black Glasses"]), mon(["프테라", "Aerodactyl"], ["프레셔", "Pressure"], [SD_], LEFT), {}],
  ["S32 분화 HP 97", mon(["파라블레이즈", "Ceruledge"], ["타오르는불꽃", "Flash Fire"], [["분화", "Eruption"]]), mon(SNORLAX, THICK, [SD_]), { hpA: 97 }],
  ["S33 그래스필드 × 구멍파기 중", mon(["한카리아스", "Garchomp"], ["까칠한피부", "Rough Skin"], [["구멍파기", "Dig"]]), mon(SNORLAX, THICK, [SD_]), { hpA: 50, grassy: true }],
  ["S33c 그래스필드 × 대기(대조)", mon(["한카리아스", "Garchomp"], ["까칠한피부", "Rough Skin"], [SD_]), mon(SNORLAX, THICK, [SD_]), { hpA: 50, grassy: true }],
];

function runSD([, A, B, p]) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import(t(A)) });
  b.setPlayer("p2", { team: Teams.import(t(B)) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (p.hpA) a.sethp(p.hpA);
  if (p.grassy) b.field.setTerrain("grassyterrain", d);
  const d0 = d.hp;
  b.makeChoices("move 1", "move 1");
  return `A ${a.hp}/${a.maxhp} 도구 ${a.item || "-"} | B ${d0}→${d.hp} 도구 ${d.item || "-"}`;
}
function runEN([, A, B, p]) {
  const points = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [m.moves[0][0], null, null, null], ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points }, moves: m.moves.map((x) => data.getMove(x[0])) });
  const a = mk(A), b = mk(B), rnd = () => 0.999;
  let st = S.createBattleState({ a: { slots: [a.slot], movesList: [a.moves] }, b: { slots: [b.slot], movesList: [b.moves] } }, rnd);
  if (p.hpA) st.a.currentHp = p.hpA;
  if (p.grassy) { st.field = "그래스필드"; st.fieldTurnsRemaining = 5; }
  st.a.accuracyStages.accuracy = 6;
  const d0 = st.b.currentHp;
  const o = rt.runTurn(st, { kind: "move", move: a.moves[0] }, { kind: "move", move: b.moves[0] }, rnd);
  st = o.nextState;
  const dmg = o.result.actions.find((x) => x.actor === "a")?.damage;
  return `A ${st.a.currentHp}/${st.a.maxHp} 도구 ${st.a.currentItemId ?? "-"} | B ${d0}→${st.b.currentHp} 도구 ${st.b.currentItemId ?? "-"} (피해 ${dmg})`;
}
for (const c of cases) {
  console.log("## " + c[0]);
  for (const [label, fn] of [["SD  ", runSD], ["엔진", runEN]]) {
    try { console.log(`  ${label} ${fn(c)}`); } catch (e) { console.log(`  ${label} ERR ${e.message.slice(0, 160)}`); }
  }
}
await server.close();
