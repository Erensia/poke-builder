// 8.3 F12 — 천진·랭크 무시 기술을 평가기·AI에도 반영하고, 속임수의 상대 공격 랭크는 "공격 쪽 랭크" 규칙을 따른다(방어자 천진이면 무시, 공격자 천진은 무관).
// 설계 `8.3-F12-랭크무시평가기설계.md` §3(검수 #10·#11 포함). 규칙은 Showdown 965a535 실측·소스 대조.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const ZERO = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

  const CHOMP = ["한카리아스", "까칠한피부"];
  const BREAKER = ["한카리아스", "틀깨기"];
  const CLEF = ["픽시", "천진"];
  const LAX = ["잠만보", "두꺼운지방"];

  // a = 공격자 [종, 특성], d = 방어자, o = { a: 공격자 랭크, d: 방어자 랭크, crit }
  const slot = ([sp, ab], move) => ({ pokemonId: sp, ability: ab, item: null, nature: null, points: pts(), moves: [move, null, null, null] });
  const evaluate = (a, d, move, o = {}) =>
    ev.evaluateSlotMatchup(slot(a, move), data.getMove(move), slot(d, "잠꼬대"), { attackerStages: { ...ZERO, ...o.a }, defenderStages: { ...ZERO, ...o.d }, critical: !!o.crit });
  const evalMax = (a, d, move, o) => { const r = evaluate(a, d, move, o); return Math.max(...df.damageRollTotals(r.damageParts, r.defenseStat)); };
  const engine = (a, d, move, o = {}) => {
    const A = mon(a[0], [move], a[1], null, pts()), B = mon(d[0], ["잠꼬대"], d[1], null, pts());
    const st = battle([A], [B]);
    Object.assign(st.a.stages, o.a); Object.assign(st.b.stages, o.d);
    if (o.crit) st.a.critStage = 3;
    const out = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
    return out.result.actions.find((x) => x.actor === "a")?.damage ?? 0;
  };
  // 랭크가 지워지는 장면: 평가기·엔진 모두 랭크 0과 같다. 반영되는 장면: 둘 다 랭크 0과 다르고 서로 같다.
  const ignored = (name, a, d, move, o) => {
    const base = engine(a, d, move, { crit: o.crit });
    eq(name, [evalMax(a, d, move, o), engine(a, d, move, o)], [base, base]);
  };
  const applied = (name, a, d, move, o) => {
    const base = engine(a, d, move, { crit: o.crit });
    const got = engine(a, d, move, o);
    eq(name, [evalMax(a, d, move, o), got !== base], [got, true]);
  };

  ignored("F12 1: 방어자 천진 × 공격 +2", CHOMP, CLEF, "지진", { a: { atk: 2 } });
  const power = (o) => { const r = evaluate(CHOMP, CLEF, "지진", o); return [r.offensePower, r.bulkPower]; };
  eq("F12 1b: 결정력·내구력도 랭크 0과 같다", power({ a: { atk: 2 } }), power({}));
  ignored("F12 2: 공격자 천진 × 방어자 방어 +2", CLEF, LAX, "지진", { d: { def: 2 } });
  ignored("F12 3a: 성스러운칼 × 방어 +6", CHOMP, LAX, "성스러운칼", { d: { def: 6 } });
  ignored("F12 3b: DD래리어트 × 방어 +6", CHOMP, LAX, "DD래리어트", { d: { def: 6 } });
  applied("F12 3c: 일반 기술은 방어 랭크 반영(대조)", CHOMP, LAX, "지진", { d: { def: 6 } });
  applied("F12 4: 틀깨기는 방어자 천진을 무시", BREAKER, CLEF, "지진", { a: { atk: 2 } });
  // 5: 어시스트파워는 위력이 랭크로 오르고(원래 랭크), 공격 스탯 랭크만 지워진다
  const assist = evaluate(CHOMP, CLEF, "어시스트파워", { a: { spa: 2 } });
  eq("F12 5: 어시스트파워 × 방어자 천진 — 위력 60, 공격 항은 랭크 0", [assist.damageParts.hitPowers, assist.damageParts.attackTerm], [[60], evaluate(CHOMP, CLEF, "어시스트파워").damageParts.attackTerm]);
  ignored("F12 6: 속임수 × 방어자 천진 × 방어자 공격 +2", CHOMP, CLEF, "속임수", { d: { atk: 2 } });
  applied("F12 7: 속임수 × 공격자 천진 × 방어자 공격 +2", CLEF, LAX, "속임수", { d: { atk: 2 } });
  // 9: AI 처치 추정
  const est = (atk) => {
    const st = battle([mon("한카리아스", ["지진"], "까칠한피부")], [mon("픽시", ["잠꼬대"], "천진")]);
    st.a.stages.atk = atk;
    return md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove("지진")).damageFraction;
  };
  eq("F12 9: AI는 천진 상대의 칼춤 뒤 데미지를 부풀리지 않는다", est(2), est(0));
  ignored("F12 10a: 속임수 급소 × 방어자 공격 −1은 무시", CHOMP, LAX, "속임수", { d: { atk: -1 }, crit: true });
  applied("F12 10b: 속임수 급소 × 방어자 공격 +2는 반영", CHOMP, LAX, "속임수", { d: { atk: 2 }, crit: true });
  ignored("F12 11: 바디프레스 × 방어자 천진 × 공격자 방어 +2", CHOMP, CLEF, "바디프레스", { a: { def: 2 } });
}
