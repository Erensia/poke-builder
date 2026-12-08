// fix-99 검수 — SD(965a535) vs 엔진 runTurn. node fix99-review-run.mjs <SD 빌드> <저장소...>
// p0(엔진 포인트 0 / SD 노력치 0·Lv50), 최대 난수. 행동별 HP 변화·랭크·막힘 사유를 나란히 본다.
import { createRequire } from "node:module";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const { Battle, Teams } = require(SDDIR + "/dist/sim");
const S = [];
// [이름, A(행동측: [종 ko,en], [특성 ko,en], [[기술 ko,en]...]), B, 준비, 턴 계획([[A기술idx, B기술idx]...]), A예비 쓰러짐?]
const P = (ko, en) => [ko, en];
const sp = { 타부: P("타부자고", "Gholdengo"), 야도란: P("야도란", "Slowbro"), 잠만보: P("잠만보", "Snorlax"), 라플: P("라플레시아", "Vileplume"), 루카: P("루카리오", "Lucario"), 프테: P("프테라", "Aerodactyl"), 한카: P("한카리아스", "Garchomp"), 빠르: P("빠르모트", "Pawmot"), 에브: P("에브이", "Espeon") };
const ab = { 황금: P("황금몸", "Good as Gold"), 마페: P("마이페이스", "Own Tempo"), 두지: P("두꺼운지방", "Thick Fat"), 엽록: P("엽록소", "Chlorophyll"), 정신: P("정신력", "Inner Focus"), 프레: P("프레셔", "Pressure"), 까칠: P("까칠한피부", "Rough Skin"), 축전: P("축전", "Volt Absorb"), 매미: P("매직미러", "Magic Bounce") };
const mv = { 방어: P("방어", "Protect"), 대타: P("대타출동", "Substitute"), 싫소: P("싫은소리", "Screech"), 노래: P("노래하기", "Sing"), 치파: P("치유파동", "Heal Pulse"), 칼춤: P("칼춤", "Swords Dance"), 잠꼬: P("잠꼬대", "Sleep Talk"), 회복: P("HP회복", "Recover"), 힘흡: P("힘흡수", "Strength Sap"), 기드: P("기가드레인", "Giga Drain"), 몸통: P("몸통박치기", "Body Slam"), 흉내: P("흉내쟁이", "Copycat"), 회생: P("회생의기도", "Revival Blessing"), 하보: P("하이퍼보이스", "Hyper Voice"), 무릎: P("무릎차기", "High Jump Kick"), 추억: P("추억의선물", "Memento"), 분발: P("분함의발구르기", "Stomping Tantrum") };
const mon = (s, a, moves) => ({ s, a, moves });
const add = (id, A, B, prep, plan, opt = {}) => S.push({ id, A, B, prep, plan, ...opt });
const slp = { slp: true }, hbA = { hbA: true };
add("H1 치유파동 → 봉인 걸린 상대", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.한카, ab.까칠, [mv.칼춤]), { hbB: true, hpB: 50 }, [[0, 0]]);
add("H1c 치유파동(봉인 없음, 대조)", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.한카, ab.까칠, [mv.칼춤]), { hpB: 50 }, [[0, 0]]);
add("H2 봉인 잠꼬대 → HP회복", mon(sp.잠만보, ab.두지, [mv.잠꼬, mv.회복]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp, ...hbA, hpA: 50 }, [[0, 0]]);
add("H2b 봉인 잠꼬대 → 힘흡수", mon(sp.라플, ab.엽록, [mv.잠꼬, mv.힘흡]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp, ...hbA, hpA: 50 }, [[0, 0]]);
add("H2c 봉인 잠꼬대 → 기가드레인", mon(sp.라플, ab.엽록, [mv.잠꼬, mv.기드]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp, ...hbA, hpA: 50 }, [[0, 0]]);
add("H2e 봉인 잠꼬대 → 하이퍼보이스(대조)", mon(sp.잠만보, ab.두지, [mv.잠꼬, mv.하보]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp, ...hbA }, [[0, 0]]);
add("H3 봉인 흉내쟁이 → HP회복", mon(sp.루카, ab.정신, [mv.흉내]), mon(sp.프테, ab.프레, [mv.회복]), { ...hbA, hpA: 50, hpB: 50 }, [[0, 0]]);
add("H4 봉인 회생의기도", mon(sp.빠르, ab.축전, [mv.회생]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...hbA, faintReserveA: true }, [[0, 0]]);
add("T1 지옥찌르기 잠꼬대 → 하이퍼보이스", mon(sp.잠만보, ab.두지, [mv.잠꼬, mv.하보]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp, tcA: true }, [[0, 0]]);
add("T1c 지옥찌르기 없음(대조)", mon(sp.잠만보, ab.두지, [mv.잠꼬, mv.하보]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp }, [[0, 0]]);
add("T2 지옥찌르기 흉내쟁이 → 하이퍼보이스", mon(sp.루카, ab.정신, [mv.흉내]), mon(sp.프테, ab.프레, [mv.하보]), { tcA: true }, [[0, 0]]);
add("G1 중력 잠꼬대 → 무릎차기", mon(sp.잠만보, ab.두지, [mv.잠꼬, mv.무릎]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp, gravity: true }, [[0, 0]]);
add("G1c 중력 없음(대조)", mon(sp.잠만보, ab.두지, [mv.잠꼬, mv.무릎]), mon(sp.한카, ab.까칠, [mv.칼춤]), { ...slp }, [[0, 0]]);
add("N1 상대 추억의선물로 쓰러짐 → 봉인 잠꼬대 → 기가드레인", mon(sp.라플, ab.엽록, [mv.잠꼬, mv.기드]), mon(sp.프테, ab.프레, [mv.추억]), { ...slp, ...hbA, hpA: 50 }, [[0, 0]]);
add("F1 봉인 흉내쟁이(→HP회복) 다음 턴 분함의발구르기", mon(sp.루카, ab.정신, [mv.흉내, mv.분발]), mon(sp.한카, ab.까칠, [mv.회복, mv.칼춤]), { ...hbA, hpA: 50, hpB: 100 }, [[0, 0], [1, 1]]);
add("F1c 봉인 없음(대조)", mon(sp.루카, ab.정신, [mv.흉내, mv.분발]), mon(sp.한카, ab.까칠, [mv.회복, mv.칼춤]), { hpA: 50, hpB: 100 }, [[0, 0], [1, 1]]);
add("M1 치유파동 → 매직미러(봉인)", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.에브, ab.매미, [mv.칼춤]), { hbB: true, hpA: 50, hpB: 50 }, [[0, 0]]);
add("M1c 치유파동 → 매직미러(봉인 없음)", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.에브, ab.매미, [mv.칼춤]), { hpA: 50, hpB: 50 }, [[0, 0]]);

add("M2 싫은소리 → 매직미러(지옥찌르기)", mon(sp.잠만보, ab.두지, [mv.싫소]), mon(sp.에브, ab.매미, [mv.칼춤]), { tcB: true }, [[0, 0]]);
add("M2c 싫은소리 → 매직미러(대조)", mon(sp.잠만보, ab.두지, [mv.싫소]), mon(sp.에브, ab.매미, [mv.칼춤]), {}, [[0, 0]]);
add("M3 노래하기 → 매직미러(지옥찌르기)", mon(sp.잠만보, ab.두지, [mv.노래]), mon(sp.에브, ab.매미, [mv.칼춤]), { tcB: true }, [[0, 0]]);
add("P1 치유파동 → 방어(봉인 없음)", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.프테, ab.프레, [mv.방어]), { hpB: 50 }, [[0, 0]]);
add("P2 치유파동 → 대타출동 상대", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.프테, ab.프레, [mv.대타]), { hpB: 100 }, [[0, 0]]);
add("P3 치유파동 → 황금몸", mon(sp.야도란, ab.마페, [mv.치파]), mon(sp.타부, ab.황금, [mv.칼춤]), { hpB: 50 }, [[0, 0]]);
const reserve = (s) => mon(sp.한카, ab.까칠, [mv.칼춤]);
function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}\nAbility: ${m.a[1]}\nLevel: 50\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([sc.A, reserve()].map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([sc.B, reserve()].map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const a = b.p1.active[0], d = b.p2.active[0], p = sc.prep;
  if (p.hpA) a.sethp(p.hpA); if (p.hpB) d.sethp(p.hpB);
  if (p.slp) { a.setStatus("slp"); a.statusState.time = 3; a.statusState.startTime = 3; }
  if (p.hbA) a.addVolatile("healblock"); if (p.hbB) d.addVolatile("healblock");
  if (p.tcA) a.addVolatile("throatchop");
  if (p.gravity) b.field.addPseudoWeather("gravity", d);
  if (p.tcB) d.addVolatile("throatchop");
  if (p.faintReserveA) { const r = b.p1.pokemon[1]; r.hp = 0; r.fainted = true; r.faintQueued = false; }
  const out = [];
  for (const [ac, dc] of sc.plan) {
    const a0 = a.hp, d0 = d.hp, n0 = b.log.length;
    try { b.makeChoices(`move ${ac + 1}`, `move ${dc + 1}`); } catch (e) { out.push("선택불가: " + e.message.slice(0, 60)); break; }
    const log = b.log.slice(n0).filter((l) => /^\|(move|cant|-fail|-heal|-damage|-unboost|-boost|-notarget|-activate)\|/.test(l)).map((l) => l.replace(/\|\[from\][^|]*/g, "").replace(/p[12]a: /g, "")).join(" ");
    out.push(`A ${a0}→${a.hp} B ${d0}→${d.hp} B공격${d.boosts.atk} A방어${a.boosts.def} A상태${a.status||"-"} :: ${log}`);
  }
  return out;
}

const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import("file://" + root + "/node_modules/vite/dist/node/index.js");
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: null, nature: null, points: pts }, moves: m.moves.map((x) => E.data.getMove(x[0])) });
  const A = [sc.A, reserve()].map(mk), D = [sc.B, reserve()].map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  const p = sc.prep, vol = (f, k, v) => { f.volatile = { active: { ...f.volatile.active, [k]: v } }; };
  if (p.hpA) st.a.currentHp = p.hpA; if (p.hpB) st.b.currentHp = p.hpB;
  if (p.slp) st.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true };
  if (p.hbA) vol(st.a, "healBlock", { turnsRemaining: 5 }); if (p.hbB) vol(st.b, "healBlock", { turnsRemaining: 5 });
  if (p.tcA) vol(st.a, "throatChop", { turnsRemaining: 2 });
  if (p.gravity) st.gravityTurnsRemaining = 5;
  if (p.tcB) vol(st.b, "throatChop", { turnsRemaining: 2 });
  if (p.faintReserveA) st.sideA.party[1].currentHp = 0;
  const out = [];
  for (const [ac, dc] of sc.plan) {
    const a0 = st.a.currentHp, d0 = st.b.currentHp;
    const o = E.rt.runTurn(st, { kind: "move", move: A[st.sideA.activeIndex].moves[ac] }, { kind: "move", move: D[st.sideB.activeIndex].moves[dc] }, rnd);
    st = o.nextState;
    const acts = o.result.actions.map((x) => `${x.actor}:${x.move?.name}${x.sleepTalkCalledMoveName ? "(잠꼬대→" + x.sleepTalkCalledMoveName + ")" : ""}${x.copycatCalledMoveName ? "(흉내→" + x.copycatCalledMoveName + ")" : ""}${x.blockedReason ? "[" + x.blockedReason + (x.moveRestrictionKind ? ":" + x.moveRestrictionKind : "") + "]" : ""}${x.damage ? " 피해" + x.damage : ""}${x.healedAmount ? " 회복" + x.healedAmount : ""}${x.revivedPartyName ? " 부활" : ""}${x.bouncedMoveName ? " 반사" : ""}${x.opponentEffectsBlocked ? " 효과막힘" : ""}`).join(" / ");
    out.push(`A ${a0}→${st.a.currentHp} B ${d0}→${st.b.currentHp} B공격${st.b.stages.atk} A방어${st.a.stages.def} A상태${st.a.status.condition??"-"} :: ${acts}`);
  }
  return out;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { runSD(sc).forEach((l, i) => console.log(`  SD   T${i + 1} ${l}`)); } catch (e) { console.log("  SD ERR " + e.message.slice(0, 200)); }
  for (const E of engines) { try { runEN(E, sc).forEach((l, i) => console.log(`  ${E.root.endsWith("f99") ? "패치" : "기준"} T${i + 1} ${l}`)); } catch (e) { console.log("  EN ERR " + e.message.slice(0, 200)); } }
}
for (const E of engines) await E.server.close();
