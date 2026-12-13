// fix-100 검수 — SD(965a535) vs 엔진 runTurn. node fix100-review-run.mjs <SD 빌드> <저장소...>
// p0(엔진 포인트 0 / SD 노력치 0·Lv50, HP만 hpPts), 최대 난수, 급소 없음. 경로 이름에 "f100"이 있으면 "패치"로 표시한다.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ...ROOTS] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");

const P = (ko, en) => [ko, en];
const sp = { 나이킹: P("나이킹", "Perrserker"), 잠만보: P("잠만보", "Snorlax"), 마폭시: P("마폭시", "Delphox"), 프테: P("프테라", "Aerodactyl"), 따라큐: P("따라큐", "Mimikyu"), 리자몽: P("리자몽", "Charizard"), 히블: P("히스이블레이범", "Typhlosion-Hisui"), 거북왕: P("거북왕", "Blastoise"), 한카: P("한카리아스", "Garchomp"), 팬텀: P("팬텀", "Gengar"), 해피: P("해피너스", "Blissey"), 장크: P("장크로다일", "Feraligatr"), 입치: P("입치트", "Mawile") };
const ab = { 단발: P("단단한발톱", "Tough Claws"), 두지: P("두꺼운지방", "Thick Fat"), 매지: P("매지션", "Magician"), 프레: P("프레셔", "Pressure"), 탈: P("탈", "Disguise"), 맹화: P("맹화", "Blaze"), 젖접: P("젖은접시", "Rain Dish"), 급류: P("급류", "Torrent"), 까칠: P("까칠한피부", "Rough Skin"), 저주: P("저주받은바디", "Cursed Body"), 자연: P("자연회복", "Natural Cure"), 우격: P("우격다짐", "Sheer Force") };
const mv = { 탁떨: P("탁쳐서떨구기", "Knock Off"), 칼춤: P("칼춤", "Swords Dance"), 화방: P("화염방사", "Flamethrower"), 대타: P("대타출동", "Substitute"), 내던: P("내던지기", "Fling"), 분화: P("분화", "Eruption"), 해수: P("해수스파우팅", "Water Spout"), 구멍: P("구멍파기", "Dig"), 다이빙: P("다이빙", "Dive"), 고다: P("고스트다이브", "Phantom Force"), 불펀: P("불꽃펀치", "Fire Punch"), 냉펀: P("냉동펀치", "Ice Punch"), 불엄: P("불꽃엄니", "Fire Fang"), 흉내: P("흉내쟁이", "Copycat"), 방어: P("방어", "Protect") };
const I = { 먹다: P("먹다남은음식", "Leftovers"), 검안: P("검은안경", "Black Glasses"), 리자Y: P("리자몽나이트Y", "Charizardite Y"), 구슬: P("생명의구슬", "Life Orb"), 얼음: P("녹지않는얼음", "Never-Melt Ice"), 목탄: P("목탄", "Charcoal") };
const mon = (s, a, moves, item, hpPts = 0) => ({ s, a, moves, item, hpPts });
const S = [];
const add = (id, A, B, prep = {}, plan = [[0, 0]]) => S.push({ id, A, B, prep, plan });

// S28 — 위력 체인
add("S28 단단한발톱 탁쳐서떨구기 → 먹다남은음식", mon(sp.나이킹, ab.단발, [mv.탁떨]), mon(sp.잠만보, ab.두지, [mv.칼춤], I.먹다));
add("S28b 단단한발톱+검은안경 탁쳐서떨구기(3배율 체인)", mon(sp.나이킹, ab.단발, [mv.탁떨], I.검안), mon(sp.잠만보, ab.두지, [mv.칼춤], I.먹다));
add("S28c 탁쳐서떨구기 특성 없음(대조)", mon(sp.나이킹, ab.프레, [mv.탁떨]), mon(sp.잠만보, ab.두지, [mv.칼춤], I.먹다));
add("S28d 단단한발톱 탁쳐서떨구기 → 도구 없음(대조)", mon(sp.나이킹, ab.단발, [mv.탁떨]), mon(sp.잠만보, ab.두지, [mv.칼춤]));
// S30 — 매지션
add("S30 매지션 → 대타", mon(sp.마폭시, ab.매지, [mv.화방]), mon(sp.프테, ab.프레, [mv.대타], I.먹다));
add("S30c 매지션 → 본체(대조)", mon(sp.마폭시, ab.매지, [mv.화방]), mon(sp.프테, ab.프레, [mv.칼춤], I.먹다));
add("S30f 매지션 내던지기(검은안경)", mon(sp.마폭시, ab.매지, [mv.내던], I.검안), mon(sp.프테, ab.프레, [mv.칼춤], I.먹다));
add("S30k 매지션 → 쓰러뜨림(HP 1)", mon(sp.마폭시, ab.매지, [mv.화방]), mon(sp.프테, ab.프레, [mv.칼춤], I.먹다), { hpB: 1 });
add("S30d 매지션 → 탈(따라큐)", mon(sp.마폭시, ab.매지, [mv.화방]), mon(sp.따라큐, ab.탈, [mv.칼춤], I.먹다));
add("S30m 매지션 → 메가스톤(리자몽Y, 진화 전)", mon(sp.마폭시, ab.매지, [mv.화방]), mon(sp.리자몽, ab.맹화, [mv.칼춤], I.리자Y));
add("S30r 매지션(HP 1) 불꽃펀치 → 까칠한피부로 쓰러짐", mon(sp.마폭시, ab.매지, [mv.불펀]), mon(sp.한카, ab.까칠, [mv.칼춤], I.먹다), { hpA: 1 });
add("S30p 매지션 → 방어(대조)", mon(sp.마폭시, ab.매지, [mv.화방]), mon(sp.프테, ab.프레, [mv.방어], I.먹다));
// S32 — 분화
add("S32 분화 HP 97/150(히스이 블레이범 p0 = 148 → HP 2)", mon(sp.히블, ab.맹화, [mv.분화], undefined, 2), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 97 });
add("S32b 해수스파우팅 HP 121/165(거북왕 HP 11)", mon(sp.거북왕, ab.급류, [mv.해수], undefined, 11), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 121 });
add("S32c 분화 HP 98/150(대조)", mon(sp.히블, ab.맹화, [mv.분화], undefined, 2), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 98 });
// S33 — 그래스필드 회복 × 숨기
add("S33 그래스필드 구멍파기", mon(sp.한카, ab.까칠, [mv.구멍]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 50, field: "grassy" });
add("S33v 그래스필드 다이빙", mon(sp.한카, ab.까칠, [mv.다이빙]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 50, field: "grassy" });
add("S33g 그래스필드 고스트다이브", mon(sp.한카, ab.까칠, [mv.고다]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 50, field: "grassy" });
add("S33c 그래스필드 대기(대조)", mon(sp.한카, ab.까칠, [mv.칼춤]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { hpA: 50, field: "grassy" });
// Q3 — 하품 졸음 × 일렉트릭·미스트필드 × 숨기
add("Y1 일렉트릭필드 하품 졸음 + 구멍파기", mon(sp.한카, ab.까칠, [mv.구멍]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { yawnA: true, field: "electric" });
add("Y1c 일렉트릭필드 하품 졸음 + 대기(대조)", mon(sp.한카, ab.까칠, [mv.칼춤]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { yawnA: true, field: "electric" });
add("Y2 미스트필드 하품 졸음 + 구멍파기", mon(sp.한카, ab.까칠, [mv.구멍]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { yawnA: true, field: "misty" });
add("Y2c 미스트필드 하품 졸음 + 대기(대조)", mon(sp.한카, ab.까칠, [mv.칼춤]), mon(sp.잠만보, ab.두지, [mv.칼춤]), { yawnA: true, field: "misty" });
// 같은 부류(위력을 먼저 반올림) — 우격다짐
add("SF1 우격다짐 냉동펀치 + 녹지않는얼음", mon(sp.장크, ab.우격, [mv.냉펀], I.얼음), mon(sp.잠만보, ab.두지, [mv.칼춤]));
add("SF2 우격다짐 불꽃엄니 + 목탄", mon(sp.입치, ab.우격, [mv.불엄], I.목탄), mon(sp.잠만보, ab.두지, [mv.칼춤]));
add("SF0 우격다짐 냉동펀치 도구 없음(대조)", mon(sp.장크, ab.우격, [mv.냉펀]), mon(sp.잠만보, ab.두지, [mv.칼춤]));
// S37 — 내던지기 피해에 지닌 도구 배율
add("F1 내던지기 검은안경(S37)", mon(sp.한카, ab.까칠, [mv.내던], I.검안), mon(sp.잠만보, ab.두지, [mv.칼춤]));
add("F2 내던지기 생명의구슬", mon(sp.한카, ab.까칠, [mv.내던], I.구슬), mon(sp.잠만보, ab.두지, [mv.칼춤]));

const SDF = { grassy: "grassyterrain", electric: "electricterrain", misty: "mistyterrain" };
const ENF = { grassy: "그래스필드", electric: "일렉트릭필드", misty: "미스트필드" };
const filler = mon(sp.잠만보, ab.두지, [mv.칼춤]);

function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  const t = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: ${m.hpPts} HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
  b.setPlayer("p1", { team: Teams.import([sc.A, filler].map(t).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([sc.B, filler].map(t).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8));
  const a = b.p1.active[0], d = b.p2.active[0], p = sc.prep;
  if (p.hpA) a.sethp(p.hpA);
  if (p.hpB) d.sethp(p.hpB);
  if (p.yawnA) { a.volatiles.yawn = { id: "yawn", target: a, duration: 1, effectOrder: 0 }; }
  if (p.field) b.field.setTerrain(SDF[p.field], d);
  const out = [];
  for (const [ac, dc] of sc.plan) {
    const a0 = a.hp, d0 = d.hp, n0 = b.log.length;
    b.makeChoices(`move ${ac + 1}`, `move ${dc + 1}`);
    const log = b.log.slice(n0).filter((l) => /^\|(-item|-enditem|-fail|-damage|-heal|-status|-activate)\|/.test(l)).map((l) => l.replace(/p[12]a: /g, "")).join(" ");
    out.push(`A ${a0}→${a.hp}/${a.maxhp} 도구 ${a.item || "-"} 상태 ${a.status || "-"} | B ${d0}→${d.hp} 도구 ${d.item || "-"} :: ${log}`);
  }
  return out;
}

const engines = [];
for (const root of ROOTS) {
  const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js").href);
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
  engines.push({ root, server, data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts") });
}
function runEN(E, sc) {
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points: { hp: m.hpPts, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => E.data.getMove(x[0])) });
  const A = [sc.A, filler].map(mk), D = [sc.B, filler].map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  const p = sc.prep;
  if (p.hpA) st.a.currentHp = p.hpA;
  if (p.hpB) st.b.currentHp = p.hpB;
  if (p.yawnA) st.a.volatile = { active: { ...st.a.volatile.active, drowsy: { turnsRemaining: 1 } } };
  if (p.field) { st.field = ENF[p.field]; st.fieldTurnsRemaining = 5; }
  st.a.accuracyStages.accuracy = 6;
  const out = [];
  for (const [ac, dc] of sc.plan) {
    const a0 = st.a.currentHp, d0 = st.b.currentHp;
    const o = E.rt.runTurn(st, { kind: "move", move: A[st.sideA.activeIndex].moves[ac] }, { kind: "move", move: D[st.sideB.activeIndex].moves[dc] }, rnd);
    st = o.nextState;
    const acts = o.result.actions.filter((x) => x.actor === "a").map((x) => `피해 ${x.damage}${x.stolenItemName ? " 빼앗음 " + x.stolenItemName : ""}${x.hitSubstitute ? " 대타" : ""}`).join(" / ");
    out.push(`A ${a0}→${st.a.currentHp}/${st.a.maxHp} 도구 ${st.a.currentItemId ?? "-"} 상태 ${st.a.status.condition ?? "-"} | B ${d0}→${st.b.currentHp} 도구 ${st.b.currentItemId ?? "-"} :: ${acts}`);
  }
  return out;
}
for (const sc of S) {
  console.log(`\n## ${sc.id}`);
  try { runSD(sc).forEach((l) => console.log(`  SD   ${l}`)); } catch (e) { console.log("  SD ERR " + e.message.slice(0, 200)); }
  for (const E of engines) {
    const tag = /f100/.test(E.root) ? "패치" : "기준";
    try { runEN(E, sc).forEach((l) => console.log(`  ${tag} ${l}`)); } catch (e) { console.log(`  ${tag} ERR ` + e.message.slice(0, 200)); }
  }
}
for (const E of engines) await E.server.close();
