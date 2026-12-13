// fix-101 검수 — SD(965a535) vs 엔진 runTurn. node fix101-review-run.mjs <SD 빌드> <저장소...>
// p0, 최대 난수(엔진 0.999), 급소 없음. a = 팬텀(빠름), b = 잠만보. 경로 이름에 "f101"이 있으면 "패치"로 표시한다.
// 잠듦(sleep: true)은 매 턴 앞에서 다시 깊게 잠재운다(깨어남 일정 차이를 없앤다).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const toID = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const P = (ko, en) => [ko, en];
const M = {
  앙코르: P("앙코르", "Encore"), 칼춤: P("칼춤", "Swords Dance"), 방어: P("방어", "Protect"), 사슬: P("사슬묶기", "Disable"), 트집: P("트집", "Torment"),
  잠꼬대: P("잠꼬대", "Sleep Talk"), 흉내: P("흉내쟁이", "Copycat"), 몸박: P("깨물어부수기", "Crunch"), 솔빔: P("솔라빔", "Solar Beam"), 비장: P("비장의무기", "Last Resort"),
  섀볼: P("섀도볼", "Shadow Ball"), 원한: P("원한", "Spite"), 기습: P("기습", "Sucker Punch"),
};
const A0 = { s: P("팬텀", "Gengar"), a: P("부유", "Levitate") };
const B0 = { s: P("잠만보", "Snorlax"), a: P("두꺼운지방", "Thick Fat") };
const S = [];
// plan: [a 기술 번호, b 기술 번호] 턴별. prep: sleepB, ppB {기술 키: pp}, itemB
const add = (id, aMoves, bMoves, plan, prep = {}) => S.push({ id, aMoves, bMoves, plan, prep });

add("E1 잠꼬대(→칼춤) 뒤 앙코르", [M.칼춤, M.앙코르], [M.잠꼬대, M.칼춤], [[0, 0], [1, 0]], { sleepB: true });
add("E2 흉내쟁이(→칼춤) 뒤 앙코르", [M.칼춤, M.앙코르], [M.흉내, M.칼춤], [[0, 0], [1, 1]]);
add("E3 직전 기술이 앙코르(방어에 막힘) 뒤 앙코르", [M.방어, M.앙코르], [M.앙코르, M.칼춤], [[0, 0], [1, 1]]);
add("E4 직전 기술 PP 0 뒤 앙코르", [M.방어, M.앙코르], [M.칼춤, M.몸박], [[0, 0], [1, 1]], { ppB: { 칼춤: 1 } });
add("E5 앙코르 중 PP 0", [M.방어, M.앙코르, M.칼춤], [M.칼춤, M.몸박], [[0, 0], [1, 0], [2, 1]], { ppB: { 칼춤: 2 } });
add("대조 칼춤(PP 남음) 뒤 앙코르", [M.방어, M.앙코르], [M.칼춤, M.몸박], [[0, 0], [1, 1]]);
add("L1 잠꼬대 뒤 사슬묶기", [M.칼춤, M.사슬], [M.잠꼬대, M.칼춤], [[0, 0], [1, 0]], { sleepB: true });
add("L2 트집 + 잠꼬대 연속", [M.트집, M.칼춤], [M.잠꼬대, M.칼춤], [[0, 0], [1, 0]], { sleepB: true });
add("L3 구애스카프 잠꼬대", [M.칼춤], [M.잠꼬대, M.칼춤], [[0, 0]], { sleepB: true, itemB: P("구애스카프", "Choice Scarf") });
// 검수 추가 — 기록 시점(설계 범위 밖으로 남는 경로)
add("X1 흉내쟁이 실패(방어는 못 따라 함) 뒤 앙코르", [M.칼춤, M.방어, M.앙코르], [M.칼춤, M.흉내], [[0, 0], [1, 1], [2, 0]]);
add("X2 솔라빔 모으는 턴 뒤 앙코르", [M.칼춤, M.앙코르], [M.칼춤, M.솔빔], [[0, 0], [0, 1], [1, 1]]);
// Q3 — 사슬묶기의 PP 0 조건
add("D1 직전 기술 PP 0 뒤 사슬묶기", [M.방어, M.사슬], [M.칼춤, M.몸박], [[0, 0], [1, 1]], { ppB: { 칼춤: 1 } });
add("D1c 대조 PP 남음 뒤 사슬묶기", [M.방어, M.사슬], [M.칼춤, M.몸박], [[0, 0], [1, 1]]);
// 메트로놈 도구 연속(설계 시험 9) — 잠꼬대가 같은 공격기를 두 번 부름
add("X4 기습 실패(상대가 먼저 움직임) 뒤 앙코르", [M.칼춤, M.앙코르], [M.칼춤, M.기습], [[0, 0], [0, 1], [1, 0]]);
add("X5 구애스카프 기습 실패 → 다음 턴 칼춤 선택", [M.칼춤], [M.기습, M.칼춤], [[0, 0], [0, 1]], { itemB: P("구애스카프", "Choice Scarf") });
add("X6 구애스카프 솔라빔 모으는 턴 → 다음 턴(발사)", [M.칼춤], [M.솔빔, M.칼춤], [[0, 0], [0, 0]], { itemB: P("구애스카프", "Choice Scarf") });
add("T9 메트로놈 도구 + 잠꼬대 → 몸통박치기 두 번", [M.방어, M.칼춤], [M.잠꼬대, M.몸박], [[1, 0], [1, 0]], { sleepB: true, healA: true, itemB: P("메트로놈", "Metronome") });
add("T9n 대조 도구 없음 직접 두 번", [M.방어, M.칼춤], [M.잠꼬대, M.몸박], [[1, 1], [1, 1]], { healA: true });
add("T9c 대조 메트로놈 도구 + 직접 몸통박치기 두 번", [M.방어, M.칼춤], [M.잠꼬대, M.몸박], [[1, 1], [1, 1]], { healA: true, itemB: P("메트로놈", "Metronome") });

const filler = { s: P("잠만보", "Snorlax"), a: P("두꺼운지방", "Thick Fat"), moves: [M.칼춤] };

function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: 0 HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  const A = { ...A0, moves: sc.aMoves }, B = { ...B0, moves: sc.bMoves, item: sc.prep.itemB };
  b.setPlayer("p1", { team: Teams.import([A, filler].map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([B, filler].map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const a = b.p1.active[0], d = b.p2.active[0], p = sc.prep;
  for (const [k, v] of Object.entries(p.ppB ?? {})) d.getMoveData(toID(M[k][1])).pp = v;
  const out = [];
  sc.plan.forEach(([ac, dc], turn) => {
    if (p.sleepB && turn >= (p.sleepFrom ?? 0)) { if (d.status !== "slp") d.setStatus("slp"); d.statusState.time = 5; d.statusState.startTime = 5; }
    if (p.healA) a.sethp(a.maxhp);
    const n0 = b.log.length, ah0 = a.hp;
    let note = "";
    try { b.makeChoices(`move ${ac + 1}`, `move ${dc + 1}`); } catch (e) {
      const why = b.p2.activeRequest?.active?.[0]?.moves.map((m) => m.id + (m.disabled ? "(불가)" : "")).join(",");
      note = `[b ${dc + 1}번 선택 불가 — 선택지 ${why} → b는 고를 수 있는 첫 기술] `;
      b.makeChoices(`move ${ac + 1}`, "default");
    }
    const log = b.log.slice(n0).filter((l) => /^\|(move|-start|-end|-fail|cant|-activate)\|/.test(l)).map((l) => l.replace(/p[12]a: /g, "")).join(" ");
    const dis = b.p2.activeRequest?.active?.[0]?.moves.filter((m) => m.disabled).map((m) => m.id).join(",") || "-";
    out.push(`T${turn + 1} a피해=${ah0 - a.hp} last=${d.lastMove?.id ?? "-"} encore=${d.volatiles.encore?.move ?? "-"} disable=${d.volatiles.disable?.move ?? "-"} choice=${d.volatiles.choicelock?.move ?? "-"} pp=${d.moveSlots.map((s) => s.id + ":" + s.pp).join(",")} 다음선택불가=${dis} :: ${note}${log}`);
  });
  return out;
}

const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => E.data.getMove(x[0])) });
  const A = [{ ...A0, moves: sc.aMoves }, filler].map(mk), D = [{ ...B0, moves: sc.bMoves, item: sc.prep.itemB }, filler].map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  const p = sc.prep;
  for (const [k, v] of Object.entries(p.ppB ?? {})) st.b.remainingPp[M[k][0]] = v;
  st.a.accuracyStages.accuracy = 6;
  const out = [];
  sc.plan.forEach(([ac, dc], turn) => {
    if (p.sleepB && turn >= (p.sleepFrom ?? 0)) st.b.status = { condition: "sleep", turnsElapsed: 0 };
    if (p.healA) st.a.currentHp = st.a.maxHp;
    const o = E.rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, rnd);
    st = o.nextState ?? o.partialResult;
    const acts = (o.result?.actions ?? []).map((x) => `${x.actor}:${x.move?.name}${x.sleepTalkCalledMoveName ? "→" + x.sleepTalkCalledMoveName : ""}${x.copycatCalledMoveName ? "→" + x.copycatCalledMoveName : ""}${x.blocked ? "[" + x.blocked + (x.moveRestrictionKind ? ":" + x.moveRestrictionKind : "") + "]" : ""}${x.encoreSetFailed ? "[앙코르실패]" : ""}${x.setEncoreMoveName ? "[앙코르:" + x.setEncoreMoveName + "]" : ""}${x.disableSetFailed ? "[사슬실패]" : ""}${x.setDisabledMoveName ? "[사슬:" + x.setDisabledMoveName + "]" : ""}${x.damage ? " 피해" + x.damage : ""}`).join(" ");
    const v = st.b.volatile.active;
    out.push(`T${turn + 1} last=${st.b.lastMoveId ?? "-"} encore=${v.encore?.moveId ?? "-"}${v.encore ? "(" + v.encore.turnsRemaining + ")" : ""} disable=${v.disable?.moveId ?? "-"} choice=${st.b.choiceLockedMoveId ?? "-"} streak=${st.b.lastMoveStreak ?? "-"} pp=${Object.entries(st.b.remainingPp).map(([k, x]) => k + ":" + x).join(",")} :: ${acts}`);
  });
  return out;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { runSD(sc).forEach((l) => console.log(`  SD   ${l}`)); } catch (e) { console.log("  SD ERR " + e.message.slice(0, 200)); }
  for (const E of engines) {
    const tag = /f101-rec/.test(E.root) ? "설계" : /f101-ext/.test(E.root) ? "권고" : "기준";
    try { runEN(E, sc).forEach((l) => console.log(`  ${tag} ${l}`)); } catch (e) { console.log(`  ${tag} ERR ` + e.stack.slice(0, 300)); }
  }
}
for (const E of engines) await E.server.close();
