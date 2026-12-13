// fix-96 검수용 결정적 장면 대조 — Showdown(965a535) vs 엔진 runTurn. 턴마다 양측 HP 손실·상태·도구·랭크·충전·휘발 + SD 로그 발췌.
// node fix96-review-run.mjs <SD 빌드> <저장소> [필터]
// SD: 최대 난수(randomizer=d), 급소 없음, 마비 전신불수·혼란 자해·수확 1/2 굴림 = 거짓, 그 밖 randomChance = 참. 엔진: 난수 0.999(장면별 rnd 덮어쓰기), 양측 명중 +6.
import { createRequire } from "node:module";
const [SDDIR, ROOT, FILTER] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
const vc = await server.ssrLoadModule("/src/lib/volatileConditions.ts");

// [ko, en]
const P = (ko, en) => ({ ko, en });
const mon = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SP = { 라이츄: P("라이츄", "Raichu"), 잠만보: P("잠만보", "Snorlax"), 데덴네: P("데덴네", "Dedenne"), 올리르바: P("올리르바", "Arboliva"), 골루그: P("골루그", "Golurk"), 메타몽: P("메타몽", "Ditto"), 한카리아스: P("한카리아스", "Garchomp"), 보스로라: P("보스로라", "Aggron"), 아머까오: P("아머까오", "Corviknight"), 나무킹: P("나무킹", "Sceptile"), 찌리배리: P("찌리배리", "Bellibolt") };
const AB = { 먹보: P("먹보", "Thick Fat"), 픽업: P("픽업", "Pickup"), 수확: P("수확", "Harvest"), 서투름: P("서투름", "Klutz"), 괴짜: P("괴짜", "Imposter"), 긴장감: P("긴장감", "Unnerve"), 전기로바꾸기: P("전기로바꾸기", "Electromorphosis") };
const IT = { 리샘: P("리샘열매", "Lum Berry"), 시몬: P("시몬열매", "Persim Berry"), 멘탈: P("멘탈허브", "Mental Herb"), 그래스시드: P("그래스시드", "Grassy Seed"), 풍선: P("풍선", "Air Balloon") };
const MV = {
  충전: P("충전", "Charge"), 십만볼트: P("10만볼트", "Thunderbolt"), 전자파: P("전기자석파", "Thunder Wave"), 일렉트릭볼: P("일렉트릭볼", "Electro Ball"), 지진: P("지진", "Earthquake"),
  칼춤: P("칼춤", "Swords Dance"), 속이기: P("속이기", "Fake Out"), 이상한빛: P("이상한빛", "Confuse Ray"), 도발: P("도발", "Taunt"), 그래스필드: P("그래스필드", "Grassy Terrain"),
  도깨비불: P("도깨비불", "Will-O-Wisp"), 재활용: P("리사이클", "Recycle"), 드래곤클로: P("드래곤클로", "Dragon Claw"), 헤비봄버: P("헤비봄버", "Heavy Slam"), 풀묶기: P("풀묶기", "Grass Knot"),
};
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a, d, plan, ...extra });
const bench = () => mon(SP.나무킹, AB.먹보, [MV.칼춤]);
const sx = (sc) => [sc.a, sc.d];

// ── S1 충전 ──
const R = (moves, ab = AB.먹보) => mon(SP.라이츄, ab, moves);
const SN = (moves = [MV.칼춤], ab = AB.먹보, item = null) => mon(SP.잠만보, ab, moves, item);
add("S1-대조-10만볼트", [R([MV.십만볼트]), bench()], [SN(), bench()], [[0, 0]]);
add("S1-충전→10만볼트", [R([MV.충전, MV.십만볼트]), bench()], [SN(), bench()], [[0, 0], [1, 0]]);
add("S1-충전→전기자석파→10만볼트", [R([MV.충전, MV.전자파, MV.십만볼트]), bench()], [SN(), bench()], [[0, 0], [1, 0], [2, 0]]);
add("S1-충전→충전→10만볼트", [R([MV.충전, MV.십만볼트]), bench()], [SN(), bench()], [[0, 0], [0, 0], [1, 0]]);
add("S1-충전→지진→10만볼트", [R([MV.충전, MV.지진, MV.십만볼트]), bench()], [SN(), bench()], [[0, 0], [1, 0], [2, 0]]);
add("S1-충전→일렉트릭볼", [R([MV.충전, MV.일렉트릭볼]), bench()], [SN(), bench()], [[0, 0], [1, 0]]);
add("S1-대조-일렉트릭볼", [R([MV.일렉트릭볼]), bench()], [SN(), bench()], [[0, 0]]);
// 충전 → (풀죽음으로 행동 불발) 10만볼트 → 10만볼트: SD는 onMoveAborted로 소모
add("S1-충전→풀죽음불발→10만볼트", [R([MV.충전, MV.십만볼트]), bench()], [SN(), SN([MV.속이기, MV.칼춤])], [[0, "s1"], [1, 0], [1, 1]]);
// 충전 → 땅 타입에 10만볼트(무효) → 교체로 나온 잠만보에게 10만볼트
add("S1-충전→무효10만볼트→10만볼트", [R([MV.충전, MV.십만볼트]), bench()], [mon(SP.한카리아스, AB.먹보, [MV.칼춤]), SN()], [[0, 0], [1, 0], [1, "s1"]]);
// 전기로바꾸기(이미 구현) → 전기자석파 → 10만볼트
add("S1-전기로바꾸기→전기자석파→10만볼트", [mon(SP.찌리배리, AB.전기로바꾸기, [MV.전자파, MV.십만볼트, MV.칼춤]), bench()], [mon(SP.한카리아스, AB.먹보, [MV.드래곤클로, MV.칼춤]), bench()], [[2, 0], [0, 1], [1, 1]]);

// ── S3 픽업·수확 ──
const DE = (moves, item = null, ab = AB.픽업) => mon(SP.데덴네, ab, moves, item);
add("S3-픽업-리샘(화상)", [DE([MV.전자파]), bench()], [SN([MV.칼춤], AB.먹보, IT.리샘), bench()], [[0, 0]], { prep: { a: { status: "brn" } } });
add("S3-픽업-리샘(화상)-긴장감", [DE([MV.전자파]), bench()], [SN([MV.칼춤], AB.긴장감, IT.리샘), bench()], [[0, 0]], { prep: { a: { status: "brn" } } });
add("S3-픽업-리샘(혼란만)", [DE([MV.전자파]), bench()], [SN([MV.칼춤], AB.먹보, IT.리샘), bench()], [[0, 0]], { prep: { a: { vol: ["confusion"] } } });
add("S3-픽업-시몬(혼란)", [DE([MV.이상한빛]), bench()], [SN([MV.칼춤], AB.먹보, IT.시몬), bench()], [[0, 0]], { prep: { a: { vol: ["confusion"] } } });
add("S3-픽업-멘탈허브(트집)", [DE([MV.도발]), bench()], [SN([MV.칼춤], AB.먹보, IT.멘탈), bench()], [[0, 0]], { prep: { a: { vol: ["torment"] } } });
add("S3-픽업-멘탈허브(트집)-긴장감", [DE([MV.도발]), bench()], [SN([MV.칼춤], AB.긴장감, IT.멘탈), bench()], [[0, 0]], { prep: { a: { vol: ["torment"] } } });
add("S3-픽업-그래스시드", [DE([MV.그래스필드]), bench()], [SN([MV.칼춤], AB.먹보, IT.그래스시드), bench()], [[0, 0]]);
add("S3-수확-리샘(화상·쾌청)", [mon(SP.올리르바, AB.수확, [MV.칼춤], IT.리샘), bench()], [SN(), bench()], [[0, 0]], { prep: { a: { status: "brn", eaten: true }, sun: true } });
add("S3-서투름-리샘(화상)", [mon(SP.골루그, AB.서투름, [MV.칼춤], IT.리샘), bench()], [SN([MV.도깨비불]), bench()], [[0, 0], [0, 0]]);
add("S3-매직룸종료-리샘(화상)", [SN([MV.칼춤], AB.먹보, IT.리샘), bench()], [SN(), bench()], [[0, 0], [0, 0]], { prep: { magicRoom: 1, a: { status: "brn" } } });
add("S3-매직룸종료-그래스시드", [SN([MV.칼춤], AB.먹보, IT.그래스시드), bench()], [SN(), bench()], [[0, 0], [0, 0]], { prep: { magicRoom: 1, grassy: true } });

// ── S4 재활용 × 풍선 ──
add("S4-풍선터짐→재활용", [SN([MV.칼춤, MV.재활용], AB.먹보, IT.풍선), bench()], [mon(SP.한카리아스, AB.먹보, [MV.드래곤클로, MV.칼춤]), bench()], [[0, 0], [1, 1]]);
add("S4-대조-리샘먹음→재활용", [SN([MV.칼춤, MV.재활용], AB.먹보, IT.리샘), bench()], [SN([MV.도깨비불, MV.칼춤]), bench()], [[0, 0], [1, 1]]);

// ── S9 변신 몸무게 ── (메타몽 괴짜: 등장 즉시 변신, 기술도 복사 — A의 기술 번호는 복사된 목록 기준)
add("S9-메타몽→한카리아스(상대 헤비봄버·풀묶기)", [mon(SP.메타몽, AB.괴짜, [MV.칼춤]), bench()], [mon(SP.한카리아스, AB.먹보, [MV.헤비봄버, MV.풀묶기]), bench()], [[0, 0], [1, 1]], { aMoves: [MV.헤비봄버, MV.풀묶기] });
add("S9-메타몽→보스로라(내 헤비봄버 → 아머까오)", [mon(SP.메타몽, AB.괴짜, [MV.칼춤]), bench()], [mon(SP.보스로라, AB.먹보, [MV.헤비봄버, MV.칼춤]), mon(SP.아머까오, AB.먹보, [MV.칼춤])], [[1, "s1"], [0, 0]], { aMoves: [MV.헤비봄버, MV.칼춤] });

// ─────────────────────────────────────────────
const SDITEM = { lumberry: "리샘열매", persimberry: "시몬열매", mentalherb: "멘탈허브", grassyseed: "그래스시드", airballoon: "풍선" };
const setStr = (m) => `${m.sp.en}${m.item ? " @ " + m.item.en : ""}\nAbility: ${m.ab.en}\nLevel: 50\n${m.moves.map((x) => "- " + x.en).join("\n")}`;
const SDST = { par: "paralysis", brn: "burn", psn: "poison", tox: "toxic", slp: "sleep", frz: "freeze" };
const ENST = { paralysis: "paralysis", burn: "burn", poison: "poison", "badly-poisoned": "toxic", sleep: "sleep", freeze: "freeze" };
const KEEP = /^\|(move|cant|-status|-curestatus|-boost|-unboost|-damage|-heal|-activate|-fail|-immune|-miss|-item|-enditem|-start|-end|-transform|-fieldend|-fieldstart)\|/;
const fix = (l) => l.replace(/p1a: [^|]+/g, "A").replace(/p2a: [^|]+/g, "D");
const bo = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => v && k !== "accuracy" && k !== "evasion"));

function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import(sc.a.map(setStr).join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import(sc.d.map(setStr).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !((n === 1 && (m === 24 || m === 8 || m === 2 || m === 4)) || (n === 33 && m === 100));
  const act = (s) => b[s].active[0];
  const A = act("p1");
  const pr = sc.prep ?? {};
  if (pr.magicRoom) { b.field.addPseudoWeather("magicroom", b.p2.active[0]); b.field.pseudoWeather.magicroom.duration = pr.magicRoom; }
  if (pr.sun) b.field.setWeather("sunnyday", b.p2.active[0]);
  if (pr.a?.eaten) { A.lastItem = A.item; A.item = ""; }
  if (pr.a?.status) A.setStatus(pr.a.status);
  for (const v of pr.a?.vol ?? []) A.addVolatile(v);
  if (pr.grassy) b.field.setTerrain("grassyterrain", b.p2.active[0]);
  const snap = () => { const a = act("p1"), d = act("p2"); return { a: a.species.name, aStatus: SDST[a.status] || null, aItem: a.item ? SDITEM[a.item] ?? a.item : null, aBoosts: bo(a.boosts), aCharge: !!a.volatiles.charge, aVol: ["confusion", "torment", "taunt"].filter((v) => a.volatiles[v]), aWeight: a.weighthg / 10, dStatus: SDST[d.status] || null, dItem: d.item ? SDITEM[d.item] ?? d.item : null }; };
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const A0 = act("p1"), D0 = act("p2"), a0 = A0.hp, d0 = D0.hp, n0 = b.log.length;
      b.makeChoices(typeof ac === "string" ? "switch 2" : "move " + (ac + 1), typeof dc === "string" ? "switch 2" : "move " + (dc + 1));
      turns.push({ aLost: a0 - A0.hp, dLost: d0 - D0.hp, ...snap(), log: b.log.slice(n0).filter((l) => KEEP.test(l)).map(fix) });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 200) }); }
  return turns;
}

function runEN(sc) {
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mk = (m) => ({ slot: { pokemonId: m.sp.ko, moves: [...m.moves.map((x) => x.ko), null, null, null, null].slice(0, 4), ability: m.ab.ko, item: m.item ? m.item.ko : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x.ko)) });
  const A = sc.a.map(mk), D = sc.d.map(mk);
  const rnd = () => sc.rnd ?? 0.999;
  const turns = [];
  try {
    for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId + " " + m.slot.moves);
    let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
    st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
    const pr = sc.prep ?? {};
    const ENS = { brn: "burn", par: "paralysis" };
    if (pr.magicRoom) st.magicRoomTurnsRemaining = pr.magicRoom;
    if (pr.sun) { st.weather = "쾌청"; st.weatherTurnsRemaining = 5; }
    if (pr.a?.eaten) { st.a.consumedBerryId = st.a.currentItemId; st.a.lastConsumedItemId = st.a.currentItemId; st.a.currentItemId = null; st.a.itemConsumed = true; }
    if (pr.a?.status) st.a.status = { condition: ENS[pr.a.status], turnsElapsed: 1 };
    for (const v of pr.a?.vol ?? []) st.a.volatile = vc.inflictVolatile(st.a.volatile, v, rnd);
    if (pr.grassy) { st.field = "그래스필드"; st.fieldTurnsRemaining = 5; }
    const aMoves = sc.aMoves ? sc.aMoves.map((x) => data.getMove(x.ko)) : null;
    const snap = (s) => ({ a: s.a.transformedIntoPokemonId ?? s.a.slot.pokemonId, aStatus: ENST[s.a.status.condition] || null, aItem: s.a.currentItemId || null, aBoosts: bo(s.a.stages), aCharge: !!s.a.electroChargedForElectric, aVol: ["confusion", "torment", "taunt"].filter((v) => s.a.volatile.active[v]), aWeight: state.fighterWeightKg(s.a), dStatus: ENST[s.b.status.condition] || null, dItem: s.b.currentItemId || null });
    for (const [ac, dc] of sc.plan) {
      const a0 = st.a.currentHp, d0 = st.b.currentHp;
      const actA = typeof ac === "string" ? { kind: "switch", toIndex: 1 } : { kind: "move", move: (aMoves ?? A[st.sideA.activeIndex].moves)[ac] };
      const actB = typeof dc === "string" ? { kind: "switch", toIndex: 1 } : { kind: "move", move: D[st.sideB.activeIndex].moves[dc] };
      const o = rt.runTurn(st, actA, actB, rnd);
      const aKey0 = st.sideA.activeIndex, bKey0 = st.sideB.activeIndex;
      st = o.nextState;
      const tr = o.result ?? {};
      const log = [];
      for (const x of tr.actions ?? []) log.push(`${x.actor}:${x.move?.name ?? "-"}` + ["blockedReason", "typeEffectiveness", "damage", "electromorphosisEmpoweredAbilityName", "recycledItemName", "recycleFailed", "pickupItemName", "balloonPoppedItemName"].filter((f) => x[f] !== undefined && x[f] !== false).map((f) => `:${f}=${x[f]}`).join(""));
      for (const e of tr.endOfTurn ?? []) { const k = Object.keys(e).filter((f) => !["actor", "damage", "remainingHp", "fainted"].includes(f) && e[f] !== undefined); if (k.length || e.damage) log.push(`eot:${e.actor}:dmg=${e.damage}:` + k.map((f) => `${f}=${typeof e[f] === "object" ? JSON.stringify(e[f]) : e[f]}`).join(",")); }
      turns.push({ aLost: st.sideA.activeIndex === aKey0 ? a0 - st.a.currentHp : null, dLost: st.sideB.activeIndex === bKey0 ? d0 - st.b.currentHp : null, ...snap(st), log });
    }
  } catch (e) { turns.push({ err: String(e.stack).slice(0, 400) }); }
  return turns;
}

const out = {};
for (const sc of S) { if (FILTER && !sc.id.includes(FILTER)) continue; out[sc.id] = { sd: runSD(sc), en: runEN(sc) }; }
console.log(JSON.stringify(out));
await server.close();
