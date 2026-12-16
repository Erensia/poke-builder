// 8.5 B10 검수 장면 — Showdown(bbd68c4f) vs 엔진. node b10-review-scenes.mjs <SD 폴더> <저장소>   ONLY=E1 LOG=1 로 한 장면만 자세히
// a = 힘껏펀치 쪽, b = 상대. plan = 턴별 [a 기술 번호, b 기술 번호], "s"는 2번 슬롯과 교체
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const N = (o) => (k) => { if (!(k in o)) throw Error("표에 없음 " + k); return o[k]; };
const SP = N({ 루카리오: "Lucario", 엘풍: "Whimsicott", 잠만보: "Snorlax", 히스이조로아크: "Zoroark-Hisui", 빠르모트: "Pawmot", 왕구리: "Politoed", 짜랑고우거: "Kommo-o", 픽시: "Clefable", 콜로솔트: "Garganacl", 포푸니라: "Weavile", 저리더프: "Eelektross", 저승갓숭: "Annihilape", 한카리아스: "Garchomp", 리자몽: "Charizard", 팬텀: "Gengar", 요가램: "Medicham", 메가캥카: "Kangaskhan-Mega", 킬가르도: "Aegislash", 루차불: "Hawlucha" });
const AB = N({ 불굴의마음: "Steadfast", 정신력: "Inner Focus", 짓궂은마음: "Prankster", 먹보: "Gluttony", 일루전: "Illusion", 축전: "Volt Absorb", 저수: "Water Absorb", 방탄: "Bulletproof", 방음: "Soundproof", 매직가드: "Magic Guard", 옹골참: "Sturdy", 프레셔: "Pressure", 부유: "Levitate", 까칠한피부: "Rough Skin", 저주받은바디: "Cursed Body", 맹화: "Blaze", 순수한힘: "Pure Power", 부자유친: "Parental Bond", 틈새포착: "Infiltrator", 악취: "Stench", 하늘의은총: "Serene Grace", 곡예: "Unburden", 의기양양: "Vital Spirit" });
const IT = N({ 탈출버튼: "Eject Button", 레드카드: "Red Card", 왕의징표석: "King's Rock", 기합의띠: "Focus Sash", 구애스카프: "Choice Scarf", 메트로놈: "Metronome", 자뭉열매: "Sitrus Berry", 생명의구슬: "Life Orb", 멘탈허브: "Mental Herb", 풍선: "Air Balloon" });
const MV = N({ 힘껏펀치: "Focus Punch", 칼춤: "Swords Dance", 누르기: "Body Slam", 속이기: "Fake Out", 유턴: "U-turn", 내던지기: "Fling", 지구던지기: "Seismic Toss", 더블어택: "Dual Wingbeat", 하이퍼보이스: "Hyper Voice", 볼부비부비: "Nuzzle", 파도타기: "Surf", 섀도볼: "Shadow Ball", 앙코르: "Encore", 이판사판태클: "Double-Edge", 도깨비불: "Will-O-Wisp", 기습: "Sucker Punch", 방어: "Protect", 비장의무기: "Last Resort", 부리캐논: "Beak Blast", 지진: "Earthquake", 분함의발구르기: "Stomping Tantrum", 땅가르기: "Fissure", 죽기살기: "Endeavor", 흉내쟁이: "Copycat", 사슬묶기: "Disable", 트집: "Torment", 길동무: "Destiny Bond", 전기자석파: "Thunder Wave", 트리플악셀: "Triple Axel", 에어슬래시: "Air Slash", 드래곤테일: "Dragon Tail", 대타출동: "Substitute", 배턴터치: "Baton Pass", 인파이트: "Close Combat", 미래예지: "Future Sight", 눈사태: "Avalanche", 원한: "Spite", 지휘: "Instruct", 도발: "Taunt", 카운터: "Counter", 기가임팩트: "Giga Impact" });
const A = (x = {}) => ({ sp: "루카리오", ab: "불굴의마음", mv: ["힘껏펀치", "칼춤", "분함의발구르기"], ...x });
const B = (m = ["누르기", "칼춤"], x = {}) => ({ sp: "엘풍", ab: "짓궂은마음", mv: m, ...x });
const one = [[0, 0]];
export const S = [
  ["H1 유턴에 맞음(상대가 교체된 뒤)", A(), B(["유턴", "칼춤"]), {}, one],
  ["H2 고정 피해(지구던지기)", A(), B(["지구던지기", "칼춤"]), {}, one],
  ["H3 연속기가 대타를 깨고 본체까지", A(), B(["트리플악셀", "칼춤"]), { sub: 5 }, one],
  ["H4 소리 기술이 대타를 통과", A(), B(["하이퍼보이스", "칼춤"]), { sub: 60 }, one],
  ["H5 틈새포착이 대타를 통과", A(), B(["누르기", "칼춤"], { ab: "틈새포착" }), { sub: 60 }, one],
  ["H6 연속기가 대타를 정확히 마지막 타에 깸(본체 무사)", A(), B(["트리플악셀", "칼춤"]), { sub: 45 }, one],
  ["H7 부자유친: 첫 타가 대타를 깨고 둘째 타가 본체", A(), B(["누르기", "칼춤"], { sp: "메가캥카", ab: "부자유친" }), { sub: 5 }, one],
  ["H8 기합의띠로 버팀", A({ item: "기합의띠" }), B(["인파이트", "칼춤"], { sp: "요가램", ab: "순수한힘" }), {}, one],
  ["H9 옹골참으로 일격기 무효", A({ sp: "콜로솔트", ab: "옹골참" }), B(["땅가르기", "칼춤"]), { ohko: 1 }, one],
  ["H10 매직가드여도 흐트러짐", A({ sp: "픽시", ab: "매직가드" }), B(), {}, one],
  ["H11 기습에 맞음", A(), B(["기습", "칼춤"]), {}, one],
  ["H12 죽기살기 실패면 유지", A(), B(["죽기살기", "칼춤"]), { aHp: 60 }, one],
  ["H13 상대가 반동으로 쓰러짐", A(), B(["이판사판태클", "칼춤"]), { bHp: 1 }, one],
  ["N1 축전으로 흡수", A({ sp: "빠르모트", ab: "축전" }), B(["볼부비부비", "칼춤"]), {}, one],
  ["N2 저수로 흡수", A({ sp: "왕구리", ab: "저수" }), B(["파도타기", "칼춤"]), {}, one],
  ["N3 방탄", A({ sp: "짜랑고우거", ab: "방탄" }), B(["섀도볼", "칼춤"]), {}, one],
  ["N4 방음", A({ sp: "짜랑고우거", ab: "방음" }), B(["하이퍼보이스", "칼춤"]), {}, one],
  ["N5 부유", A({ sp: "저리더프", ab: "부유" }), B(["지진", "칼춤"]), {}, one],
  ["N6 풍선", A({ item: "풍선" }), B(["지진", "칼춤"]), {}, one],
  ["N7 도깨비불", A(), B(["도깨비불", "칼춤"]), {}, one],
  ["N8 상대 방어에 막힘", A(), B(["방어", "칼춤"]), {}, one],
  ["N9 미래예지에 맞은 다음 턴", A(), B(["미래예지", "칼춤"], { sp: "요가램", ab: "순수한힘" }), {}, [[1, 0], [1, 1], [0, 1]]],
  ["F1 속이기 + 정신력", A({ ab: "정신력" }), B(["속이기", "칼춤"]), {}, one],
  ["F2 속이기 + 대타", A(), B(["속이기", "칼춤"]), { sub: 60 }, one],
  ["F3 왕의징표석", A(), B(["지구던지기", "칼춤"], { item: "왕의징표석" }), { lucky: 1 }, one],
  ["F4 내던지기(왕의징표석)", A(), B(["내던지기", "칼춤"], { item: "왕의징표석" }), {}, one],
  ["F5 에어슬래시 풀죽음 + 대타", A(), B(["에어슬래시", "칼춤"]), { sub: 90, lucky: 1 }, one],
  ["F6 (대조) 힘껏펀치가 아니면 풀죽음·불굴의마음", A(), B(["속이기", "칼춤"]), {}, [[1, 0]]],
  ["O1 마비로 못 움직임이 먼저", A(), B(["지구던지기", "칼춤"]), { aSt: "par", lucky: 1 }, one],
  ["O2 잠듦 + 맞음", A(), B(), { aSt: "slp" }, one],
  ["O3 도발 + 맞음", A(), B(["도발", "누르기"]), {}, [[0, 0], [0, 1]]],
  ["T1 둘 다 힘껏펀치: 느린 쪽이 실패", A(), B(["힘껏펀치", "칼춤"]), {}, one],
  ["T2 부리캐논(빠름)에 맞음", A(), B(["부리캐논", "칼춤"]), {}, one],
  ["T3 부리캐논(느림)을 때림", A(), B(["부리캐논", "칼춤"], { sp: "잠만보", ab: "먹보" }), {}, one],
  ["T4 눈사태(−4)보다 먼저", A(), B(["눈사태", "칼춤"]), {}, one],
  ["E1 앙코르로 힘껏펀치로 바뀜(안내도 나옴)", A(), B(["칼춤", "앙코르"]), {}, [[0, 0], [1, 1]]],
  ["E2 힘껏펀치 → 앙코르로 칼춤", A(), B(["칼춤", "앙코르"]), {}, [[1, 0], [0, 1]]],
  ["E3 흐트러진 다음 턴 앙코르: 쓴 기술이 없어 실패", A(), B(["누르기", "앙코르"]), {}, [[0, 0], [0, 1]]],
  ["E4 흐트러진 다음 턴 사슬묶기 실패", A(), B(["누르기", "사슬묶기"]), {}, [[0, 0], [0, 1]]],
  ["E5 앙코르로 묶인 힘껏펀치가 다음 턴 맞음", A(), B(["칼춤", "앙코르", "누르기"]), {}, [[0, 0], [1, 1], [0, 2]]],
  ["M1 구애스카프: 실패하면 잠기지 않음", A({ item: "구애스카프" }), B(), {}, [[0, 0], [1, 1]]],
  ["M2 메트로놈: 성공 → 실패 → 성공", A({ item: "메트로놈" }), B(["칼춤", "누르기"]), {}, [[0, 0], [0, 1], [0, 0]]],
  ["M3 비장의무기: 힘껏펀치가 성공한 뒤에만 쓸 수 있음", A({ mv: ["힘껏펀치", "비장의무기"] }), B(), {}, [[0, 0], [0, 1], [1, 1]]],
  ["M4 프레셔: 실패하면 PP 0", A(), B(["누르기", "칼춤"], { sp: "포푸니라", ab: "프레셔" }), {}, [[0, 0], [0, 1]]],
  ["M5 흐트러진 힘껏펀치 뒤 방어 연속 카운트", A({ mv: ["힘껏펀치", "방어"] }), B(), {}, [[1, 0], [0, 0], [1, 0]]],
  ["M6 트집: 실패한 힘껏펀치는 다시 쓸 수 있음", A(), B(["누르기", "트집", "칼춤"]), {}, [[1, 1], [0, 0], [0, 2]]],
  ["M7 흉내쟁이는 힘껏펀치를 못 따라 함", A(), B(["흉내쟁이", "칼춤"]), {}, [[0, 1], [0, 0]]],
  ["W1 탈출버튼으로 물러났다 다시 나옴", A({ item: "탈출버튼" }), B(), {}, [[0, 0], ["s", 1], [0, 1]]],
  ["W2 레드카드로 상대가 끌려 나감", A({ item: "레드카드" }), B(), {}, one],
  ["W3 흐트러진 다음 턴 성공", A(), B(), {}, [[0, 0], [0, 1]]],
  ["I1 일루전: 안내 이름", A({ sp: "히스이조로아크", ab: "일루전" }), B(), {}, [[0, 1]]],
  ["I2 일루전: 맞아서 풀림 + 실패", A({ sp: "히스이조로아크", ab: "일루전" }), B(["에어슬래시", "칼춤"]), {}, one],
  ["L1 흐트러진 다음 턴 분함의발구르기", A(), B(), {}, [[0, 0], [2, 1]]],
  ["L2 생명의구슬: 실패하면 반동 없음", A({ item: "생명의구슬" }), B(), {}, one],
];
const bench = { sp: "잠만보", ab: "먹보", mv: ["칼춤"] };
const STAT = ["atk", "def", "spa", "spd", "spe"];
const KO = { Lucario: "루카리오", Whimsicott: "엘풍", Snorlax: "잠만보", "Zoroark-Hisui": "조로아크(히스이)", Pawmot: "빠르모트", Politoed: "왕구리", "Kommo-o": "짜랑고우거", Clefable: "픽시", Garganacl: "콜로솔트", Eelektross: "저리더프" };
const who = (n) => KO[n] ?? n;
function sd([, X, D, p, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => ({ name: SP(x.sp), species: SP(x.sp), ability: AB(x.ab), item: x.item ? IT(x.item) : "", moves: x.mv.map(MV), level: 50, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Serious" });
  b.setPlayer("p1", { team: [t(X), t(bench)] }); b.setPlayer("p2", { team: [t(D), t(bench)] });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  const lk = !!(p.lucky || p.ohko); b.randomizer = (d) => (lk ? Math.floor((d * 85) / 100) : d);
  b.randomChance = (n, d) => (d === 100 && n >= 80 ? !p.miss : lk);
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? (p.lucky || p.ohko ? 0 : 99) : rnd(m, n));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (p.aSt) { a.setStatus(p.aSt); if (p.aSt === "slp") { a.statusState.time = 3; a.statusState.startTime = 3; } }
  if (p.sub) { a.addVolatile("substitute"); a.volatiles.substitute.hp = p.sub; }
  if (p.aHp) a.sethp(p.aHp); if (p.bHp) d.sethp(p.bHp);
  const r = [];
  for (const [x, y] of plan) {
    if (b.ended || a.fainted) break;
    const m = b.log.length;
    const pick = (s, i) => { if (i === "s") return "switch 2"; const q = s.activeRequest.active[0].moves; return q[i] && !q[i].disabled ? "move " + (i + 1) : "default"; };
    b.makeChoices(pick(b.p1, x), pick(b.p2, y));
    for (let i = 0; i < 3 && b.requestState === "switch"; i++) { for (const s of b.sides) if (s.activeRequest?.forceSwitch) s.choose("switch 2"); if (b.allChoicesDone()) b.commitChoices(); }
    const L = b.log.slice(m).filter((l, i, q) => !l.startsWith("|split") && !(i && q[i - 1] === l));
    if (process.env.LOG) console.log(L.join("\n"));
    r.push([L.filter((l) => l.startsWith("|-singleturn") && l.includes("Focus Punch")).map((l) => who(l.split("|")[2].split(": ")[1])).join("+"), L.some((l) => /^\|cant\|p1a.*\|Focus Punch\|/.test(l)) ? "흐트러짐" : L.some((l) => /^\|cant\|p1a.*flinch/.test(l)) ? "풀죽음" : L.some((l) => /^\|cant\|p1a/.test(l)) ? "막힘" : "", a.moveLastTurnResult === false]);
  }
  const on = (x, i) => b.sides[i].active[0] === x && !x.fainted, bs = (x, i) => (on(x, i) ? STAT.map((s) => x.boosts[s]).join() : "-");
  return { aHp: a.hp, bHp: d.hp, sub: on(a, 0) ? a.volatiles.substitute?.hp ?? null : null, aB: bs(a, 0), bB: bs(d, 1), pp: a.moveSlots[0].pp, pp2: a.moveSlots[1].pp, aIt: !!a.item, bIt: !!d.item, aSt: a.fainted ? "" : a.status, bSt: d.fainted ? "" : d.status, aOn: on(a, 0), bOn: on(d, 1), lock: on(a, 0) ? a.volatiles.choicelock?.move ?? "" : "", enc: on(a, 0) && !!a.volatiles.encore, dis: on(a, 0) && !!a.volatiles.disable, ann: r.map((z) => z[0]).join("/"), cant: r.map((z) => z[1]).join("/"), fail: r.map((z) => z[2]).join() };
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L_ = (f) => server.ssrLoadModule("/src/lib/" + f);
const data = await L_("data.ts"), state = await L_("battle/state.ts"), rt = await L_("battle/runTurn.ts"), mf = await L_("battle/moveFailure.ts");
const ST = { poison: "psn", "badly-poisoned": "tox", burn: "brn", paralysis: "par", sleep: "slp", freeze: "frz" };
function en([, X, D, p, plan]) {
  const mk = (x) => { const id = x.sp.replace(/^메가/, ""); for (const [f, k] of [["getPokemon", id], ["getAbility", x.ab], ["getItem", x.item]]) if (k && !data[f](k)) throw Error("데이터 없음 " + k); const mv = x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })()); return { slot: { pokemonId: id, moves: [...x.mv, null, null, null].slice(0, 4), ability: x.ab, item: x.item ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: mv }; };
  const side = (x) => { const l = [mk(x), mk(bench)]; return { slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) }; };
  let st = state.createBattleState({ a: side(X), b: side(D) });
  if (D.sp.startsWith("메가")) { const k = data.getPokemon(D.sp.slice(2)).megaEvolutions[0]; st.b.effectiveAbilityId = D.ab; const base = k.baseStats ?? k.stats; if (base) st.b.realStats = { ...st.b.realStats, ...Object.fromEntries(STAT.map((s) => [s, (base[s] ?? 0) + 20])) }; }
  if (p.aSt) st.a.status = { condition: p.aSt === "slp" ? "sleep" : "paralysis", turnsElapsed: 0, isRestSleep: false };
  if (p.sub) st.a.substituteHp = p.sub; if (p.aHp) st.a.currentHp = p.aHp; if (p.bHp) st.b.currentHp = p.bHp;
  st.b.accuracyStages.accuracy = p.miss ? -6 : 6; st.a.accuracyStages.accuracy = 6;
  const rr = () => (p.lucky || p.ohko ? 0 : 0.999), r = [];
  for (const [x, y] of plan) {
    if (!st.sideA.party[0].currentHp) break;
    const ch = (l, i, f) => { if (i === "s") return { kind: "switch", toIndex: f === st.a ? st.sideA.activeIndex ^ 1 : st.sideB.activeIndex ^ 1 }; const e = f.volatile.active.encore?.moveId; return { kind: "move", move: data.getMove(e ?? l[i]) }; };
    let o = rt.runTurn(st, ch(X.mv, x, st.a), ch(D.mv, y, st.b), rr); const first = o.result ?? o.partialResult;
    for (let i = 0; i < 3 && o.awaitingSelfSwitch; i++) o = rt.resumeTurn(o._ctx, (o.awaitingSelfSwitch.side === "a" ? o.nextState.sideA : o.nextState.sideB).activeIndex ^ 1);
    const act = o.result.actions.find((q) => q.actor === "a"); st = o.nextState;
    const ann = o.result.turnStartAnnouncements.filter((s) => s.includes("집중")).map((s) => s.split(/은\(는\)|은 |는 /)[0]);
    if (process.env.LOG) console.log(JSON.stringify(o.result.turnStartAnnouncements), JSON.stringify({ ...act, move: act?.move.id }));
    r.push([ann.join("+"), act?.blockedReason === "focusLost" ? "흐트러짐" : act?.blockedReason === "flinch" ? "풀죽음" : act?.blockedReason && act.blockedReason !== "usageCondition" ? "막힘" : "", act ? mf.actionFailed(act) : false]);
  }
  const a = st.sideA.party[0], d = st.sideB.party[0], on = (f, s) => s.activeIndex === 0 && f.currentHp > 0, bs = (f, s) => (on(f, s) ? STAT.map((k) => f.stages[k]).join() : "-");
  const aa = on(a, st.sideA), lockId = aa ? a.choiceLockedMoveId : undefined;
  return { aHp: a.currentHp, bHp: d.currentHp, sub: aa ? a.substituteHp ?? null : null, aB: bs(a, st.sideA), bB: bs(d, st.sideB), pp: a.remainingPp[X.mv[0]], pp2: a.remainingPp[X.mv[1]], aIt: !!a.currentItemId && !a.itemConsumed, bIt: !!d.currentItemId && !d.itemConsumed, aSt: a.currentHp ? ST[a.status.condition] ?? "" : "", bSt: d.currentHp ? ST[d.status.condition] ?? "" : "", aOn: aa, bOn: on(d, st.sideB), lock: lockId ? MV(lockId).toLowerCase().replace(/[^a-z]/g, "") : "", enc: aa && !!a.volatile.active.encore, dis: aa && !!a.volatile.active.disable, ann: r.map((z) => z[0]).join("/"), cant: r.map((z) => z[1]).join("/"), fail: r.map((z) => z[2]).join(), stale: [a, d].some((f) => f.focusPunch && st.sideA.activeIndex && f === a) || undefined };
}
let bad = 0, n = 0; const only = process.env.ONLY;
for (const sc of S) {
  if (only && sc[0].split(" ")[0] !== only) continue; n++;
  let s, e; try { s = sd(sc); e = en(sc); } catch (x) { console.log("! " + sc[0] + " " + x.message); bad++; continue; }
  const diff = Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(e[k])); if (diff.length) bad++;
  console.log(`${diff.length ? "×" : "○"} ${sc[0]} | SD ${s.cant || "-"} pp${s.pp} b${s.bHp} 안내 ${s.ann} 실패 ${s.fail}` + (diff.length ? " | " + diff.map((k) => `${k}: SD ${s[k]} 엔진 ${e[k]}`).join(", ") : ""));
}
console.log("불일치", bad, "/", n); await server.close(); process.exit(0);
