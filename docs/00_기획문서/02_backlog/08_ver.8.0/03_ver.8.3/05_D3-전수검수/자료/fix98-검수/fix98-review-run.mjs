// fix-98 검수 — Showdown(965a535, gen9championsbssregmc) vs 엔진 runTurn 대조. 마지막 턴의 공격측(A)·방어측(B) HP 손실과 A 상태를 비교한다.
// node fix98-review-run.mjs <SD 빌드> <저장소> [필터] [V]
// SD: 최대 난수·급소 없음·그 밖 randomChance 참, 잠듦은 time=3(2턴 유지). 엔진: 난수 0.999, 양측 명중 +6, 잠듦은 isRestSleep(2턴 유지).
import { createRequire } from "node:module";
const [SDDIR, ROOT, FILTER, VERB] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const { createServer } = await import("file://" + ROOT + "/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts");
const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");

const P = (ko, en) => ({ ko, en });
const mon = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SP = { 모크: P("모크나이퍼", "Decidueye"), 묘두기: P("묘두기", "Houndstone"), 루카: P("루카리오", "Lucario"), 잠만보: P("잠만보", "Snorlax"), 샤크: P("샤크니아", "Sharpedo"), 픽시: P("픽시", "Clefable"), 꿀꺽: P("꿀꺽몬", "Swalot"), 나무킹: P("나무킹", "Sceptile"), 모르: P("모르페코", "Morpeko") };
const AB = { 원격: P("원격", "Long Reach"), 심록: P("심록", "Overgrow"), 복슬: P("복슬복슬", "Fluffy"), 정의: P("정의의마음", "Justified"), 먹보: P("먹보", "Gluttony"), 까칠: P("까칠한피부", "Rough Skin"), 매가: P("매직가드", "Magic Guard"), 헤롱: P("헤롱헤롱바디", "Cute Charm"), 해감: P("해감액", "Liquid Ooze"), 꼬르륵: P("꼬르륵스위치", "Hunger Switch") };
const IT = { 루카Z: P("루카리오나이트Z", "Lucarionite Z"), 멧: P("울퉁불퉁멧", "Rocky Helmet") };
const MV = { 리프: P("리프블레이드", "Leaf Blade"), 잠꼬대: P("잠꼬대", "Sleep Talk"), 칼춤: P("칼춤", "Swords Dance"), 니들: P("니들가드", "Spiky Shield"), 씨: P("씨뿌리기", "Leech Seed"), 드키: P("드레인키스", "Draining Kiss"), 흉내: P("흉내쟁이", "Copycat"), 오라휠: P("오라휠", "Aura Wheel"), 송전: P("송전", "Electrify") };
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a, d, plan, ...extra });
const bench = () => mon(SP.나무킹, AB.먹보, [MV.칼춤]);
const DEC = (ab, moves) => mon(SP.모크, ab, moves);
const FLF = (moves = [MV.칼춤], item = null) => mon(SP.묘두기, AB.복슬, moves, item);
const LUZ = () => mon(SP.루카, AB.정의, [MV.칼춤], IT.루카Z);
const ST = [MV.잠꼬대, MV.리프];
// S8 — 피해(B 손실)
add("S8-1 원격 직접 리프블레이드 vs 복슬복슬", [DEC(AB.원격, [MV.리프]), bench()], [FLF(), bench()], [[0, 0]]);
add("S8-1c 심록 직접 리프블레이드 vs 복슬복슬(대조)", [DEC(AB.심록, [MV.리프]), bench()], [FLF(), bench()], [[0, 0]]);
add("S8-2 원격 잠꼬대→리프블레이드 vs 복슬복슬", [DEC(AB.원격, ST), bench()], [FLF(), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-2c 심록 잠꼬대→리프블레이드 vs 복슬복슬(대조)", [DEC(AB.심록, ST), bench()], [FLF(), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-3 원격 직접 리프블레이드 vs 파동의방호(메가Z)", [DEC(AB.원격, [MV.리프]), bench()], [LUZ(), bench()], [[0, "m0"]], { noOverride: true });
add("S8-3b 원격 잠꼬대→리프블레이드 vs 파동의방호(메가Z)", [DEC(AB.원격, ST), bench()], [LUZ(), bench()], [[0, "m0"]], { noOverride: true, prep: { a: "slp" } });
add("S8-3c 심록 잠꼬대→리프블레이드 vs 파동의방호(대조)", [DEC(AB.심록, ST), bench()], [LUZ(), bench()], [[0, "m0"]], { noOverride: true, prep: { a: "slp" } });
// S8 — 접촉 반동(A 손실)
add("S8-4 원격 직접 vs 울퉁불퉁멧", [DEC(AB.원격, [MV.리프]), bench()], [mon(SP.잠만보, AB.먹보, [MV.칼춤], IT.멧), bench()], [[0, 0]]);
add("S8-4b 원격 잠꼬대 vs 울퉁불퉁멧", [DEC(AB.원격, ST), bench()], [mon(SP.잠만보, AB.먹보, [MV.칼춤], IT.멧), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-4c 심록 잠꼬대 vs 울퉁불퉁멧(대조)", [DEC(AB.심록, ST), bench()], [mon(SP.잠만보, AB.먹보, [MV.칼춤], IT.멧), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-5 원격 잠꼬대 vs 까칠한피부", [DEC(AB.원격, ST), bench()], [mon(SP.샤크, AB.까칠, [MV.칼춤]), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-5c 심록 잠꼬대 vs 까칠한피부(대조)", [DEC(AB.심록, ST), bench()], [mon(SP.샤크, AB.까칠, [MV.칼춤]), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-6 원격 잠꼬대 vs 니들가드", [DEC(AB.원격, ST), bench()], [mon(SP.잠만보, AB.먹보, [MV.니들]), bench()], [[0, 0]], { prep: { a: "slp" } });
add("S8-6c 심록 잠꼬대 vs 니들가드(대조)", [DEC(AB.심록, ST), bench()], [mon(SP.잠만보, AB.먹보, [MV.니들]), bench()], [[0, 0]], { prep: { a: "slp" } });
// S12 — 씨뿌리기 × 해감액(A = 씨를 뿌린 쪽의 턴 손실)
add("S12-1 매직가드 씨뿌리기 vs 해감액", [mon(SP.픽시, AB.매가, [MV.씨]), bench()], [mon(SP.꿀꺽, AB.해감, [MV.칼춤]), bench()], [[0, 0]]);
add("S12-1c 헤롱헤롱바디 씨뿌리기 vs 해감액(대조)", [mon(SP.픽시, AB.헤롱, [MV.씨]), bench()], [mon(SP.꿀꺽, AB.해감, [MV.칼춤]), bench()], [[0, 0]]);
add("S12-2 매직가드 씨 2턴째(씨 + 칼춤)", [mon(SP.픽시, AB.매가, [MV.씨, MV.칼춤]), bench()], [mon(SP.꿀꺽, AB.해감, [MV.칼춤]), bench()], [[0, 0], [1, 0]]);
add("S12-3 매직가드 드레인키스 vs 해감액(일치 확인)", [mon(SP.픽시, AB.매가, [MV.드키]), bench()], [mon(SP.꿀꺽, AB.해감, [MV.칼춤]), bench()], [[0, 0]]);
add("S12-4 매직가드 흉내쟁이→씨뿌리기 vs 해감액(교체해 온)", [mon(SP.픽시, AB.매가, [MV.칼춤, MV.흉내]), bench()], [mon(SP.잠만보, AB.먹보, [MV.씨]), mon(SP.꿀꺽, AB.해감, [MV.칼춤])], [[0, 0], [1, "s"]]);
add("S12-4c 헤롱헤롱바디 흉내쟁이 경로(대조)", [mon(SP.픽시, AB.헤롱, [MV.칼춤, MV.흉내]), bench()], [mon(SP.잠만보, AB.먹보, [MV.씨]), mon(SP.꿀꺽, AB.해감, [MV.칼춤])], [[0, 0], [1, "s"]]);
// 별건 — setupAbilityBindings의 다른 두 치환(오라휠 모양·송전)도 잠꼬대보다 앞이다
add("X-1a 오라휠 직접 1턴(배부른 모양) vs 묘두기", [mon(SP.모르, AB.꼬르륵, [MV.오라휠]), bench()], [FLF(), bench()], [[0, 0]]);
add("X-1b 잠꼬대→오라휠 1턴(배부른 모양) vs 묘두기", [mon(SP.모르, AB.꼬르륵, [MV.잠꼬대, MV.오라휠]), bench()], [FLF(), bench()], [[0, 0]], { prep: { a: "slp" } });
add("X-1c 배고픈 모양 오라휠 직접 vs 묘두기", [mon(SP.모르, AB.꼬르륵, [MV.오라휠]), bench()], [FLF(), bench()], [[0, 0]], { prep: { hangry: true } });
add("X-1d 배고픈 모양 잠꼬대→오라휠 vs 묘두기", [mon(SP.모르, AB.꼬르륵, [MV.잠꼬대, MV.오라휠]), bench()], [FLF(), bench()], [[0, 0]], { prep: { a: "slp", hangry: true } });
add("X-2 송전 → 잠꼬대→리프블레이드 vs 나무킹", [DEC(AB.심록, ST), bench()], [mon(SP.나무킹, AB.먹보, [MV.송전]), bench()], [[0, 0]], { prep: { a: "slp" } });

const setStr = (m, p) => `${m.sp.en}${m.item ? " @ " + m.item.en : ""}\nAbility: ${m.ab.en}\nLevel: 50\nEVs: ${p * 8 > 252 ? 252 : p * 8} HP\n${m.moves.map((x) => "- " + x.en).join("\n")}`;
const ENST = { slp: { condition: "sleep", turnsElapsed: 1, isRestSleep: true } };

function runEN(sc, p) {
  const pts = { hp: p, atk: p, def: p, spa: p, spd: p, spe: p };
  const mk = (m) => ({ slot: { pokemonId: m.sp.ko, moves: [...m.moves.map((x) => x.ko), null, null, null, null].slice(0, 4), ability: m.ab.ko, item: m.item ? m.item.ko : null, nature: null, points: pts }, moves: m.moves.map((x) => data.getMove(x.ko)) });
  const A = sc.a.map(mk), D = sc.d.map(mk);
  const rnd = () => 0.999;
  for (const m of [...A, ...D]) if (!data.getPokemon(m.slot.pokemonId) || m.moves.some((x) => !x)) throw new Error("데이터 없음 " + m.slot.pokemonId);
  let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  const stats = { a: st.sideA.party.map((f) => ({ ...f.realStats, hp: f.maxHp })), b: st.sideB.party.map((f) => ({ ...f.realStats, hp: f.maxHp })) };
  const acc = (s) => { s.a.accuracyStages = { ...s.a.accuracyStages, accuracy: 6 }; s.b.accuracyStages = { ...s.b.accuracyStages, accuracy: 6 }; };
  acc(st);
  if (sc.prep?.a) st.a.status = { ...ENST[sc.prep.a] };
  if (sc.prep?.hangry) st.a.hungerMode = "hangry";
  const turns = [];
  for (const [ac, dc] of sc.plan) {
    const a0 = st.a.currentHp, d0 = st.b.currentHp, bIdx = st.sideB.activeIndex;
    const act = (c, side, list) => c === "s" ? { kind: "switch", toIndex: side.activeIndex === 0 ? 1 : 0 } : typeof c === "string" ? { kind: "move", move: list[side.activeIndex].moves[+c.slice(1)], mega: true } : { kind: "move", move: list[side.activeIndex].moves[c] };
    const o = rt.runTurn(st, act(ac, st.sideA, A), act(dc, st.sideB, D), rnd);
    st = o.nextState; acc(st);
    turns.push({ aLost: a0 - st.a.currentHp, dLost: st.sideB.activeIndex === bIdx ? d0 - st.b.currentHp : st.b.maxHp - st.b.currentHp, aSt: st.a.status.condition ?? "-", acts: JSON.stringify(o.result?.actions?.map((x) => ({ actor: x.actor, mv: x.move?.name, dmg: x.damage, st: x.sleepTalkCalledMoveName, rh: x.rockyHelmetDamage, ad: x.abilityDamageToAttacker, pc: x.protectContactDamage, bl: x.blockedReason })) ?? []) + " EOT " + JSON.stringify(o.result?.endOfTurn ?? []) });
  }
  return { turns, stats };
}

function runSD(sc, p, stats) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { name: "p1", team: Teams.import(sc.a.map((m) => setStr(m, 0)).join("\n\n")) });
  b.setPlayer("p2", { name: "p2", team: Teams.import(sc.d.map((m) => setStr(m, 0)).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const ov = (first) => { if (!sc.noOverride) for (const [side, key] of [[b.p1, "a"], [b.p2, "b"]]) side.pokemon.forEach((pk, i) => { const s = stats[key][i]; pk.storedStats = { atk: s.atk, def: s.def, spa: s.spa, spd: s.spd, spe: s.spe }; pk.baseStoredStats = { ...pk.storedStats }; if (first) { pk.maxhp = s.hp; pk.hp = s.hp; pk.baseMaxhp = s.hp; } }); };
  if (sc.prep?.hangry) b.p1.active[0].formeChange("Morpeko-Hangry");
  ov(true);
  if (sc.prep?.a === "slp") { const pk = b.p1.active[0]; pk.setStatus("slp"); pk.statusState.time = 3; pk.statusState.startTime = 3; }
  const turns = [];
  for (const [ac, dc] of sc.plan) {
    const A0 = b.p1.active[0], a0 = A0.hp, D0 = b.p2.active[0], d0 = D0.hp, n0 = b.log.length;
    const ch = (c) => c === "s" ? "switch 2" : typeof c === "string" ? `move ${+c.slice(1) + 1} mega` : `move ${c + 1}`;
    b.makeChoices(ch(ac), ch(dc));
    ov(false);
    const D1 = b.p2.active[0];
    turns.push({ aLost: a0 - A0.hp, dLost: D1 === D0 ? d0 - D1.hp : D1.maxhp - D1.hp, aSt: A0.status === "slp" ? "sleep" : (A0.status || "-"), log: b.log.slice(n0).filter((l) => /^\|(move|-damage|-heal|-start|-end|-ability|-activate|-mega|-detailschange|switch|-immune|-fail|-status|cant)\|/.test(l)).join(" ") });
  }
  return turns;
}

const out = [];
for (const sc of S) {
  if (FILTER && !sc.id.includes(FILTER)) continue;
  const mis = [];
  const ps = sc.noOverride ? [0] : [...Array(33).keys()];
  let ex;
  for (const p of ps) {
    let en, sd;
    try { en = runEN(sc, p); sd = runSD(sc, p, en.stats); } catch (e) { out.push({ id: sc.id, err: String(e.stack).slice(0, 400) }); break; }
    const i = sc.plan.length - 1;
    const e = en.turns[i], s = sd[i];
    const ek = `${e.dLost}/${e.aLost}/${e.aSt}`, sk = `${s.dLost}/${s.aLost}/${s.aSt}`;
    if (!ex) ex = { p, sd: sk, en: ek, sdLog: VERB ? sd.map((t) => t.log) : undefined, enLog: VERB ? en.turns.map((t) => t.acts) : undefined };
    if (ek !== sk) mis.push(`p${p}:${sk} | ${ek}`);
  }
  if (ex) out.push({ id: sc.id, n: ps.length, mismatch: mis.length, sample: mis.slice(0, 2).join("  "), ex });
}
console.log("장면\t불일치\t예시(SD B손실/A손실/A상태 | 엔진)");
for (const o of out) console.log(o.err ? `${o.id}\tERR ${o.err}` : `${o.id}\t${o.mismatch}/${o.n}\t[p${o.ex.p} SD ${o.ex.sd} | EN ${o.ex.en}]\t${o.sample}` + (VERB ? "\n  SD: " + o.ex.sdLog.join(" ⏎ ") + "\n  EN: " + o.ex.enLog.join(" ⏎ ") : ""));
await server.close();
