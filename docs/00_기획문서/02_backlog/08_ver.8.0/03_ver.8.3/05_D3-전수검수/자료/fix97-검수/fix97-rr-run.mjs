// fix-97 재검수 — 한 타 피해 대조: Showdown(965a535) vs 엔진 runTurn. 장면마다 포인트 p=0..32(양측 모든 능력 p), SD 실능은 엔진 실능으로 덮어씀.
// node fix97-rr-run.mjs <SD 빌드> <저장소> [필터] [V]
// SD: 최대 난수·급소 없음·그 밖 randomChance 참. 엔진: 난수 0.999, 양측 명중 +6.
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
const SP = { 괴력몬: P("괴력몬", "Machamp"), 잠만보: P("잠만보", "Snorlax"), 애프룡: P("애프룡", "Flapple"), 윈디: P("윈디", "Arcanine"), 마릴리: P("마릴리", "Azumarill"), 마피티프: P("마피티프", "Mabosstiff"), 화염레오: P("화염레오", "Pyroar"), 헬가: P("헬가", "Houndoom"), 나무킹: P("나무킹", "Sceptile"), 요가램: P("요가램", "Medicham") };
const AB = { 근성: P("근성", "Guts"), 의욕: P("의욕", "Hustle"), 타오르는불꽃: P("타오르는불꽃", "Flash Fire"), 천하장사: P("천하장사", "Huge Power"), 잠복: P("잠복", "Stakeout"), 두꺼운지방: P("두꺼운지방", "Thick Fat"), 먹보: P("먹보", "Gluttony"), 투쟁심: P("투쟁심", "Rivalry"), 순수한힘: P("순수한힘", "Pure Power") };
const IT = { 물방울: P("신비의물방울", "Mystic Water"), 헬가나이트: P("헬가나이트", "Houndoominite"), 화염레오나이트: P("화염레오나이트", "Pyroarite") };
const MV = { 지진: P("지진", "Earthquake"), 불꽃펀치: P("불꽃펀치", "Fire Punch"), 바디프레스: P("바디프레스", "Body Press"), 속임수: P("속임수", "Foul Play"), 냉동펀치: P("냉동펀치", "Ice Punch"), 화염방사: P("화염방사", "Flamethrower"), 플레어드라이브: P("플레어드라이브", "Flare Blitz"), 폭포오르기: P("폭포오르기", "Waterfall"), 깨물어부수기: P("깨물어부수기", "Crunch"), 불꽃엄니: P("불꽃엄니", "Fire Fang"), 칼춤: P("칼춤", "Swords Dance"), 위액: P("위액", "Gastro Acid"), 방어: P("방어", "Protect"), 헤비봄버: P("헤비봄버", "Heavy Slam"), 기사회생: P("기사회생", "Reversal"), 객기: P("객기", "Facade") };
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a, d, plan, ...extra });
const NEU = (moves = [MV.칼춤]) => mon(SP.잠만보, AB.먹보, moves);
const FAT = (moves = [MV.칼춤]) => mon(SP.잠만보, AB.두꺼운지방, moves);
const bench = () => mon(SP.나무킹, AB.먹보, [MV.칼춤]);
// plan: [aChoice, dChoice] — 숫자 = 기술 번호, "s" = 2번으로 교체, "m0" = 메가진화 + 기술 0. measure = 피해를 재는 턴 번호(기본 마지막)
const G = (moves) => mon(SP.괴력몬, AB.근성, moves);
add("근성 화상 지진", [G([MV.지진]), bench()], [NEU(), bench()], [[0, 0]], { prep: { a: "brn" } });
add("근성 독 불꽃펀치 vs 두꺼운지방", [G([MV.불꽃펀치]), bench()], [FAT(), bench()], [[0, 0]], { prep: { a: "psn" } });
add("근성 화상 바디프레스", [G([MV.바디프레스]), bench()], [NEU(), bench()], [[0, 0]], { prep: { a: "brn" } });
add("근성 화상 속임수", [G([MV.속임수]), bench()], [NEU(), bench()], [[0, 0]], { prep: { a: "brn" } });
add("근성 마비 냉동펀치 vs 두꺼운지방", [G([MV.냉동펀치]), bench()], [FAT(), bench()], [[0, 0]], { prep: { a: "par" } });
add("대조: 근성 상태이상 없음 지진", [G([MV.지진]), bench()], [NEU(), bench()], [[0, 0]]);
const H = (moves) => mon(SP.애프룡, AB.의욕, moves);
add("의욕 지진", [H([MV.지진]), bench()], [NEU(), bench()], [[0, 0]]);
add("의욕 냉동펀치 vs 두꺼운지방", [H([MV.냉동펀치]), bench()], [FAT(), bench()], [[0, 0]]);
add("의욕 바디프레스", [H([MV.바디프레스]), bench()], [NEU(), bench()], [[0, 0]]);
const W = (moves) => mon(SP.윈디, AB.타오르는불꽃, moves);
add("타오르는불꽃 발동→화염방사", [W([MV.화염방사, MV.칼춤]), bench()], [NEU([MV.화염방사, MV.칼춤]), bench()], [[1, 0], [0, 1]]);
add("타오르는불꽃 발동→플레어드라이브 vs 두꺼운지방", [W([MV.플레어드라이브, MV.칼춤]), bench()], [FAT([MV.화염방사, MV.칼춤]), bench()], [[1, 0], [0, 1]]);
add("타오르는불꽃 발동→지진(불꽃 아님)", [W([MV.지진, MV.칼춤]), bench()], [NEU([MV.화염방사, MV.칼춤]), bench()], [[1, 0], [0, 1]]);
add("D1 타오르는불꽃 발동→교체→복귀→화염방사", [W([MV.화염방사, MV.칼춤]), bench()], [NEU([MV.화염방사, MV.칼춤]), bench()], [[1, 0], ["s", 1], ["s", 1], [0, 1]]);
add("D1b 헬가 타오르는불꽃 발동→메가(선파워)→화염방사", [mon(SP.헬가, AB.타오르는불꽃, [MV.화염방사, MV.칼춤], IT.헬가나이트), bench()], [NEU([MV.화염방사, MV.칼춤]), bench()], [[1, 0], ["m0", 1]], { noOverride: true });
add("D1c 타오르는불꽃 발동→위액 맞음→화염방사", [W([MV.화염방사, MV.칼춤]), bench()], [NEU([MV.화염방사, MV.위액, MV.칼춤]), bench()], [[1, 0], [1, 1], [0, 2]]);
const M = (moves, item = null) => mon(SP.마릴리, AB.천하장사, moves, item);
add("천하장사 폭포오르기", [M([MV.폭포오르기]), bench()], [NEU(), bench()], [[0, 0]]);
add("천하장사 폭포오르기 + 신비의물방울", [M([MV.폭포오르기], IT.물방울), bench()], [NEU(), bench()], [[0, 0]]);
add("천하장사 냉동펀치 vs 두꺼운지방", [M([MV.냉동펀치]), bench()], [FAT(), bench()], [[0, 0]]);
add("순수한힘 냉동펀치 vs 두꺼운지방", [mon(SP.요가램, AB.순수한힘, [MV.냉동펀치]), bench()], [FAT(), bench()], [[0, 0]]);
const K = (moves) => mon(SP.마피티프, AB.잠복, moves);
add("잠복 깨물어부수기 → 교체 대상", [K([MV.깨물어부수기]), bench()], [bench(), NEU()], [[0, "s"]]);
add("잠복 불꽃엄니 → 교체 대상(두꺼운지방)", [K([MV.불꽃엄니]), bench()], [bench(), FAT()], [[0, "s"]]);
add("잠복 헤비봄버 → 교체 대상", [K([MV.헤비봄버]), bench()], [bench(), NEU()], [[0, "s"]]);
add("잠복 기사회생(풀피) → 교체 대상", [K([MV.기사회생]), bench()], [bench(), NEU()], [[0, "s"]]);
add("근성 화상 객기", [G([MV.객기]), bench()], [NEU(), bench()], [[0, 0]], { prep: { a: "brn" } });
add("잠복 불꽃엄니 → 교체 안 함(두꺼운지방)", [K([MV.불꽃엄니]), bench()], [FAT(), bench()], [[0, 0]]);
add("불꽃의갈기 메가 화염방사 vs 두꺼운지방", [mon(SP.화염레오, AB.투쟁심, [MV.화염방사], IT.화염레오나이트), bench()], [FAT(), bench()], [[0, 0], ["m0", 0]], { noOverride: true });

const setStr = (m, p) => `${m.sp.en}${m.item ? " @ " + m.item.en : ""}\nAbility: ${m.ab.en}\nLevel: 50\nEVs: ${p * 8 > 252 ? 252 : p * 8} HP\n${m.moves.map((x) => "- " + x.en).join("\n")}`;
const SDST = { brn: "brn", psn: "psn", par: "par" };
const ENST = { brn: "burn", psn: "poison", par: "paralysis" };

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
  if (sc.prep?.a) st.a.status = { condition: ENST[sc.prep.a], turnsElapsed: 1 };
  const turns = [];
  for (const [ac, dc] of sc.plan) {
    const d0 = st.b.currentHp, bIdx = st.sideB.activeIndex;
    const act = (c, side, list) => c === "s" ? { kind: "switch", toIndex: side.activeIndex === 0 ? 1 : 0 } : typeof c === "string" ? { kind: "move", move: list[side.activeIndex].moves[+c.slice(1)], mega: true } : { kind: "move", move: list[side.activeIndex].moves[c] };
    const o = rt.runTurn(st, act(ac, st.sideA, A), act(dc, st.sideB, D), rnd);
    st = o.nextState; acc(st);
    turns.push({ dLost: st.sideB.activeIndex === bIdx ? d0 - st.b.currentHp : st.b.maxHp - st.b.currentHp, acts: (o.result?.actions ?? []).map((x) => `${x.actor}:${x.move?.name ?? "-"}${x.damage !== undefined ? "=" + x.damage : ""}${x.blockedReason ? "!" + x.blockedReason : ""}`).join(" ") });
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
  ov(true);
  if (sc.prep?.a) b.p1.active[0].setStatus(SDST[sc.prep.a]);
  const turns = [];
  for (const [ac, dc] of sc.plan) {
    const D0 = b.p2.active[0], d0 = D0.hp, n0 = b.log.length;
    const ch = (c) => c === "s" ? "switch 2" : typeof c === "string" ? `move ${+c.slice(1) + 1} mega` : `move ${c + 1}`;
    b.makeChoices(ch(ac), ch(dc));
    ov(false);
    const D1 = b.p2.active[0];
    turns.push({ dLost: D1 === D0 ? d0 - D1.hp : D1.maxhp - D1.hp, log: b.log.slice(n0).filter((l) => /^\|(move|-damage|-start|-end|-ability|-mega|switch|-immune|-fail)\|/.test(l)).join(" ") });
  }
  return turns;
}

const out = [];
for (const sc of S) {
  if (FILTER && !sc.id.includes(FILTER)) continue;
  const mis = [];
  let max = 0;
  const ps = sc.noOverride ? [0] : [...Array(33).keys()];
  let ex;
  for (const p of ps) {
    let en, sd;
    try { en = runEN(sc, p); sd = runSD(sc, p, en.stats); } catch (e) { out.push({ id: sc.id, err: String(e.stack).slice(0, 300) }); break; }
    const i = sc.plan.length - 1;
    const e = en.turns[i].dLost, s = sd[i].dLost;
    if (!ex) ex = { p, sd: s, en: e, sdLog: VERB ? sd.map((t) => t.log) : undefined, enLog: VERB ? en.turns.map((t) => t.acts) : undefined };
    if (e !== s) { mis.push(`p${p}:${s}/${e}`); max = Math.max(max, Math.abs(e - s)); }
  }
  out.push({ id: sc.id, n: ps.length, mismatch: mis.length, max, sample: mis.slice(0, 4).join(" "), ex });
}
for (const o of out) console.log(o.err ? `${o.id}\tERR ${o.err}` : `${o.id}\t${o.mismatch}/${o.n}\tmax ${o.max}\t${o.sample}\t[p${o.ex.p} SD ${o.ex.sd} / EN ${o.ex.en}]` + (VERB ? "\n  SD: " + o.ex.sdLog.join(" ⏎ ") + "\n  EN: " + o.ex.enLog.join(" ⏎ ") : ""));
await server.close();
