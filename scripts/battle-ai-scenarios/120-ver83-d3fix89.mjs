// 8.3 D3-fix-89 (E10-10 + 검수 R1~R10, D1=A·D2=B) 배북·소울비트는 오를 랭크가 없으면 비용 없이 실패한다. 소울비트 비용은 33/100.
// 설계 `8.3-D3-fix89-배북설계.md` §3-A. 기대값은 Showdown 실측. 한카리아스 최대 HP 183, 야도란 170, 짜랑고우거 150.
export default async function ({ server, data, mon, battle, pts, opt, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/battle/ai/evaluator.ts");
  const dec = await server.ssrLoadModule("/src/lib/battle/ai/decision.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const IDLE = "잠꼬대";
  const ALL = ["atk", "def", "spa", "spd", "spe"];
  const start = (sp, move, { hp, maxHp, stages = {}, ability = "먹보" } = {}) => {
    const st = battle([mon(sp, [move, IDLE], ability, null, P0)], [mon("잠만보", [IDLE], "먹보", null, P0)]);
    if (maxHp) st.a.maxHp = st.a.currentHp = maxHp;
    if (hp !== undefined) st.a.currentHp = hp;
    st.a.stages = { ...st.a.stages, ...stages };
    return st;
  };
  const all = (n) => Object.fromEntries(ALL.map((s) => [s, n]));
  // move를 n번 연속 사용: 턴마다 [잃은 HP, 공격 랭크, 로그 종류(hp=HP 부족 / max=랭크 한계)]
  const cast = (st, move, n = 1) => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      const before = st.a.currentHp;
      const o = rt.runTurn(st, mv(move), mv(IDLE), () => 0.5);
      st = o.nextState;
      const act = o.result.actions.find((x) => x.actor === "a");
      rows.push([before - st.a.currentHp, st.a.stages.atk, act.costStatsMaxedFailed ? "max" : act.soulBeatFailed ? "hp" : "ok"]);
    }
    return rows;
  };
  const one = (sp, move, o) => cast(start(sp, move, o), move)[0];
  guard("D3-fix89 1: 풀피 183 배북 → HP −91, 공격 +6", () => eq(one("한카리아스", "배북"), [91, 6, "ok"]));
  guard("D3-fix89 2: 배북 연속 3회 → 2·3회째는 HP 92 그대로 실패", () => eq(cast(start("한카리아스", "배북"), "배북", 3), [[91, 6, "ok"], [0, 6, "max"], [0, 6, "max"]]));
  guard("D3-fix89 3: 공격 +6·풀피 → 실패, HP 그대로, HP 부족 문구 아님", () => eq(one("한카리아스", "배북", { stages: { atk: 6 } }), [0, 6, "max"]));
  guard("D3-fix89 4: HP 91 실패 / 92 성공 / 93 성공 / 54 실패, 야도란(170) 85 실패 / 86 성공", () =>
    eq([...[91, 92, 93, 54].map((hp) => one("한카리아스", "배북", { hp })[0]), ...[85, 86].map((hp) => one("야도란", "배북", { hp })[0])], [0, 91, 91, 0, 0, 85]));
  guard("D3-fix89 5: 공격 +5 → 성공(−91, +6)", () => eq(one("한카리아스", "배북", { stages: { atk: 5 } }), [91, 6, "ok"]));
  guard("D3-fix89 6a: 소울비트 연속 4회(183) → 60·60·60 → HP 부족", () => eq(cast(start("한카리아스", "소울비트"), "소울비트", 4).map((r) => [r[0], r[2]]), [[60, "ok"], [60, "ok"], [60, "ok"], [0, "hp"]]));
  guard("D3-fix89 6b: 소울비트 짜랑고우거 풀피 −49, 모든 랭크 +6이면 실패, 넷만 +6이면 −49", () =>
    eq([one("짜랑고우거", "소울비트"), one("짜랑고우거", "소울비트", { stages: all(6) }), one("짜랑고우거", "소울비트", { stages: { ...all(6), spe: 5 } })], [[49, 1, "ok"], [0, 6, "max"], [49, 6, "ok"]]));
  guard("D3-fix89 6c: 소울비트 비용 33/100 — 최대 154 풀피 −50, HP 51 성공 / 50 실패", () => eq([undefined, 51, 50].map((hp) => one("짜랑고우거", "소울비트", { maxHp: 154, hp })[0]), [50, 50, 0]));
  guard("D3-fix89 7: AI는 공격 +6 배북을 -Infinity로 뺀다", () => eq(dec.scoreOption(opt(ev.evaluateOptions(start("한카리아스", "배북", { stages: { atk: 6 } }), "a"), "배북"), 0.5) === -Infinity, true));
  const con = (move, stages) => one("한카리아스", move, { stages, ability: "심술꾸러기" });
  guard("D3-fix89 8a: 심술꾸러기 배북 — 원시 +6 실패, 원시 −6 성공(비용 지불)", () => eq([con("배북", { atk: 6 })[0], con("배북", { atk: -6 })[0]], [0, 91]));
  guard("D3-fix89 8b: 심술꾸러기 소울비트 — 다섯 −6 실패, 다섯 +6 성공(−1씩)", () => eq([con("소울비트", all(-6)), con("소울비트", all(6))], [[0, -6, "max"], [60, 5, "ok"]]));
  guard("D3-fix89 9: 로그 — 한계 실패는 max만, HP 부족은 hp만, 겹치면 max", () =>
    eq([one("짜랑고우거", "소울비트", { stages: all(6) })[2], one("한카리아스", "배북", { hp: 54 })[2], one("한카리아스", "배북", { hp: 54, stages: { atk: 6 } })[2]], ["max", "hp", "max"]));
}
