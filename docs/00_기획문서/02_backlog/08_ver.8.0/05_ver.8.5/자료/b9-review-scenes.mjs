// 8.5 B9 검수 추가 장면 — Showdown(bbd68c4f) vs 엔진. node b9-review-scenes.mjs <SD 빌드> <저장소>
// 설계 장면 25개(b9-design-scenes.mjs)에 없는 것만 담는다. plan = 턴별 [a 기술 번호, b 기술 번호]
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Teams, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const N = (o) => (k) => { if (!(k in o)) throw Error("표에 없음 " + k); return o[k]; };
const SP = N({ 엘풍: "Whimsicott", 캥카: "Kangaskhan", 잠만보: "Snorlax", 팬텀: "Gengar", 한카리아스: "Garchomp", 루차불: "Hawlucha", 저승갓숭: "Annihilape", 메가파비코리: "Altaria-Mega", 메가장크로다일: "Feraligatr-Mega", 메가캥카: "Kangaskhan-Mega", 라이츄: "Raichu", 데스니칸: "Cofagrigus", 조로아크: "Zoroark", 킬가르도: "Aegislash", 사다이사: "Sandaconda", 두드리짱: "Tinkaton", 님피아: "Sylveon", 픽시: "Clefable", 켄타로스: "Tauros" });
const AB = N({ 짓궂은마음: "Prankster", 틈새포착: "Infiltrator", 배짱: "Scrappy", 부자유친: "Parental Bond", 먹보: "Gluttony", 저주받은바디: "Cursed Body", 까칠한피부: "Rough Skin", 곡예: "Unburden", 의기양양: "Vital Spirit", 페어리스킨: "Pixilate", 드래곤스킨: "Dragonize", 정전기: "Static", 미라: "Mummy", 일루전: "Illusion", 배틀스위치: "Stance Change", 모래뿜기: "Sand Spit", 나쁜손버릇: "Pickpocket", 매직가드: "Magic Guard", 우격다짐: "Sheer Force", 두꺼운지방: "Thick Fat" });
const IT = N({ 노말주얼: "Normal Gem", 왕의징표석: "King's Rock", 풍선: "Air Balloon", 레드카드: "Red Card", 탈출버튼: "Eject Button", 생명의구슬: "Life Orb", 조개껍질방울: "Shell Bell", 울퉁불퉁멧: "Rocky Helmet", 자뭉열매: "Sitrus Berry", 카리열매: "Chilan Berry", 구애스카프: "Choice Scarf" });
const MV = N({ 죽기살기: "Endeavor", 칼춤: "Swords Dance", 방어: "Protect", 누르기: "Body Slam", 분노의주먹: "Rage Fist", 눈사태: "Avalanche", 힘껏펀치: "Focus Punch", 대타출동: "Substitute", 버티기: "Endure", 카운터: "Counter", 메탈버스트: "Metal Burst", 킹실드: "King's Shield", 니들가드: "Spiky Shield", 부리캐논: "Beak Blast", 잠꼬대: "Sleep Talk", 분함의발구르기: "Stomping Tantrum", 앙코르: "Encore", 공중날기: "Fly" });
const U = (x = {}) => ({ sp: "엘풍", ab: "짓궂은마음", mv: ["죽기살기", "칼춤"], ...x });
const L = (x = {}) => ({ sp: "잠만보", ab: "먹보", mv: ["칼춤", "방어"], ...x });
const one = [[0, 0]];
export const S = [
  ["G1 노말주얼: 맞으면 소모", U({ item: "노말주얼" }), L(), { aHp: 30 }, one],
  ["G2 노말주얼: 사용자 HP가 많아 실패하면 유지", U({ item: "노말주얼" }), L(), { aHp: 100, dHp: 90 }, one],
  ["G3 노말주얼: 고스트 무효면 유지", U({ item: "노말주얼" }), L({ sp: "팬텀", ab: "저주받은바디" }), { aHp: 30 }, one],
  ["G4 노말주얼: 방어에 막히면 유지", U({ item: "노말주얼" }), L(), { aHp: 30 }, [[0, 1]]],
  ["G5 노말주얼 + 대타: 소모", U({ item: "노말주얼" }), L(), { aHp: 30, sub: 40 }, one],
  ["G6 루차불 곡예 + 노말주얼", U({ sp: "루차불", ab: "곡예", item: "노말주얼" }), L(), { aHp: 30 }, one],
  ["G7 페어리스킨이면 노말주얼 유지", U({ sp: "메가파비코리", ab: "페어리스킨", item: "노말주얼" }), L(), { aHp: 30 }, one],
  ["G3' (대조) 누르기 → 고스트 + 노말주얼", U({ item: "노말주얼", mv: ["누르기", "칼춤"] }), L({ sp: "팬텀", ab: "저주받은바디" }), {}, one],
  ["G4' (대조) 누르기 → 방어 + 노말주얼", U({ item: "노말주얼", mv: ["누르기", "칼춤"] }), L(), {}, [[0, 1]]],
  ["G5' (대조) 누르기 빗나감 + 노말주얼", U({ item: "노말주얼", mv: ["누르기", "칼춤"] }), L(), { miss: 1 }, one],
  ["G8 노말주얼 + 나쁜손버릇: 먼저 써서 못 훔친다", U({ item: "노말주얼" }), L({ sp: "두드리짱", ab: "나쁜손버릇" }), { aHp: 30 }, one],
  ["G9 빗나가면 노말주얼 유지", U({ item: "노말주얼" }), L(), { aHp: 30, miss: 1 }, one],
  ["K1 왕의징표석 풀죽음", U({ item: "왕의징표석" }), L(), { aHp: 30, lucky: 1 }, one],
  ["K2 왕의징표석 + 대타: 풀죽음 없음", U({ item: "왕의징표석" }), L(), { aHp: 30, sub: 40, lucky: 1 }, one],
  ["K3 왕의징표석 + 실패: 풀죽음 없음", U({ item: "왕의징표석" }), L(), { aHp: 100, dHp: 90, lucky: 1 }, one],
  ["B1 풍선", U(), L({ item: "풍선" }), { aHp: 30 }, one],
  ["B2 풍선 + 대타", U(), L({ item: "풍선" }), { aHp: 30, sub: 40 }, one],
  ["B3 풍선 + 실패", U(), L({ item: "풍선" }), { aHp: 100, dHp: 90 }, one],
  ["R1 분노의주먹 누적", U({ ab: "배짱" }), L({ sp: "저승갓숭", ab: "의기양양", mv: ["칼춤", "분노의주먹"] }), {}, [[0, 1]]],
  ["R2 분노의주먹 누적 + 대타(안 쌓임)", U({ ab: "배짱" }), L({ sp: "저승갓숭", ab: "의기양양", mv: ["칼춤", "분노의주먹"] }), { sub: 40 }, [[0, 1]]],
  ["R3 눈사태 2배", U(), L({ mv: ["눈사태", "칼춤"] }), { aHp: 130 }, one],
  ["R3b 눈사태 + 대타(2배 아님)", U(), L({ mv: ["눈사태", "칼춤"] }), { aHp: 130, sub: 40 }, one],
  ["R4 힘껏펀치 집중 깨짐", U(), L({ mv: ["힘껏펀치", "칼춤"] }), { aHp: 100 }, one],
  ["R4b 힘껏펀치 + 대타(안 깨짐)", U(), L({ mv: ["힘껏펀치", "칼춤"] }), { aHp: 100, sub: 40 }, one],
  ["R4' (대조) 누르기 → 힘껏펀치 집중 깨짐", U({ mv: ["누르기", "칼춤"] }), L({ mv: ["힘껏펀치", "칼춤"] }), {}, one],
  ["R5 메탈버스트 되받기", U(), L({ mv: ["메탈버스트", "칼춤"] }), { aHp: 100 }, one],
  ["R6 부리캐논 화상", U(), L({ mv: ["부리캐논", "칼춤"] }), { aHp: 120 }, one],
  ["R7 실패 뒤 카운터는 실패", U(), L({ mv: ["카운터", "칼춤"] }), { aHp: 100, dHp: 90 }, one],
  ["A1 정전기", U(), L({ sp: "라이츄", ab: "정전기" }), { aHp: 30, lucky: 1 }, one],
  ["A2 미라", U(), L({ sp: "데스니칸", ab: "미라" }), { aHp: 30 }, one],
  ["A2b 배짱 → 미라", U({ sp: "캥카", ab: "배짱" }), L({ sp: "데스니칸", ab: "미라" }), { aHp: 30 }, one],
  ["A3 모래뿜기", U(), L({ sp: "사다이사", ab: "모래뿜기" }), { aHp: 30 }, one],
  ["A4 나쁜손버릇", U({ item: "구애스카프" }), L({ sp: "두드리짱", ab: "나쁜손버릇" }), { aHp: 30 }, one],
  ["A5 저주받은바디(배짱)", U({ sp: "캥카", ab: "배짱" }), L({ sp: "팬텀", ab: "저주받은바디" }), { aHp: 30, lucky: 1 }, [[0, 0], [0, 0]]],
  ["A6 매직가드 + 생명의구슬·울퉁불퉁멧", U({ sp: "픽시", ab: "매직가드", item: "생명의구슬" }), L({ item: "울퉁불퉁멧" }), { aHp: 30 }, one],
  ["A7 우격다짐 + 생명의구슬(반동 있음)", U({ sp: "켄타로스", ab: "우격다짐", item: "생명의구슬" }), L(), { aHp: 30 }, one],
  ["A8 까칠한피부로 사용자가 기절", U(), L({ sp: "한카리아스", ab: "까칠한피부" }), { aHp: 5 }, one],
  ["T1 페어리스킨 → 고스트에게 통함", U({ sp: "메가파비코리", ab: "페어리스킨" }), L({ sp: "팬텀", ab: "저주받은바디" }), { aHp: 30 }, one],
  ["T2 드래곤스킨 → 페어리 무효", U({ sp: "메가장크로다일", ab: "드래곤스킨" }), L({ sp: "님피아", ab: "페어리스킨" }), { aHp: 30 }, one],
  ["T3 드래곤스킨 → 고스트에게 통함", U({ sp: "메가장크로다일", ab: "드래곤스킨" }), L({ sp: "팬텀", ab: "저주받은바디" }), { aHp: 30 }, one],
  ["D1 킹실드(접촉 페널티)", U(), L({ sp: "킬가르도", ab: "배틀스위치", mv: ["킹실드", "칼춤"] }), { aHp: 30 }, one],
  ["D2 니들가드(접촉 피해)", U(), L({ mv: ["니들가드", "칼춤"] }), { aHp: 60 }, one],
  ["D3 방어 + 사용자 HP가 많음(실패 아님)", U(), L(), { aHp: 100, dHp: 90 }, [[0, 1]]],
  ["D4 버티기", U(), L({ mv: ["버티기", "칼춤"] }), { aHp: 30 }, one],
  ["I1 카리열매는 줄이지도 먹지도 않음", U(), L({ item: "카리열매" }), { aHp: 30 }, one],
  ["I2 대타 + 레드카드(발동 안 함)", U(), L({ item: "레드카드" }), { aHp: 30, sub: 40 }, one],
  ["I3 대타 + 틈새포착 + 레드카드", U({ ab: "틈새포착" }), L({ item: "레드카드" }), { aHp: 30, sub: 40 }, one],
  ["I4 실패 + 레드카드", U(), L({ item: "레드카드" }), { aHp: 100, dHp: 90 }, one],
  ["I5 실패 + 탈출버튼", U(), L({ item: "탈출버튼" }), { aHp: 100, dHp: 90 }, one],
  ["I6 대타 + 생명의구슬", U({ item: "생명의구슬" }), L(), { aHp: 40, sub: 40 }, one],
  ["I7 대타 + 조개껍질방울(회복 없음)", U({ item: "조개껍질방울" }), L(), { aHp: 40, sub: 40 }, one],
  ["I8 레드카드 + 생명의구슬(반동 없음)", U({ item: "생명의구슬" }), L({ item: "레드카드" }), { aHp: 40 }, one],
  ["I9 실패 + 생명의구슬·울퉁불퉁멧", U({ item: "생명의구슬" }), L({ item: "울퉁불퉁멧" }), { aHp: 100, dHp: 90 }, one],
  ["E1 HP가 같으면 실패", U(), L(), { aHp: 90, dHp: 90 }, one],
  ["E2 차이 1", U(), L(), { aHp: 89, dHp: 90 }, one],
  ["E3 실패 뒤 분함의발구르기 2배", U({ mv: ["죽기살기", "분함의발구르기"] }), L(), { aHp: 100, dHp: 90 }, [[0, 1], [1, 0]]],
  ["E3b 실패(HP) 뒤 분함의발구르기 2배", U({ mv: ["죽기살기", "분함의발구르기"] }), L(), { aHp: 100, dHp: 90 }, [[0, 0], [1, 0]]],
  ["E3c 대타에 맞은 뒤 분함의발구르기(2배 아님)", U({ mv: ["죽기살기", "분함의발구르기"] }), L(), { aHp: 30, sub: 40 }, [[0, 0], [1, 0]]],
  ["E4 잠꼬대로 부름", U({ mv: ["잠꼬대", "죽기살기"], slp: 1 }), L(), { aHp: 30, sub: 40 }, one],
  ["E5 부자유친 + 대타: 한 번만(대타가 깨져도 본체 유지)", U({ sp: "메가캥카", ab: "부자유친" }), L(), { aHp: 30, dHp: 150, sub: 40 }, one],
  ["E6 부자유친 + 울퉁불퉁멧: 반동 한 번", U({ sp: "메가캥카", ab: "부자유친" }), L({ item: "울퉁불퉁멧" }), { aHp: 60 }, one],
  ["E7 빗나감 + 사용자 HP가 많음", U(), L(), { aHp: 100, dHp: 90, miss: 1 }, one],
];
const bench = { sp: "잠만보", ab: "먹보", mv: ["칼춤"] };
const STAT = ["atk", "def", "spa", "spd", "spe"];
function sd([, A, D, p, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => ({ name: SP(x.sp), species: SP(x.sp), ability: AB(x.ab), item: x.item ? IT(x.item) : "", moves: x.mv.map(MV), level: 50, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Serious" });
  b.setPlayer("p1", { team: [t(A), t(bench)] }); b.setPlayer("p2", { team: [t(D), t(bench)] });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = (n, d) => (n === 1 && (d === 24 || d === 8) ? false : d === 100 && n >= 90 ? !p.miss : !!p.lucky);
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? (p.lucky ? 0 : 99) : rnd(m, n));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (A.slp) { a.setStatus("slp"); a.statusState.time = 3; a.statusState.startTime = 3; }
  if (p.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = p.sub; }
  if (p.aHp) a.sethp(p.aHp); if (p.dHp) d.sethp(p.dHp);
  const fails = [];
  for (const [x, y] of plan) {
    if (b.ended || a.fainted || d.fainted) break;
    const m = b.log.length;
    const pick = (s, i) => { const q = s.activeRequest.active[0].moves; return q[i] && !q[i].disabled ? "move " + (i + 1) : "default"; };
    b.makeChoices(pick(b.p1, x), pick(b.p2, y)); fails.push(a.moveLastTurnResult === false);
    if (process.env.LOG) console.log(b.log.slice(m).join("\n"));
    for (let i = 0; i < 3 && b.requestState === "switch"; i++) { for (const s of b.sides) if (s.activeRequest?.forceSwitch) s.choose("switch 2"); if (b.allChoicesDone()) b.commitChoices(); }
  }
  const on = (x, i) => b.sides[i].active[0] === x && !x.fainted;
  const bs = (x, i) => (on(x, i) ? STAT.map((s) => x.boosts[s]).join() : "-");
  return { aHp: a.hp, dHp: d.hp, sub: on(d, 1) ? d.volatiles.substitute?.hp ?? null : null, aB: bs(a, 0), dB: bs(d, 1), aIt: !!a.item, dIt: !!d.item, aSt: a.fainted ? "" : a.status, dSt: d.status, aOn: on(a, 0), dOn: on(d, 1), unb: on(a, 0) && !!a.volatiles.unburden, mummy: on(a, 0) && a.ability === "mummy", wea: b.field.weather, fail: fails.join() };
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L_ = (f) => server.ssrLoadModule("/src/lib/" + f);
const data = await L_("data.ts"), state = await L_("battle/state.ts"), rt = await L_("battle/runTurn.ts"), mf = await L_("battle/moveFailure.ts");
const ST = { poison: "psn", "badly-poisoned": "tox", burn: "brn", paralysis: "par", sleep: "slp", freeze: "frz" }, WE = { 모래바람: "sandstorm" };
function en([, A, D, p, plan]) {
  const mk = (x) => { const id = x.sp.replace(/^메가/, ""); for (const [f, k] of [["getPokemon", id], ["getAbility", x.ab], ["getItem", x.item]]) if (k && !data[f](k)) throw Error("데이터 없음 " + k); const mv = x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })()); return { slot: { pokemonId: id, moves: [...x.mv, null, null, null].slice(0, 4), ability: x.ab, item: x.item ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: mv }; };
  const side = (x) => { const l = [mk(x), mk(bench)]; return { slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) }; };
  let st = state.createBattleState({ a: side(A), b: side(D) });
  // 메가 종은 실능 대신 특성만 넣는다(피해가 HP로만 정해져 결과가 같다). 메가장크로다일의 드래곤 타입도 이 장면엔 영향 없음
  if (A.sp.startsWith("메가")) st.a.effectiveAbilityId = A.ab;
  if (A.slp) st.a.status = { condition: "sleep", turnsElapsed: 0, isRestSleep: false };
  if (p.sub) st.b.substituteHp = p.sub; if (p.aHp) st.a.currentHp = p.aHp; if (p.dHp) st.b.currentHp = p.dHp;
  if (p.miss) st.a.accuracyStages.accuracy = -6; else st.a.accuracyStages.accuracy = 6;
  const r = () => (p.lucky ? 0 : 0.999), fails = [];
  for (const [x, y] of plan) {
    if (!st.sideA.party[0].currentHp || !st.sideB.party[0].currentHp) break;
    const ch = (l, i, f) => { const m = data.getMove(l[i]); return { kind: "move", move: p.lucky && f.volatile.active.disable && i === 0 ? data.getMove(l[1]) : m }; };
    let o = rt.runTurn(st, ch(A.mv, x, st.a), ch(D.mv, y, st.b), r); const first = o.result;
    for (let i = 0; i < 3 && o.awaitingSelfSwitch; i++) o = rt.resumeTurn(o._ctx, 1);
    const act = [...o.result.actions, ...first.actions].find((q) => q.actor === "a"); fails.push(act ? mf.actionFailed(act) : "없음"); st = o.nextState;
    if (process.env.LOG) console.log(JSON.stringify(act));
  }
  const a = st.sideA.party[0], d = st.sideB.party[0], on = (f, s) => s.activeIndex === 0 && f.currentHp > 0;
  const bs = (f, s) => (on(f, s) ? STAT.map((k) => f.stages[k]).join() : "-");
  return { aHp: a.currentHp, dHp: d.currentHp, sub: on(d, st.sideB) ? d.substituteHp ?? null : null, aB: bs(a, st.sideA), dB: bs(d, st.sideB), aIt: !!a.currentItemId && !a.itemConsumed, dIt: !!d.currentItemId && !d.itemConsumed, aSt: a.currentHp ? ST[a.status.condition] ?? "" : "", dSt: ST[d.status.condition] ?? "", aOn: on(a, st.sideA), dOn: on(d, st.sideB), unb: on(a, st.sideA) && !!a.unburdenActive, mummy: on(a, st.sideA) && a.effectiveAbilityId === "미라", wea: WE[st.weather] ?? "", fail: fails.join() };
}
let bad = 0, n = 0; const only = process.env.ONLY;
for (const sc of S) {
  if (only && !sc[0].startsWith(only)) continue; n++;
  let s, e; try { s = sd(sc); e = en(sc); } catch (x) { console.log("! " + sc[0] + " " + x.message); bad++; continue; }
  const diff = Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(e[k])); if (diff.length) bad++;
  console.log(`${diff.length ? "×" : "○"} ${sc[0]} | SD ${JSON.stringify([s.aHp, s.dHp, s.sub, s.aIt, s.dIt, s.dSt, s.dB, s.fail])}` + (diff.length ? " | " + diff.map((k) => `${k}: SD ${s[k]} 엔진 ${e[k]}`).join(", ") : ""));
}
console.log("불일치", bad, "/", n); await server.close(); process.exit(0);
