// 9.2 검수: 설계서 S1을 실전투 엔진(runTurn)으로 미리 돌려 본다. 사용: cd <저장소> && node <경로>/9.2-review-s1.mjs [기술,기술] [난수,난수]
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const root = process.cwd();
const { createServer } = await import(pathToFileURL(createRequire(root + "/package.json").resolve("vite")).href);
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const L = (p) => server.ssrLoadModule(p);
const data = await L("/src/lib/data.ts"), st = await L("/src/lib/battle/state.ts"), rt = await L("/src/lib/battle/runTurn.ts");
const D = await L("/src/lib/defenseInference.ts"), A = await L("/src/lib/attackInference.ts");
const N0 = "잠꼬대", mv = (x) => ({ kind: "move", move: data.getMove(x) });
const inc = (i, d) => data.NATURES.find((n) => n.increased === i && n.decreased === d);
const ONLY = process.argv[2]?.split(','), VS = process.argv[3] ? process.argv[3].split(',').map(Number) : [0.999, 0.5];
const NATS = [inc("def", "atk"), inc("atk", "spa"), inc("spa", "atk"), inc("spd", "def")];
const TRUTH = { hp: 7, atk: 20, def: 15, spa: 12, spd: 9, spe: 3 }, MINE = { hp: 20, atk: 6, def: 14, spa: 6, spd: 14, spe: 6 };
const mon = (id, moves, points, nature) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null].slice(0, 4), ability: "먹보", item: null, nature, points }, moves: moves.map((m) => data.getMove(m)) });
const PAIRS = [["잠만보", "하마돈"], ["하마돈", "잠만보"], ["한카리아스", "하마돈"],["해피너스","해피너스"]].filter((p) => p.every((x) => data.getPokemon(x)));
const neutral = data.NATURES.find((n) => !n.increased || n.increased === n.decreased).id;
// 한 대의 실제 피해. dir=def: 내가 때림(상대=TRUTH) / atk: 상대(TRUTH)가 때림
function hit(move, dir, nat, frac, v, [me, op]) {
  const m = mon(me, dir === "def" ? [move] : [N0], MINE, neutral), o = mon(op, dir === "def" ? [N0] : [move], TRUTH, nat.id);
  const s = st.createBattleState({ a: { slots: [m.slot], movesList: [m.moves] }, b: { slots: [o.slot], movesList: [o.moves] } });
  const [u, t] = dir === "def" ? ["a", "b"] : ["b", "a"];
  s[u].accuracyStages = { ...s[u].accuracyStages, accuracy: 6 };
  s[u].currentHp = Math.max(1, Math.floor(s[u].maxHp * frac.user)); s[t].currentHp = Math.max(1, Math.floor(s[t].maxHp * frac.target));
  frac.set?.(s, u, t);
  const hp0 = s[t].currentHp, max = s[t].maxHp;
  const r = rt.runTurn(s, mv(dir === "def" ? move : N0), mv(dir === "def" ? N0 : move), () => v);
  const act = r.result.actions.find((x) => x.actor === u);
  return { hp0, hp1: act?.damage > 0 ? act.defenderRemainingHp : hp0, max, m, o, hits: act?.hitCount, crit: !!act?.critical, stages: { attackerStages: { ...s[u].stages }, defenderStages: { ...s[t].stages } }, stU: s[u].status?.condition ?? null };
}
function check(move, dir, nat, frac, v) {
  for (const p of PAIRS) {
    let h; try { h = hit(move, dir, nat, frac, v, p); } catch (e) { return "예외 " + e.message.slice(0, 40); }
    if (h.hp1 >= h.hp0) continue;
    const mvd = data.getMove(move), ns = [D.multiHitRange(mvd) ? h.hits ?? 1 : undefined], critical = frac.noCrit ? false : h.crit;
    let last = "";
    for (const hits of ns) {
      const o = { ...h.o.slot, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } };
      let r, inn;
      if (dir === "def") {
        r = D.inferDefense({ attacker: h.m.slot, defender: o, natureIds: [nat.id], attackerStatus: h.stU, ...h.stages, observations: [{ move: mvd, critical, hits, before: D.displayPercent(h.hp0, h.max), after: D.displayPercent(h.hp1, h.max) }] }, false);
        inn = r?.status === "ok" && (!r.hpDefGrid || r.hpDefGrid[TRUTH.def * 33 + TRUTH.hp]) && (!r.hpSpdGrid || r.hpSpdGrid[TRUTH.spd * 33 + TRUTH.hp]);
      } else {
        const special = mvd.category === "special", p1 = special ? TRUTH.spa : TRUTH.atk;
        const both = !!mvd.dynamicCategoryByHigherDamage, sum = both ? TRUTH.atk + TRUTH.spa : p1;
        r = A.inferAttack({ attacker: o, defender: h.m.slot, natureIds: [nat.id], attackerStatus: h.stU, ...h.stages, maxPointsSum: sum, minPointsSum: both ? sum : sum + 32, observations: [{ move: mvd, critical, hits, hpBefore: h.hp0, hpAfter: h.hp1 }] }, false);
        inn = r?.status === "ok";
      }
      if (inn) return "통과";
      last = r?.status === "invalid" ? "미지원: " + r.observationErrors.find(Boolean) : "정답 빠짐";
    }
    return last;
  }
  return "피해 없음";
}
const F = (o) => ({ user: 1, target: 1, ...o });
const FR = { 풀피: F(), "쓰는 쪽 HP 40%": F({ user: 0.4 }), "맞는 쪽 HP 60%": F({ target: 0.6 }), "맞는 쪽 독": F({ set: (s, u, t) => { s[t].status = { ...s[t].status, condition: "poison" }; } }), "쓰는 쪽 화상": F({ set: (s, u) => { s[u].status = { ...s[u].status, condition: "burn" }; } }), "쓰는 쪽이 후공": F({ set: (s, u) => { s[u].stages = { ...s[u].stages, spe: -6 }; } }), "쓰는 쪽 3번 맞은 뒤": F({ set: (s, u) => { s[u].timesHitByMoves = 3; } }), 중력: F({ set: (s) => { s.gravityTurnsRemaining = 5; } }), "확정 급소를 체크 안 함": F({ noCrit: true }) };
const moves = data.MOVES.filter((m) => m.category && m.category !== "status" && (!ONLY || ONLY[0] === "" || ONLY.includes(m.id)));
for (const dir of ["def", "atk"]) for (const [fn, f] of Object.entries(FR)) {
  const t = {};
  for (const m of moves) { const rs = NATS.flatMap((n) => VS.map((v) => check(m.id, dir, n, f, v)));
    const w = rs.includes("정답 빠짐") ? "정답 빠짐" : rs.find((x) => x !== "통과") ?? "통과"; (t[w] ??= []).push(m.id); }
  console.log(`\n## ${dir === "def" ? "방어 역산" : "공격 역산"} / ${fn}`); for (const k in t) console.log(`${k} ${t[k].length}${k === "통과" ? "" : ": " + t[k].join(", ")}`);
}
await server.close();
