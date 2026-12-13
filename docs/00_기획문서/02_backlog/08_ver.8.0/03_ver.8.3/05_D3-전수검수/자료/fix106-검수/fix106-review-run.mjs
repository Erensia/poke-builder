// fix-106 검수 — SD(965a535) vs 엔진 runTurn, 여러 턴. node fix106-review-run.mjs <SD 빌드> <저장소...>
// 최대 난수(엔진 0.999, SD randomizer = 최댓값), 급소 없음. a = 검사 대상, b = 상대(클레피/아머까오 — 피해를 버틴다).
// 턴마다: a의 행동 결과(SD 로그 / 엔진 blockedReason), 다음 턴 a가 고를 수 있는 기술(SD request disabled / 엔진 화면 battleRules / 엔진 AI selectableMoves), 사용 기록.
// SD에서 a가 고르려는 기술이 선택 불가면 "선택불가"로 적고 sdAlt(없으면 default)를 낸다. 경로에 "f106-rec"이면 "설계", "f106-ext"면 "권고".
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const P = (ko, en) => [ko, en];
const M = {
  해머: P("거대해머", "Gigaton Hammer"), 칼춤: P("칼춤", "Swords Dance"), 잠꼬대: P("잠꼬대", "Sleep Talk"), 앙코르: P("앙코르", "Encore"),
  속이기: P("속이기", "Fake Out"), 도발: P("도발", "Taunt"), 비장: P("비장의무기", "Last Resort"), 기습: P("기습", "Sucker Punch"), 보이스: P("하이퍼보이스", "Hyper Voice"),
};
const SP = { 두드리짱: P("두드리짱", "Tinkaton"), 클레피: P("클레피", "Klefki"), 잠만보: P("잠만보", "Snorlax"), 아머까오: P("아머까오", "Corviknight") };
const AB = { 마이: P("마이페이스", "Own Tempo"), 짓궂: P("짓궂은마음", "Prankster"), 지방: P("두꺼운지방", "Thick Fat"), 통찰: P("통찰", "Frisk") };
const mon = (s, a, moves) => ({ s, a, moves });
const TINK = (moves) => mon(SP.두드리짱, AB.마이, moves);
const LAX = (moves) => mon(SP.잠만보, AB.지방, moves);
const KLEF = (moves) => mon(SP.클레피, AB.짓궂, moves);
const CORV = mon(SP.아머까오, AB.통찰, [M.칼춤]);
const S = [];
// turns: [a 행동, b 행동, sdAlt?] — 행동은 기술 키 또는 "sw2"/"sw1"(교체해 둘째/첫째 슬롯을 낸다)
const add = (id, a, b, turns, prep = {}) => S.push({ id, a, b, turns, prep });
const T_H = TINK([M.해머, M.칼춤]);
add("G1 해머 → 해머(강제) → 해머", [T_H, LAX([M.칼춤])], [KLEF([M.칼춤])], [["해머", "칼춤"], ["해머", "칼춤", "move 2"], ["해머", "칼춤"]]);
add("G1b 해머 → 칼춤 → 해머", [T_H, LAX([M.칼춤])], [KLEF([M.칼춤])], [["해머", "칼춤"], ["칼춤", "칼춤"], ["해머", "칼춤"]]);
add("H1 잠꼬대→해머(잠듦) → 깨어나 해머", [TINK([M.잠꼬대, M.해머]), LAX([M.칼춤])], [KLEF([M.칼춤])], [["잠꼬대", "칼춤"], ["해머", "칼춤"]], { aSleep: true });
add("H2 해머 → 풀죽음(속이기) → 해머", [T_H, LAX([M.칼춤])], [KLEF([M.칼춤]), KLEF([M.속이기, M.칼춤])], [["해머", "sw2"], ["칼춤", "속이기"], ["해머", "칼춤"]]);
add("H4 해머 → 상대 짓궂은마음 앙코르가 같은 턴 강제 → 발버둥 → 해머(앙코르 중)", [T_H, LAX([M.칼춤])], [KLEF([M.칼춤, M.앙코르])], [["해머", "칼춤"], ["칼춤", "앙코르"], ["발버둥", "칼춤"], ["해머", "칼춤"]]);
add("G5 해머 → 교체 → 복귀 → 해머", [T_H, LAX([M.칼춤])], [KLEF([M.칼춤])], [["해머", "칼춤"], ["sw2", "칼춤"], ["sw1", "칼춤"], ["해머", "칼춤"]]);
add("P4a 구애스카프 해머 → 다음 턴 → 그다음 턴", [{ ...T_H, item: P("구애스카프", "Choice Scarf") }, LAX([M.칼춤])], [KLEF([M.칼춤])], [["해머", "칼춤"], ["발버둥", "칼춤"], ["해머", "칼춤"]]);
add("P4b 해머 → 상대 짓궂은마음 도발(칼춤 막힘) → 다음 턴", [T_H, LAX([M.칼춤])], [KLEF([M.칼춤, M.도발])], [["해머", "도발"], ["발버둥", "칼춤"], ["해머", "칼춤"]]);
add("L1 잠꼬대→하이퍼보이스(잠듦) → 비장의무기", [LAX([M.비장, M.잠꼬대, M.보이스]), LAX([M.칼춤])], [CORV], [["잠꼬대", "칼춤"], ["비장", "칼춤"]], { aSleep: true, sdSample: "hypervoice" });
add("L1b 잠꼬대→보이스(잠듦) → 깨어나 보이스 → 비장의무기", [LAX([M.비장, M.잠꼬대, M.보이스]), LAX([M.칼춤])], [CORV], [["잠꼬대", "칼춤"], ["보이스", "칼춤"], ["비장", "칼춤"]], { aSleep: true, sdSample: "hypervoice" });
add("L2 기습 실패 → 비장의무기", [LAX([M.비장, M.기습]), LAX([M.칼춤])], [CORV], [["기습", "칼춤"], ["비장", "칼춤"]]);
add("L3 보이스 → 교체 → 복귀 → 비장의무기", [LAX([M.비장, M.보이스]), LAX([M.칼춤])], [CORV], [["보이스", "칼춤"], ["sw2", "칼춤"], ["sw1", "칼춤"], ["비장", "칼춤"]]);
add("L4 기술이 비장의무기 하나", [LAX([M.비장]), LAX([M.칼춤])], [CORV], [["비장", "칼춤"]]);
add("대조 보이스 → 비장의무기", [LAX([M.비장, M.보이스]), LAX([M.칼춤])], [CORV], [["보이스", "칼춤"], ["비장", "칼춤"]]);

const keyOf = (m) => Object.keys(M).find((k) => M[k] === m);
// ── SD ──
function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: 0 HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import(sc.a.map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import(sc.b.map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  if (sc.prep.sdSample) { const orig = b.sample.bind(b); b.sample = (arr) => arr.find((x) => (x.id ?? x) === sc.prep.sdSample) ?? orig(arr); }
  if (sc.prep.aSleep) { const a = b.p1.active[0]; a.setStatus("slp"); a.statusState.time = 2; a.statusState.startTime = 2; }
  const out = [];
  const moveIdx = (side, k) => {
    if (k.startsWith("sw")) return null;
    const act = side.active[0];
    return act.moveSlots.findIndex((s) => s.id === b.dex.moves.get(M[k][1]).id) + 1;
  };
  for (const [ka, kb, alt] of sc.turns) {
    const req = b.p1.activeRequest?.active?.[0];
    let ca, note = "";
    if (ka.startsWith("sw")) ca = "switch 2"; // SD는 교체하면 순서가 바뀌어 다른 한 마리는 항상 2번
    else if (ka === "발버둥") ca = "default";
    else {
      const i = moveIdx(b.p1, ka);
      if (req?.moves?.[i - 1]?.disabled) { note = `[${M[ka][0]} 선택불가→${alt ?? "default"}]`; ca = alt ?? "default"; }
      else ca = `move ${i}`;
    }
    const cb = kb.startsWith("sw") ? `switch ${kb.slice(2)}` : `move ${moveIdx(b.p2, kb)}`;
    const n0 = b.log.length;
    b.makeChoices(ca, cb);
    for (const p of [b.p1.active[0], b.p2.active[0]]) p.sethp(p.maxhp); // 기절 방지
    const log = b.log.slice(n0).filter((l) => /^\|(move|-fail|cant|switch|-activate|-hint|-start)\|/.test(l) && /p1a|hint/.test(l))
      .map((l) => l.replace(/p[12]a: /g, "").replace(/\|\[from\].*$/, "").replace(/\|\d+\/\d+.*$/, "")).join(" ");
    const act = b.p1.active[0];
    const nreq = b.p1.activeRequest?.active?.[0];
    const sel = nreq ? (nreq.moves.filter((m) => !m.disabled).map((m) => m.move).join("/") || "발버둥") : "-";
    const used = act.moveSlots.filter((s) => s.used).map((s) => s.move).join("/");
    out.push(`${note}${log} ‖ 다음선택=${sel} 사용=${used || "∅"} last=${act.lastMove?.name ?? "-"}`);
  }
  return out;
}

// ── 엔진 ──
const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({
    root, server,
    data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"),
    rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts"), rules: await server.ssrLoadModule("/src/components/battleLog/battleRules.ts"),
    ev: await server.ssrLoadModule("/src/lib/battle/ai/evaluator.ts"),
  });
}
function runEN(E, sc) {
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => E.data.getMove(x[0])) });
  const A = sc.a.map(mk), D = sc.b.map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
  if (sc.prep.aSleep) st.a.status = { condition: "sleep", turnsElapsed: 2 };
  const party = { a: A.map((m) => m.slot), b: D.map((m) => m.slot) };
  const actOf = (k) => (k === "발버둥" ? { kind: "move", move: E.state.STRUGGLE_MOVE } : k.startsWith("sw") ? { kind: "switch", toIndex: Number(k.slice(2)) - 1 } : { kind: "move", move: E.data.getMove(M[k][0]) });
  const out = [];
  for (const [ka, kb] of sc.turns) {
    let o = E.rt.runTurn(st, actOf(ka), actOf(kb), rnd);
    for (let g = 0; "awaitingSelfSwitch" in o && g < 4; g++) o = E.rt.resumeTurn(o._ctx, 1);
    const acts = (o.result?.actions ?? []).filter((x) => x.actor === "a")
      .map((x) => `${x.sleepTalkCalledMoveName ? "잠꼬대→" : ""}${x.move?.name}${x.blockedReason ? "[" + x.blockedReason + (x.moveRestrictionKind ? ":" + x.moveRestrictionKind : "") + "]" : x.hit === false ? "[빗나감/무효]" : "[성공]"}`);
    st = o.nextState;
    st.a.currentHp = st.a.maxHp; st.b.currentHp = st.b.maxHp; // 기절 방지
    const r = E.rules.battleRules(st, party);
    const ui = r.isStruggling("a") ? "발버둥" : r.selectableMoveIds("a").join("/");
    const ai = E.ev.selectableMoves(st, st.a, st.b).map((m) => m.id).join("/") || "∅";
    const used = Object.keys(st.a.usedMoveIds ?? {}).join("/");
    out.push(`${acts.join(" ") || "(교체)"} ‖ 화면=${ui} AI=${ai} 사용=${used || "∅"} last=${st.a.lastMoveId ?? "-"}`);
  }
  return out;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  const rows = [];
  try { rows.push(["SD  ", runSD(sc)]); } catch (e) { rows.push(["SD  ", ["ERR " + e.stack.slice(0, 300)]]); }
  for (const E of engines) {
    const tag = /f106-rec/.test(E.root) ? "설계" : /f106-ext/.test(E.root) ? "권고" : "기준";
    try { rows.push([tag, runEN(E, sc)]); } catch (e) { rows.push([tag, ["ERR " + e.stack.slice(0, 400)]]); }
  }
  sc.turns.forEach((_, i) => { console.log(` T${i + 1}`); for (const [tag, r] of rows) console.log(`   ${tag} ${r[i] ?? r[0]}`); });
}
for (const E of engines) await E.server.close();
