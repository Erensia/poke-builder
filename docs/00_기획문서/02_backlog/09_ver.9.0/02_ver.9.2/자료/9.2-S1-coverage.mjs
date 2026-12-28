// 9.2 S1: 모든 공격 기술을 방어·공격 역산에 넣어 정답 배분이 남는지 본다. 저장소 루트에서 실행: node <이 파일> [out.json] (약 6분). MEGA_ONLY=1이면 메가진화만
// 관측은 실전투 runTurn으로 만들고, 역산에는 사용자가 화면에서 넣을 수 있는 값(특성·도구·랭크·상태·날씨·필드·벽·급소·타수)만 넘긴다.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";

const root = process.cwd();
const { createServer } = await import(pathToFileURL(createRequire(root + "/package.json").resolve("vite")).href);
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const L = (p) => server.ssrLoadModule(p);
const data = await L("/src/lib/data.ts");
const st = await L("/src/lib/battle/state.ts");
const rt = await L("/src/lib/battle/runTurn.ts");
const D = await L("/src/lib/defenseInference.ts");
const A = await L("/src/lib/attackInference.ts");

const move = (id) => data.getMove(id) ?? (() => { throw new Error("없는 기술 " + id); })();
const IDLE = "잠꼬대";
const act = (x, mega) => ({ kind: "move", move: move(x), ...(mega ? { mega: true } : {}) });
const inc = (i, d) => data.NATURES.find((n) => n.increased === i && n.decreased === d).id;
const NATS = [inc("def", "atk"), inc("atk", "spa"), inc("spa", "atk"), inc("spd", "def")];
const NEUTRAL = data.NATURES.find((n) => !n.increased || n.increased === n.decreased).id;
const TRUTH = { hp: 7, atk: 20, def: 15, spa: 12, spd: 9, spe: 3 };
const MINE = { hp: 20, atk: 6, def: 14, spa: 6, spd: 14, spe: 6 };
const ZERO = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
// [나, 상대]. 타입 면역이면 다음 짝으로 넘어간다
const PAIRS = [["잠만보", "하마돈"], ["하마돈", "잠만보"], ["한카리아스", "하마돈"], ["해피너스", "해피너스"], ["팬텀", "팬텀"]].filter((p) => p.every((x) => data.getPokemon(x)));

const slot = (id, moves, points, nature, o = {}) => ({ pokemonId: id, moves: [...moves, null, null, null].slice(0, 4), ability: "먹보", item: null, nature, points, ...o });
const movesOf = (s) => s.moves.filter(Boolean).map(move);

/** 한 대의 실제 관측. dir=def: 내가 때림(정답 배분=맞는 상대) / atk: 상대(정답 배분)가 때림 */
function hit(moveId, dir, nat, sit, v, [meId, opId]) {
  const meAttacks = dir === "def";
  const first = sit.first; // 상대편(맞는 쪽)이 먼저 쓰는 기술
  const userKit = slot(meAttacks ? meId : opId, [moveId], meAttacks ? MINE : TRUTH, meAttacks ? NEUTRAL : nat, meAttacks ? sit.me : sit.op);
  const targetKit = slot(meAttacks ? opId : meId, [first ?? IDLE], meAttacks ? TRUTH : MINE, meAttacks ? nat : NEUTRAL, meAttacks ? sit.op : sit.me);
  const u = meAttacks ? "a" : "b";
  const t = meAttacks ? "b" : "a";
  const party = (kit) => [kit, slot("잠만보", [IDLE], ZERO, NEUTRAL), slot("하마돈", [IDLE], ZERO, NEUTRAL)];
  const mine = meAttacks ? userKit : targetKit;
  const theirs = meAttacks ? targetKit : userKit;
  const s = st.createBattleState({ a: { slots: party(mine), movesList: party(mine).map(movesOf) }, b: { slots: party(theirs), movesList: party(theirs).map(movesOf) } }, () => v);
  s[u].accuracyStages = { ...s[u].accuracyStages, accuracy: 6 };
  if (sit.userHp) s[u].currentHp = Math.max(1, Math.floor(s[u].maxHp * sit.userHp));
  if (sit.targetHp) s[t].currentHp = Math.max(1, Math.floor(s[t].maxHp * sit.targetHp));
  sit.set?.(s, u, t);
  const before = {
    userStages: { ...s[u].stages },
    targetStages: { ...s[t].stages },
    myStatus: s.a.status?.condition ?? null,
    theirStatus: s.b.status?.condition ?? null,
    weather: s.weather,
    field: s.field,
    screens: { ...(s[t === "a" ? "sideA" : "sideB"].screens ?? {}) },
    hp: s[t].currentHp,
  };
  // 난수: 다단히트는 타마다 다른 값(모두 최대 난수면 가능도 절단값 아래가 된다)
  let i = 0;
  const seq = data.getMove(moveId).maxHits || data.getMove(moveId).multiHitPowers ? [v, 0.6, 0.3, 0.8, 0.45] : [v];
  const mega = sit.mega && meAttacks === (sit.megaSide === "me");
  const megaTarget = sit.mega && !mega;
  const r = rt.runTurn(s, meAttacks ? act(moveId, mega) : act(first ?? IDLE, megaTarget), meAttacks ? act(first ?? IDLE, megaTarget) : act(moveId, mega), () => seq[i++ % seq.length]);
  const a = (r.result ?? r.partialResult).actions.find((x) => x.actor === u);
  if (!a || !(a.damage > 0)) return null;
  if (sit.mega) {
    // 메가진화 순간의 날씨·필드·위협은 사용자가 화면에서 넣는 값이라 메가 뒤 값을 넘긴다
    before.weather = r.nextState?.weather;
    before.field = r.nextState?.field;
    const lowered = mega ? before.targetStages : before.userStages;
    if (sit.intimidate) lowered.atk -= 1;
    if (sit.entryBoost) (mega ? before.userStages : before.targetStages)[sit.entryBoost.stat] += sit.entryBoost.delta;
  }
  const hp1 = a.defenderRemainingHp;
  const hp0 = first && hp1 > 0 ? hp1 + a.damage : before.hp;
  return { hp0, hp1, max: s[t].maxHp, userKit, targetKit, hits: a.hitCount, crit: !!a.critical, before, damage: a.damage };
}

const screenOf = (sc) => (sc.auroraVeil ? "auroraVeil" : sc.reflect ? "reflect" : sc.lightScreen ? "lightScreen" : undefined);

/** 관측 하나를 역산에 넣고 정답 칸이 남는지 본다 */
function judge(moveId, dir, nat, sit, h) {
  const m = move(moveId);
  const critical = sit.noCrit ? false : h.crit;
  const hits = D.multiHitRange(m) ? h.hits ?? 1 : undefined;
  const opp = dir === "def" ? h.targetKit : h.userKit;
  const me = { ...(dir === "def" ? h.userKit : h.targetKit), ...sit.meAfter };
  const o = { ...opp, nature: null, points: ZERO };
  const megaForm = sit.megaForm;
  const common = {
    natureIds: [nat],
    attackerStages: h.before.userStages,
    defenderStages: h.before.targetStages,
    attackerStatus: dir === "def" ? h.before.myStatus : h.before.theirStatus,
    weather: h.before.weather,
    field: h.before.field,
    screen: screenOf(h.before.screens),
  };
  if (dir === "def") {
    const r = D.inferDefense({ ...common, attacker: me, defender: o, observations: [{ move: m, critical, hits, megaForm, before: D.displayPercent(h.hp0, h.max), after: D.displayPercent(h.hp1, h.max) }] }, false);
    const ok = r?.status === "ok" && (!r.hpDefGrid || r.hpDefGrid[TRUTH.def * 33 + TRUTH.hp]) && (!r.hpSpdGrid || r.hpSpdGrid[TRUTH.spd * 33 + TRUTH.hp]);
    return ok ? "통과" : r?.status === "invalid" ? "미지원: " + r.observationErrors.find(Boolean) : "오답";
  }
  const both = !!m.dynamicCategoryByHigherDamage;
  const sum = both ? TRUTH.atk + TRUTH.spa : m.category === "special" ? TRUTH.spa : TRUTH.atk;
  const r = A.inferAttack({ ...common, attacker: o, defender: me, maxPointsSum: sum, minPointsSum: both ? sum : sum + 32, observations: [{ move: m, critical, hits, megaForm, hpBefore: h.hp0, hpAfter: h.hp1 }] }, false);
  return r?.status === "ok" ? "통과" : r?.status === "invalid" ? "미지원: " + r.observationErrors.find(Boolean) : "오답";
}

/** 기술 하나 × 방향 × 장면. 성격·난수를 돌려 가장 나쁜 결과를 낸다 */
function check(moveId, dir, sit, nats = NATS, rolls = [0.999, 0.5]) {
  const out = [];
  const m = move(moveId);
  const vs = m.randomDoublePower ? [...rolls, 0.1] : rolls;
  for (const nat of nats) {
    for (const v of vs) {
      for (const pair of sit.pairs ?? PAIRS) {
        let h, verdict;
        try {
          h = hit(moveId, dir, nat, sit, v, pair);
          if (!h) continue;
          verdict = judge(moveId, dir, nat, sit, h);
        } catch (e) {
          verdict = "예외: " + e.message.slice(0, 80);
        }
        out.push({ verdict, damage: h?.damage, pair });
        break;
      }
    }
  }
  if (!out.length) return { verdict: "관측 생성 불가" };
  const bad = out.find((x) => x.verdict === "오답") ?? out.find((x) => x.verdict.startsWith("예외")) ?? out.find((x) => x.verdict !== "통과");
  return { verdict: bad?.verdict ?? "통과", fail: out.filter((x) => x.verdict === "오답").length, n: out.length, damages: out.map((x) => x.damage) };
}

const set = (fn) => ({ set: fn });
const status = (who, condition) => set((s, u, t) => { const k = who === "user" ? u : t; s[k].status = { ...s[k].status, condition }; });
const stage = (who, patch) => set((s, u, t) => { const k = who === "user" ? u : t; s[k].stages = { ...s[k].stages, ...patch }; });

// A. 상황 축 — 모든 기술에 적용
const SITUATIONS = {
  "풀피": {},
  "쓰는 쪽 HP 40%": { userHp: 0.4 },
  "맞는 쪽 HP 60%": { targetHp: 0.6 },
  "맞는 쪽 독": status("target", "poison"),
  "맞는 쪽 마비": status("target", "paralysis"),
  "쓰는 쪽 화상": status("user", "burn"),
  "쓰는 쪽 선공": stage("user", { spe: 6 }),
  "쓰는 쪽 후공": stage("user", { spe: -6 }),
  "중력": set((s) => { s.gravityTurnsRemaining = 5; }),
  "급소 체크 안 함": { noCrit: true },
};
// B. 기술별 특수 조건 — 해당 플래그가 있는 기술에만
const SPECIAL = [
  [(m) => m.conditionalDoublePower === "took-damage-this-turn", "이번 턴 먼저 맞음", { first: "이판사판태클", ...stage("user", { spe: -6 }) }],
  [(m) => m.conditionalDoublePower === "target-damaged-this-turn", "상대가 이번 턴 이미 다침", { first: "이판사판태클", ...stage("user", { spe: -6 }) }],
  [(m) => m.conditionalDoublePower === "user-stat-lowered-this-turn", "이번 턴 랭크 하락", { first: "거짓울음", ...set((s, u, t) => { s[u].stages = { ...s[u].stages, spe: -6 }; }) }],
  [(m) => m.conditionalDoublePower === "user-move-failed-last-turn", "직전 턴 실패", set((s, u) => { s[u].lastTurnMoveFailed = true; })],
  [(m) => m.conditionalDoublePower === "user-has-no-item", "쓰는 쪽이 도구 지님", { me: { item: "먹다남은음식" }, op: { item: "먹다남은음식" } }],
  [(m) => m.conditionalDoublePower === "user-status-burn-poison-paralysis", "쓰는 쪽 독", status("user", "poison")],
  [(m) => m.doublesPowerAfterEchoThisTurn, "같은 턴 돌림노래 뒤", { first: "돌림노래", ...stage("user", { spe: -6 }) }],
  [(m) => m.powerPerFaintedAlly, "아군 2마리 기절", set((s, u) => { const side = u === "a" ? s.sideA : s.sideB; side.party[1].currentHp = 0; side.party[2].currentHp = 0; })],
  [(m) => m.rageFistPower, "3번 맞은 뒤", set((s, u) => { s[u].timesHitByMoves = 3; })],
  [(m) => m.powerFromPositiveStages, "랭크 +2 누적", stage("user", { atk: 2, spa: 2 })],
  [(m) => m.spitUpPower, "비축 2", set((s, u) => { s[u].stockpileCount = 2; })],
];

const attacks = data.MOVES.filter((m) => m.category && m.category !== "status");
const moveResults = [];
const MEGA_ONLY = !!process.env.MEGA_ONLY;
for (const dir of MEGA_ONLY ? [] : ["def", "atk"]) {
  for (const m of attacks) {
    const sits = { ...SITUATIONS };
    for (const [pred, name, sit] of SPECIAL) if (pred(m)) sits[name] = sit;
    const row = { dir, id: m.id, sits: {} };
    for (const [name, sit] of Object.entries(sits)) row.sits[name] = check(m.id, dir, sit);
    moveResults.push(row);
  }
  console.error("A/B 끝:", dir);
}

// 특수 조건이 실제로 데미지를 바꿨는지(안 바뀌었으면 장면이 성립하지 않은 것)
const notApplied = [];
for (const row of moveResults) {
  const base = JSON.stringify(row.sits["풀피"].damages);
  for (const [pred, name] of SPECIAL) {
    if (pred(move(row.id)) && row.sits[name].damages && JSON.stringify(row.sits[name].damages) === base) notApplied.push(`${row.dir} ${row.id} ${name}`);
  }
}

// C. 가정 입력(특성·도구·날씨·필드·벽·랭크·메가) — 대표 기술 묶음에 적용. 가정은 정답 그대로 넘긴다
const plain = attacks.filter((m) => m.power > 0 && !m.maxHits && !m.multiHitPowers && !m.recoilFraction && !m.chargeTurn && !m.conditionalDoublePower && !m.alwaysCrit && !m.priority && !m.usageCondition && !m.selfFaints);
const reps = new Set();
const types = [...new Set(attacks.map((m) => m.type))];
for (const type of types) for (const category of ["physical", "special"]) {
  const m = plain.find((x) => x.type === type && x.category === category);
  if (m) reps.add(m.id);
}
for (const tag of new Set(attacks.flatMap((m) => [...(m.tags ?? []), ...(Array.isArray(m.classification) ? m.classification : m.classification ? [m.classification] : [])]))) {
  const m = attacks.find((x) => x.power > 0 && ((x.tags ?? []).includes(tag) || [x.classification].flat().includes(tag)));
  if (m) reps.add(m.id);
}
for (const pred of [(m) => m.recoilFraction, (m) => m.priority > 0 && m.power > 0, (m) => m.maxHits, (m) => m.makesContact && m.power > 0, (m) => m.effect && m.sheerForce, (m) => m.power > 0 && m.power <= 60]) {
  const m = attacks.find(pred);
  if (m) reps.add(m.id);
}

const assumptions = [];
const HPS = { "풀피": {}, "HP 30%": { userHp: 0.3 } };
const STATES = { ...HPS, "쓰는 쪽 독": status("user", "poison"), "쓰는 쪽 화상": status("user", "burn"), "맞는 쪽 독": status("target", "poison"), "후공": stage("user", { spe: -6 }), "선공": stage("user", { spe: 6 }) };
for (const dir of MEGA_ONLY ? [] : ["def", "atk"]) {
  const oppAbilities = dir === "def" ? D.DEFENSE_ABILITY_CANDIDATES : A.ATTACK_ABILITY_CANDIDATES;
  const oppItems = dir === "def" ? D.DEFENSE_ITEM_CANDIDATES : A.ATTACK_ITEM_CANDIDATES;
  // 내 쪽은 특성·도구가 모두 알려진 값이라 데미지에 닿을 수 있는 것 전부를 넣는다(dir=def는 공격 쪽, atk는 방어 쪽)
  const myAbilities = dir === "def" ? A.ATTACK_ABILITY_CANDIDATES : D.DEFENSE_ABILITY_CANDIDATES;
  const myItems = dir === "def" ? A.ATTACK_ITEM_CANDIDATES : D.DEFENSE_ITEM_CANDIDATES;
  const cases = [
    ...oppAbilities.map((a) => ["상대 특성", a.id, { op: { ability: a.id } }]),
    ...oppItems.map((i) => ["상대 도구", i.id, { op: { item: i.id } }]),
    ...myAbilities.map((a) => ["내 특성", a.id, { me: { ability: a.id } }]),
    ...myItems.map((i) => ["내 도구", i.id, { me: { item: i.id } }]),
    ...["sun", "rain", "sand", "snow"].map((w) => ["날씨", w, set((s) => { s.weather = w; s.weatherTurnsRemaining = 5; })]),
    ...["electric", "grassy", "psychic", "misty"].map((f) => ["필드", f, set((s) => { s.field = f; s.fieldTurnsRemaining = 5; })]),
    ...["reflect", "lightScreen", "auroraVeil"].map((sc) => ["벽", sc, set((s, u, t) => { (t === "a" ? s.sideA : s.sideB).screens = { [sc]: 5 }; })]),
    ["랭크", "공격 +2", stage("user", { atk: 2, spa: 2 })],
    ["랭크", "방어 +2", stage("target", { def: 2, spd: 2 })],
  ];
  for (const [kind, id, base] of cases) {
    const fails = {};
    let tested = 0;
    for (const [stName, extra] of Object.entries(STATES)) {
      const sit = { ...base, ...extra, set: (s, u, t) => { base.set?.(s, u, t); extra.set?.(s, u, t); } };
      for (const m of reps) {
        const r = check(m, dir, sit, [NATS[0], NATS[2]], [0.999]);
        if (r.verdict !== "관측 생성 불가") tested++;
        if (r.verdict === "오답" || r.verdict.startsWith("예외")) (fails[stName] ??= []).push(m);
      }
    }
    assumptions.push({ dir, kind, id, tested, fails });
  }
  console.error("C 끝:", dir);
}

// D. 메가진화 — 메가하는 쪽이 상대(정답 배분) / 나, 대표 기술 묶음
const OTHERS = ["잠만보", "하마돈", "팬텀", "한카리아스"].filter((x) => data.getPokemon(x));
const megas = [];
for (const p of data.POKEMON) for (const mg of p.megaEvolutions ?? []) {
  const kit = { item: mg.megaStone, ability: p.abilities[0] };
  for (const megaSide of ["op", "me"]) for (const dir of ["def", "atk"]) {
    const sit = megaSide === "op"
      ? { mega: true, intimidate: mg.ability === "위협", entryBoost: data.getAbility(mg.ability)?.boostsStatOnEntry, megaSide, op: kit, megaForm: mg.form, pairs: OTHERS.map((o) => [o, p.id]) }
      : { mega: true, intimidate: mg.ability === "위협", entryBoost: data.getAbility(mg.ability)?.boostsStatOnEntry, megaSide, me: kit, meAfter: { activeMegaForm: mg.form, ability: mg.ability }, pairs: OTHERS.map((o) => [p.id, o]) };
    const fails = [];
    let tested = 0;
    for (const m of reps) {
      const r = check(m, dir, sit, [NATS[0], NATS[2]], [0.999]);
      if (r.verdict !== "관측 생성 불가") tested++;
      if (r.verdict === "오답" || r.verdict.startsWith("예외")) fails.push(m);
    }
    megas.push({ form: mg.form, ability: mg.ability, megaSide, dir, tested, fails });
  }
}
if (MEGA_ONLY) {
  const g = {};
  for (const x of megas) if (x.fails.length || !x.tested) (g[`${x.dir} 메가=${x.megaSide} ${x.ability} 실패 ${x.fails.length}/${x.tested}`] ??= []).push(x.form);
  console.log("메가 검사", megas.length, "통과", megas.filter((x) => x.tested && !x.fails.length).length);
  for (const [k, v] of Object.entries(g)) console.log(k, ":", v.join(", "));
  writeFileSync(process.argv[2] ?? "s1-mega.json", JSON.stringify(megas));
  await server.close();
  process.exit(0);
}

writeFileSync(process.argv[2] ?? "s1.json", JSON.stringify({ reps: [...reps], moveResults, notApplied, assumptions, megas }));

for (const dir of ["def", "atk"]) {
  console.log(`\n# ${dir === "def" ? "방어 역산" : "공격 역산"}`);
  const rows = moveResults.filter((r) => r.dir === dir);
  const cls = {};
  for (const r of rows) {
    const vs = Object.entries(r.sits);
    const bad = vs.filter(([, x]) => x.verdict === "오답").map(([n]) => n);
    const exc = vs.find(([, x]) => x.verdict.startsWith("예외"));
    const unsupported = vs.find(([, x]) => x.verdict.startsWith("미지원"));
    const key = bad.length ? (bad.includes("풀피") ? "오답(풀피부터)" : "오답(상황)") : exc ? exc[1].verdict : r.sits["풀피"].verdict === "통과" ? "통과" : unsupported ? unsupported[1].verdict : r.sits["풀피"].verdict;
    (cls[key] ??= []).push(bad.length ? `${r.id}[${bad.join("/")}]` : r.id);
  }
  for (const [k, v] of Object.entries(cls)) console.log(`\n${k} ${v.length}${k === "통과" ? "" : ": " + v.join(", ")}`);
}
console.log("\n# 장면이 데미지를 바꾸지 않음:", notApplied.join(", ") || "없음");
console.log("\n# 메가", megas.length, "통과", megas.filter((x) => x.tested && !x.fails.length).length);
console.log("\n# 가정 입력(대표 기술 " + reps.size + "개)");
for (const a of assumptions) {
  const f = Object.entries(a.fails);
  if (f.length || !a.tested) console.log(`${a.dir} ${a.kind} ${a.id}: ${a.tested ? f.map(([n, v]) => `${n} ${v.length}(${v.slice(0, 4).join(",")})`).join(" / ") : "관측 없음"}`);
}
await server.close();
