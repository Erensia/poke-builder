// 8.5 N1·N2·B5 검수 장면 — Showdown(bbd68c4f) vs 엔진(데이터를 넣은 저장소). node n1-review-scenes.mjs <SD 빌드 절대경로> <저장소 절대경로>   (ONLY=번호 LOG=1)
// plan = 턴별 [a 기술 번호, b 기술 번호]. 종·특성·기술의 영문은 한↔영 표로 적는다. 난수: 명중·비급소·데미지 최대, 부가효과 불발(p.sec이면 발동)
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const N = (o) => (k) => { if (!(k in o)) throw Error("표에 없음 " + k); return o[k]; };
const SP = N({ 레지기가스: "Regigigas", 레지드래고: "Regidrago", 레지에레키: "Regieleki", 쟝고: "Zangoose", 싸리용: "Tatsugiri", 어써러셔: "Dondozo", 태깅구르: "Grafaiai", 라티아스: "Latias", 라티오스: "Latios", 히드런: "Heatran", 지우개굴닌자: "Greninja-Bond", 폴리곤Z: "Porygon-Z", 꼬이밍고: "Flamigo", 켈리몬: "Kecleon", 잠만보: "Snorlax", 짜랑고우거: "Kommo-o", 한카리아스: "Garchomp", 갸라도스: "Gyarados", 에브이: "Espeon", 타부자고: "Gholdengo", 블래키: "Umbreon", 프테라: "Aerodactyl", 로토무: "Rotom", 팬텀: "Gengar", 마릴리: "Azumarill", 킬가르도: "Aegislash", 개굴닌자: "Greninja", 장크로다일: "Feraligatr" });
const AB = N({ 슬로스타트: "Slow Start", 용의턱: "Dragon's Maw", 트랜지스터: "Transistor", 독폭주: "Toxic Boost", 면역: "Immunity", 마중물: "Storm Drain", 사령탑: "Commander", 수의베일: "Water Veil", 천진: "Unaware", 짓궂은마음: "Prankster", 독수: "Poison Touch", 곡예: "Unburden", 부유: "Levitate", 타오르는불꽃: "Flash Fire", 유대변화: "Battle Bond", 적응력: "Adaptability", 협연: "Costar", 배짱: "Scrappy", 변색: "Color Change", 꾸덕꾸덕굳기: "Water Compaction", 먹보: "Gluttony", 방탄: "Bulletproof", 까칠한피부: "Rough Skin", 위협: "Intimidate", 매직미러: "Magic Bounce", 황금몸: "Good as Gold", 정신력: "Inner Focus", 프레셔: "Pressure", 저주받은바디: "Cursed Body", 천하장사: "Huge Power", 배틀스위치: "Stance Change", 우격다짐: "Sheer Force", 변환자재: "Protean", 근성: "Guts", 틀깨기: "Mold Breaker" });
const DOODLE = process.env.DOODLE ?? "베껴그리기";
const MV = N({ 묵사발: "Crush Grip", 드래곤에너지: "Dragon Energy", 미스트볼: "Mist Ball", 러스터퍼지: "Luster Purge", 마그마스톰: "Magma Storm", 썬더프리즌: "Thunder Cage", 한판내기: "Order Up", [DOODLE]: "Doodle", 역할: "Role Play", 텍스처: "Conversion", 칼춤: "Swords Dance", 방어: "Protect", 파도타기: "Surf", 물의파동: "Water Pulse", "10만볼트": "Thunderbolt", 볼트체인지: "Volt Switch", 용의파동: "Dragon Pulse", 누르기: "Body Slam", 객기: "Facade", 지구던지기: "Seismic Toss", 도깨비불: "Will-O-Wisp", 잠자기: "Rest", 스킬스왑: "Skill Swap", 하이드로펌프: "Hydro Pump", 찬물끼얹기: "Chilling Water", 킹실드: "King's Shield", 전기자석파: "Thunder Wave" });
const A = (sp, ab, mv, x = {}) => ({ sp, ab, mv, ...x }), B = (mv = ["칼춤", "방어"], x = {}) => ({ sp: "잠만보", ab: "먹보", mv, ...x });
const one = [[0, 0]], S = [];
const add = (n, a, d, p = {}, plan = one) => S.push([n, a, d, p, plan]);
for (const h of [1, 0.5, 0.37, 0.004]) add(`1 묵사발 대상 HP ${h}`, A("레지기가스", "틀깨기", ["묵사발"]), B(), { dF: h });
for (const h of [1, 0.5, 0.37, 0.004]) add(`2 드래곤에너지 사용자 HP ${h}`, A("레지드래고", "용의턱", ["드래곤에너지"]), B(), { aF: h });
add("3 용의턱 용의파동", A("레지드래고", "용의턱", ["용의파동"]), B());
add("4 트랜지스터 10만볼트", A("레지에레키", "트랜지스터", ["10만볼트"]), B());
add("4b 트랜지스터 볼트체인지", A("레지에레키", "트랜지스터", ["썬더프리즌"]), B());
add("5 미스트볼", A("라티아스", "부유", ["미스트볼"]), B());
add("5b 미스트볼 추가 효과", A("라티아스", "부유", ["미스트볼"]), B(), { sec: 1 });
add("5c 미스트볼 → 방탄", A("라티아스", "부유", ["미스트볼"]), B(undefined, { sp: "짜랑고우거", ab: "방탄" }));
add("5d 미스트볼 추가 효과 + 대타", A("라티아스", "부유", ["미스트볼"]), B(), { sec: 1, sub: 100 });
add("5e 우격다짐 미스트볼", A("라티아스", "우격다짐", ["미스트볼"]), B(), { sec: 1 });
add("6 러스터퍼지 추가 효과", A("라티오스", "부유", ["러스터퍼지"]), B(), { sec: 1 });
add("7 마그마스톰(턴 끝 1/8)", A("히드런", "타오르는불꽃", ["마그마스톰"]), B());
add("7b 썬더프리즌 → 고스트", A("레지에레키", "트랜지스터", ["썬더프리즌"]), B(undefined, { sp: "팬텀", ab: "저주받은바디" }));
add("7c 마그마스톰 → 방어", A("히드런", "타오르는불꽃", ["마그마스톰"]), B(), {}, [[0, 1]]);
add("8 한판내기", A("어써러셔", "천진", ["한판내기"]), B());
add("8b 우격다짐 한판내기", A("어써러셔", "우격다짐", ["한판내기"]), B());
add("9 마중물 ← 파도타기", A("싸리용", "마중물", ["칼춤"]), B(["파도타기"]));
add("9b 마중물 방어 중", A("싸리용", "마중물", ["방어"]), B(["파도타기"]));
add("9c 마중물 ← 틀깨기 파도타기", A("싸리용", "마중물", ["칼춤"]), B(["파도타기"], { ab: "틀깨기" }));
add("10 수의베일 ← 도깨비불", A("어써러셔", "수의베일", ["칼춤"]), B(["도깨비불"]));
add("10b 화상 + 스킬스왑으로 수의베일", A("어써러셔", "수의베일", ["스킬스왑"]), B(["칼춤"]), { dSt: ["brn", "burn"] });
add("10c 수의베일 ← 틀깨기 도깨비불", A("어써러셔", "수의베일", ["칼춤"]), B(["도깨비불"], { ab: "틀깨기" }));
const GD = (x, p = {}, plan = one, n = "", ab = "독수") => add(`11${n}`, A("태깅구르", ab, [DOODLE, "칼춤"]), x, p, plan);
GD(B(undefined, { ab: "천하장사" }), {}, one, " 베껴그리기 성공");
GD(B(undefined, { ab: "천하장사" }), {}, [[0, 1]], "b 방어 중인 상대");
GD(B(undefined, { ab: "천하장사" }), { sub: 100 }, one, "c 대타");
GD(B(undefined, { ab: "천하장사" }), { miss: 1 }, one, "d 빗나감");
GD(B(undefined, { sp: "에브이", ab: "매직미러" }), {}, one, "e 매직미러(반사 안 함)");
GD(B(undefined, { sp: "타부자고", ab: "황금몸" }), {}, one, "f 황금몸");
GD(B(undefined, { sp: "블래키", ab: "정신력" }), {}, one, "g 짓궂은마음 → 악", "짓궂은마음");
GD(B(undefined, { ab: "독수" }), {}, one, "h 같은 특성");
GD(B(["킹실드"], { sp: "킬가르도", ab: "배틀스위치" }), {}, one, "i 배틀스위치(실패)");
GD(B(undefined, { sp: "싸리용", ab: "사령탑" }), {}, one, "j 사령탑(실패)");
GD(B(undefined, { sp: "지우개굴닌자", ab: "유대변화" }), {}, one, "k 유대변화(실패)");
add("12 역할 → 유대변화", A("에브이", "정신력", ["역할"]), B(undefined, { sp: "지우개굴닌자", ab: "유대변화" }));
add("12b 스킬스왑 → 유대변화", A("에브이", "정신력", ["스킬스왑"]), B(undefined, { sp: "지우개굴닌자", ab: "유대변화" }));
add("12c 역할 → 사령탑", A("에브이", "정신력", ["역할"]), B(undefined, { sp: "싸리용", ab: "사령탑" }));
add("12d 스킬스왑 → 사령탑", A("에브이", "정신력", ["스킬스왑"]), B(undefined, { sp: "싸리용", ab: "사령탑" }));
add("13 텍스처 vs 프레셔 PP", A("폴리곤Z", "적응력", ["텍스처", "칼춤"]), B(undefined, { sp: "프테라", ab: "프레셔" }));
for (const [k, s] of [["없음", null], ["독", ["psn", "poison"]], ["맹독", ["tox", "badly-poisoned"]], ["화상", ["brn", "burn"]], ["마비", ["par", "paralysis"]]]) {
  add(`14 독폭주 누르기 ${k}`, A("쟝고", "독폭주", ["누르기"]), B(), { aSt: s });
}
add("14b 독폭주 독 객기", A("쟝고", "독폭주", ["객기"]), B(), { aSt: ["psn", "poison"] });
add("14c 독폭주 독 특수기", A("쟝고", "독폭주", ["10만볼트"]), B(), { aSt: ["psn", "poison"] });
add("14d 독폭주 독 지구던지기", A("쟝고", "독폭주", ["지구던지기"]), B(), { aSt: ["psn", "poison"] });
add("15 지우개굴닌자 메가 + 파도타기", A("지우개굴닌자", "유대변화", ["파도타기"], { item: ["Greninjite", "개굴닌자나이트"] }), B(), { mega: 1 });
add("15b 라티아스 메가 미스트볼", A("라티아스", "부유", ["미스트볼"], { item: ["Latiasite", "라티아스나이트"] }), B(), { mega: 1 });
add("15c 라티오스 메가 러스터퍼지", A("라티오스", "부유", ["러스터퍼지"], { item: ["Latiosite", "라티오스나이트"] }), B(), { mega: 1 });
add("15d 히드런 메가 마그마스톰", A("히드런", "타오르는불꽃", ["마그마스톰"], { item: ["Heatranite", "히드런나이트"] }), B(), { mega: 1 });
const bench = { sp: "잠만보", ab: "먹보", mv: ["칼춤"] }, STAT = ["atk", "def", "spa", "spd", "spe"];
function sd([, A, D, p, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => ({ name: SP(x.sp), species: SP(x.sp), ability: AB(x.ab), item: x.item?.[0] ?? "", moves: x.mv.map(MV), level: 50, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Serious" });
  b.setPlayer("p1", { team: [t(A), t(bench)] }); b.setPlayer("p2", { team: [t(D), t(bench)] });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => (p.sec ? Math.floor((d * 92) / 100) : d);
  const a = b.p1.active[0], d = b.p2.active[0];
  b.randomChance = (n, q) => (n === 1 && [24, 8, 10].includes(q) ? false : q === 100 ? !(b.activePokemon === a && p.miss) : false);
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? (p.sec ? 0 : 99) : rnd(m, n));
  if (p.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = p.sub; }
  if (p.aSt) a.setStatus(p.aSt[0]); if (p.dSt) d.setStatus(p.dSt[0]);
  if (p.aF) a.sethp(Math.max(1, Math.floor(a.maxhp * p.aF))); if (p.dF) d.sethp(Math.max(1, Math.floor(d.maxhp * p.dF)));
  a.boosts.spe = 6;
  for (const [x, y] of plan) { if (b.ended || a.fainted || d.fainted) break; const m = b.log.length; b.makeChoices(`move ${x + 1}${p.mega ? " mega" : ""}`, `move ${y + 1}`); if (process.env.LOG) console.log(b.log.slice(m).join("\n")); }
  const bs = (x) => (x.fainted ? "-" : STAT.slice(0, 4).map((s) => x.boosts[s]).join());
  return { aHp: a.hp, dHp: d.hp, sub: d.volatiles.substitute?.hp ?? null, aB: bs(a), dB: bs(d), aAb: a.ability, dAb: d.ability, aSt: a.fainted ? "" : a.status, dSt: d.fainted ? "" : d.status, pp: a.moveSlots[plan[0][0]].maxpp - a.moveSlots[plan[0][0]].pp };
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L_ = (f) => server.ssrLoadModule("/src/lib/" + f);
const data = await L_("data.ts"), state = await L_("battle/state.ts"), rt = await L_("battle/runTurn.ts");
const ST = { poison: "psn", "badly-poisoned": "tox", burn: "brn", paralysis: "par", sleep: "slp" };
function en([, A, D, p, plan]) {
  const mk = (x) => { if (!data.getPokemon(x.sp) || !data.getAbility(x.ab)) throw Error("데이터 없음 " + x.sp + x.ab); const mv = x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })()); return { slot: { pokemonId: x.sp, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: x.item?.[1] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: mv }; };
  const side = (x) => { const l = [mk(x), mk(bench)]; return { slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) }; };
  let st = state.createBattleState({ a: side(A), b: side(D) });
  const pp0 = st.a.remainingPp[A.mv[plan[0][0]]];
  const stat = (c) => ({ condition: c, turnsElapsed: c === "badly-poisoned" ? 1 : 0, isRestSleep: false });
  if (p.sub) st.b.substituteHp = p.sub; if (p.aSt) st.a.status = stat(p.aSt[1]); if (p.dSt) st.b.status = stat(p.dSt[1]);
  if (p.aF) st.a.currentHp = Math.max(1, Math.floor(st.a.maxHp * p.aF)); if (p.dF) st.b.currentHp = Math.max(1, Math.floor(st.b.maxHp * p.dF));
  st.a.stages.spe = 6;
  for (const [x, y] of plan) {
    st.a.accuracyStages.accuracy = p.miss ? -6 : 6; st.b.accuracyStages.accuracy = 6;
    const ch = (l, i, m) => ({ kind: "move", move: data.getMove(l[i]), mega: m });
    const o = rt.runTurn(st, ch(A.mv, x, !!p.mega), ch(D.mv, y), () => (p.sec ? 0.45 : 0.999)); st = o.nextState;
    if (process.env.LOG) console.log(JSON.stringify(o.result.actions.map((q) => ({ who: q.actor, mv: q.move?.id, hit: q.hit, dmg: q.damage }))));
  }
  const a = st.sideA.party[0], d = st.sideB.party[0], bs = (f) => (f.currentHp > 0 ? STAT.slice(0, 4).map((k) => f.stages[k]).join() : "-");
  return { aHp: a.currentHp, dHp: d.currentHp, sub: d.substituteHp ?? null, aB: bs(a), dB: bs(d), aAb: a.effectiveAbilityId, dAb: d.effectiveAbilityId, aSt: ST[a.status.condition] ?? "", dSt: ST[d.status.condition] ?? "", pp: pp0 - a.remainingPp[A.mv[plan[0][0]]] };
}
const abId = (k) => { try { return Dex.abilities.get(AB(k)).id; } catch { return k; } };
let bad = 0, n = 0; const only = process.env.ONLY;
for (const sc of S) {
  if (only && sc[0].split(" ")[0] !== only) continue; n++;
  let s, e; try { s = sd(sc); e = en(sc); e.aAb = abId(e.aAb); e.dAb = abId(e.dAb); } catch (x) { console.log("! " + sc[0] + " " + x.message); bad++; continue; }
  const diff = Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(e[k])); if (diff.length) bad++;
  console.log(`${diff.length ? "×" : "○"} ${sc[0]} | SD ${JSON.stringify(Object.values(s))}` + (diff.length ? " | " + diff.map((k) => `${k}: SD ${s[k]} 엔진 ${e[k]}`).join(", ") : ""));
}
console.log("불일치", bad, "/", n); await server.close(); process.exit(0);
