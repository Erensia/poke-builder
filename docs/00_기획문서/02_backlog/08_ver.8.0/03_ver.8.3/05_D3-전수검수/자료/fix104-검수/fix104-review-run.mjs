// fix-104 검수 — SD(965a535) vs 엔진 runTurn. node fix104-review-run.mjs <SD 빌드> <저장소...>
// 최대 난수(엔진 0.999, SD randomizer = 최댓값), 급소 없음. 기본 a = 팬텀(빠름), b = 레파르다스(흉내쟁이). 경로에 "f104-rec"가 있으면 "설계", "f104-ext"면 "권고".
// prep.last: 시작 전 배틀의 "직전 기술"을 직접 넣는다. prep.gravity / prep.psy / prep.sun: 시작 전 필드.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const toID = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const P = (ko, en) => [ko, en];
const M = {
  속이기: P("속이기", "Fake Out"), 폴터: P("폴터가이스트", "Poltergeist"), 오로라: P("오로라베일", "Aurora Veil"),
  미래: P("미래예지", "Future Sight"), 몸박: P("깨물어부수기", "Crunch"),
  흉내: P("흉내쟁이", "Copycat"), 솔빔: P("솔라빔", "Solar Beam"), 칼춤: P("칼춤", "Swords Dance"), 쾌청: P("쾌청", "Sunny Day"),
  메테오: P("메테오빔", "Meteor Beam"), 날기: P("공중날기", "Fly"), 앙코르: P("앙코르", "Encore"), 사슬: P("사슬묶기", "Disable"),
  고스트: P("고스트다이브", "Phantom Force"), 방어: P("방어", "Protect"), 구멍: P("구멍파기", "Dig"), 일렉: P("일렉트로빔", "Electro Shot"),
};
const SP = { 마릴리: P("마릴리", "Azumarill"), 파이어로: P("파이어로", "Talonflame"), 팬텀: P("팬텀", "Gengar"), 레파: P("레파르다스", "Liepard"), 키키링: P("키키링", "Farigiraf"), 잠만보: P("잠만보", "Snorlax") };
const AB = { 정신력: P("정신력", "Inner Focus"), 질풍: P("질풍날개", "Gale Wings"), 부유: P("부유", "Levitate"), 유연: P("유연", "Limber"), 짓궂: P("짓궂은마음", "Prankster"), 테일: P("테일아머", "Armor Tail"), 프레셔: P("프레셔", "Pressure"), 지방: P("두꺼운지방", "Thick Fat") };
const S = [];
const add = (id, a, b, plan, prep = {}) => S.push({ id, a, b, plan, prep });
const A0 = { s: SP.팬텀, a: AB.부유 }, B0 = { s: SP.레파, a: AB.유연 };

add("1·2 §0 상대 솔라빔 준비 → 같은 턴 흉내쟁이 / 2턴째", { ...A0, moves: [M.솔빔, M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [1, 0], [1, 1]]);
add("3 맑음 + 흉내쟁이 → 솔라빔", { ...A0, moves: [M.쾌청, M.솔빔] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 1], [1, 0]]);
add("4 흉내쟁이 → 메테오빔 / 2턴째", { ...A0, moves: [M.메테오, M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [1, 0]]);
add("5 흉내쟁이 → 공중날기 / 2턴째(a가 먼저 b를 침)", { ...A0, moves: [M.날기, M.솔빔] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 0]]);
add("5b 흉내쟁이 → 구멍파기 / 2턴째 a 섀도…(대신 솔라빔)", { ...A0, moves: [M.구멍, M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [1, 0]]);
add("6 중력 중 흉내쟁이 → 공중날기", { s: SP.잠만보, a: AB.지방, moves: [M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 1]], { last: M.날기, gravity: true });
add("6c 대조 중력 없음 흉내쟁이 → 공중날기", { s: SP.잠만보, a: AB.지방, moves: [M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 1]], { last: M.날기 });
add("Q1 짓궂은마음 흉내쟁이 → 솔라빔, 상대 테일아머 / 2턴째", { s: SP.키키링, a: AB.테일, moves: [M.칼춤] }, { ...B0, a: AB.짓궂, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 1]], { last: M.솔빔 });
add("Q2 짓궂은마음 흉내쟁이 → 솔라빔, 사이코필드 / 2턴째", { s: SP.키키링, a: AB.지방, moves: [M.칼춤] }, { ...B0, a: AB.짓궂, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 1]], { last: M.솔빔, psy: true });
add("Q3 대조 짓궂은마음 흉내쟁이 → 솔라빔(맑음), 테일아머", { s: SP.키키링, a: AB.테일, moves: [M.칼춤] }, { ...B0, a: AB.짓궂, moves: [M.흉내, M.칼춤] }, [[0, 0]], { last: M.솔빔, sun: true });
add("Q4 대조 짓궂은마음 흉내쟁이 → 메테오빔, 테일아머", { s: SP.키키링, a: AB.테일, moves: [M.칼춤] }, { ...B0, a: AB.짓궂, moves: [M.흉내, M.칼춤] }, [[0, 0]], { last: M.메테오 });
add("Q5 짓궂은마음 흉내쟁이 → 일렉트로빔(비 아님), 테일아머", { s: SP.키키링, a: AB.테일, moves: [M.칼춤] }, { ...B0, a: AB.짓궂, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 1]], { last: M.일렉 });
add("R 프레셔 상대에게 흉내쟁이 → 솔라빔 / 2턴째", { s: SP.잠만보, a: AB.프레셔, moves: [M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [0, 1]], { last: M.솔빔 });
add("E1 흉내쟁이 → 솔라빔 준비 뒤 같은 턴 앙코르(a 느림) / 2턴째 / 3턴째", { s: SP.잠만보, a: AB.지방, moves: [M.앙코르, M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [1, 1], [1, 1]], { last: M.솔빔 });
add("E2 흉내쟁이 → 솔라빔 준비 뒤 같은 턴 사슬묶기(a 느림) / 2턴째 / 3턴째", { s: SP.잠만보, a: AB.지방, moves: [M.사슬, M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0], [1, 1], [1, 0]], { last: M.솔빔 });
add("E3 2턴째 발사 뒤 앙코르(a 느림) / 다음 턴", { s: SP.잠만보, a: AB.지방, moves: [M.앙코르, M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[1, 0], [0, 1], [1, 1]], { last: M.솔빔 });
add("C 구애스카프 흉내쟁이 → 솔라빔 / 2턴째 / 3턴째 칼춤 시도", { ...A0, moves: [M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤], item: P("구애스카프", "Choice Scarf") }, [[0, 0], [0, 0], [0, 1]], { last: M.솔빔 });
add("L 흉내쟁이 → 솔라빔 준비 뒤 a(느림)의 흉내쟁이", { s: SP.잠만보, a: AB.지방, moves: [M.흉내] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0]], { last: M.솔빔 });
add("X1 별건 확인: 질풍날개 공중날기(직접) → 테일아머 / 2턴째", { s: SP.키키링, a: AB.테일, moves: [M.칼춤] }, { s: SP.파이어로, a: AB.질풍, moves: [M.날기, M.칼춤] }, [[0, 0], [0, 0]]);
add("X2 별건 확인: 미래예지 직후 흉내쟁이", { ...A0, moves: [M.미래] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0]], { last: M.칼춤 });
add("U1 Q1 확인: 속이기(a, 첫 턴) 직후 흉내쟁이", { ...A0, moves: [M.속이기] }, { ...B0, a: AB.정신력, moves: [M.흉내, M.칼춤] }, [[0, 0]]);
add("U2 Q1 확인: 흉내쟁이 → 폴터가이스트(상대 도구 있음)", { s: SP.마릴리, a: AB.지방, moves: [M.칼춤], item: P("먹다남은음식", "Leftovers") }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0]], { last: M.폴터 });
add("U3 Q1 확인: 설경 중 흉내쟁이 → 오로라베일", { s: SP.잠만보, a: AB.지방, moves: [M.칼춤] }, { ...B0, moves: [M.흉내, M.칼춤] }, [[0, 0]], { last: M.오로라, snow: true });

const filler = { s: SP.잠만보, a: AB.지방, moves: [M.칼춤] };
function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: 0 HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([sc.a, filler].map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([sc.b, filler].map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const a = b.p1.active[0], d = b.p2.active[0], p = sc.prep;
  if (p.gravity) b.field.addPseudoWeather("gravity", a);
  if (p.psy) b.field.setTerrain("psychicterrain", a);
  if (p.sun) b.field.setWeather("sunnyday", a);
  if (p.snow) b.field.setWeather("snowscape", a);
  if (p.last) b.lastMove = Dex.getActiveMove(toID(p.last[1]));
  const out = [];
  sc.plan.forEach(([ac, dc], turn) => {
    const n0 = b.log.length, ah0 = a.hp, dh0 = d.hp;
    let note = "";
    const tries = [[`move ${ac + 1}`, `move ${dc + 1}`], [`move ${ac + 1}`, "default"], ["default", `move ${dc + 1}`], ["default", "default"]];
    for (const [i, [x, y]] of tries.entries()) {
      try { b.makeChoices(x, y); if (i) note = `[선택 대체 ${x} / ${y}] `; break; } catch (e) { b.p1.clearChoice?.(); b.p2.clearChoice?.(); }
    }
    const log = b.log.slice(n0).filter((l) => /^\|(move|-prepare|-fail|cant|-activate|-miss|-boost|-start|-end|-immune|-anim|-sidestart|-damage)\|/.test(l)).map((l) => l.replace(/p[12]a: /g, "")).join(" ");
    const dis = b.p2.activeRequest?.active?.[0]?.moves.map((m) => m.id + (m.disabled ? "(불가)" : "")).join(",") || "-";
    out.push(`T${turn + 1} a피해=${ah0 - a.hp} b피해=${dh0 - d.hp} b.spa=${d.boosts.spa} 준비=${d.volatiles.twoturnmove ? d.volatiles.twoturnmove.move : "-"} last=${b.lastMove?.id ?? "-"} bLast=${d.lastMove?.id ?? "-"} encore=${d.volatiles.encore?.move ?? "-"} disable=${d.volatiles.disable?.move ?? "-"} choice=${d.volatiles.choicelock?.move ?? "-"} pp=${d.moveSlots.map((s) => s.id + ":" + s.pp).join(",")} 다음선택=${dis} :: ${note}${log}`);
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
  const A = [sc.a, filler].map(mk), D = [sc.b, filler].map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  const p = sc.prep;
  if (p.gravity) st.gravityTurnsRemaining = 5;
  if (p.psy) { st.field = "사이코필드"; st.fieldTurnsRemaining = 5; }
  if (p.sun) { st.weather = "쾌청"; st.weatherTurnsRemaining = 5; }
  if (p.snow) { st.weather = "눈"; st.weatherTurnsRemaining = 5; }
  if (p.last) st.lastMoveUsedId = p.last[0];
  st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
  const out = [];
  sc.plan.forEach(([ac, dc], turn) => {
    const ah0 = st.a.currentHp, dh0 = st.b.currentHp;
    const o = E.rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: D[0].moves[dc] }, rnd);
    st = o.nextState ?? o.partialResult;
    const acts = (o.result?.actions ?? []).map((x) => `${x.actor}:${x.move?.name}${x.copycatCalledMoveName ? "(흉내→" + x.copycatCalledMoveName + ")" : ""}${x.charging ? "[준비]" : ""}${x.blockedReason ? "[" + x.blockedReason + (x.moveRestrictionKind ? ":" + x.moveRestrictionKind : "") + "]" : ""}${x.hit === false ? "[빗나감]" : ""}${x.encoreSetFailed ? "[앙코르실패]" : ""}${x.setEncoreMoveName ? "[앙코르:" + x.setEncoreMoveName + "]" : ""}${x.disableSetFailed ? "[사슬실패]" : ""}${x.setDisabledMoveName ? "[사슬:" + x.setDisabledMoveName + "]" : ""}${x.selfStatRises?.length ? "[상승" + JSON.stringify(x.selfStatRises) + "]" : ""}${x.damage ? " 피해" + x.damage : ""}`).join(" ");
    const v = st.b.volatile.active;
    out.push(`T${turn + 1} a피해=${ah0 - st.a.currentHp} b피해=${dh0 - st.b.currentHp} b.spa=${st.b.stages.spa} 준비=${st.b.chargingMoveId ?? "-"} last=${st.lastMoveUsedId ?? "-"} bLast=${st.b.lastMoveId ?? "-"}/${st.b.streakMoveId ?? "-"} encore=${v.encore?.moveId ?? "-"} disable=${v.disable?.moveId ?? "-"} choice=${st.b.choiceLockedMoveId ?? "-"} pp=${Object.entries(st.b.remainingPp).map(([k, x]) => k + ":" + x).join(",")} :: ${acts}`);
  });
  return out;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { runSD(sc).forEach((l) => console.log(`  SD   ${l}`)); } catch (e) { console.log("  SD ERR " + e.stack.slice(0, 300)); }
  for (const E of engines) {
    const tag = /f104-rec/.test(E.root) ? "설계" : /f104-ext/.test(E.root) ? "권고" : "기준";
    try { runEN(E, sc).forEach((l) => console.log(`  ${tag} ${l}`)); } catch (e) { console.log(`  ${tag} ERR ` + e.stack.slice(0, 400)); }
  }
}
for (const E of engines) await E.server.close();
