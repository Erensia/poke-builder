// 8.3 D3-fix-81 (E10-02·L1 + 검수 R1~R6 + 결정 1·2) 흡수 기술 회복량은 반올림(대타를 때리면 올림), 해감액은 큰뿌리 보정 전 값으로 깎고, 매직가드는 해감액 피해를 받지 않는다.
// Showdown battle.ts drain: Math.round(targetDamage × 비율), 대타면 Math.ceil, 큰뿌리는 회복에만(bigroot.onTryHeal), 해감액 피해는 보정 전 값.
// 설계 `8.3-D3-fix81-흡수반올림설계.md` §3-A·§4. 기대값은 Showdown 실측(포인트 0·최대 난수, 상대 잠만보 만피).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const next = (o) => o.nextState ?? o.partialResult;
  const IDLE = "잠꼬대", BR = "큰뿌리";
  const acc6 = (st) => { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; return st; };
  const A = (m, item = null, ab = "까칠한피부") => mon("한카리아스", [m], ab, item, P0);
  const T = (ab = "먹보", item = null) => mon("잠만보", [IDLE], ab, item, P0);
  // 사용자 HP 절반에서 시작 → [사용자 HP 변화, 상대 HP 손실]
  const run = (st, m, half = true) => {
    if (half) st.a.currentHp = Math.floor(st.a.maxHp / 2);
    const a0 = st.a.currentHp, b0 = st.b.currentHp; const s = next(rt.runTurn(acc6(st), mv(m), mv(IDLE), R(0.999)));
    return [s.a.currentHp - a0, b0 - s.b.currentHp, s];
  };
  const heal = (m, opts = {}) => { const r = run(battle([A(m, opts.item)], [T(opts.ab, null)]), m); return [r[0], r[1]]; };

  guard("D3-fix81 1: 반올림 — 기가드레인 d27 +14 · 드레인키스 d18 +14 · 원념의칼 d71 +36 · 휘적휘적포 d29 +15", () =>
    eq(["기가드레인", "드레인키스", "원념의칼", "휘적휘적포"].map((m) => heal(m)), [[14, 27], [14, 18], [36, 71], [15, 29]]));
  guard("D3-fix81 2: 불변 — 드레인펀치 +60 · 흡혈 +32 · 파라볼라차지 +12 · 우드혼 +30 (짝수 피해)", () =>
    eq(["드레인펀치", "흡혈", "파라볼라차지", "우드혼"].map((m) => heal(m)), [[60, 120], [32, 64], [12, 24], [30, 60]]));
  guard("D3-fix81 3: 큰뿌리 + 기가드레인·드레인키스 — 둘 다 +18", () => eq(["기가드레인", "드레인키스"].map((m) => heal(m, { item: BR })[0]), [18, 18]));
  guard("D3-fix81 4: 해감액 — 큰뿌리 없음/있음 모두 −14 (큰뿌리 전 값으로 깎음, 현행 −13/−17)", () => eq([heal("기가드레인", { ab: "해감액" })[0], heal("기가드레인", { ab: "해감액", item: BR })[0]], [-14, -14]));
  guard("D3-fix81 5: 해감액 + 큰뿌리 + 드레인키스 −14 · 사용자 풀피여도 −14/−14", () => {
    const full = (item) => { const r = run(battle([A("기가드레인", item)], [T("해감액")]), "기가드레인", false); return r[0]; };
    return eq([heal("드레인키스", { ab: "해감액", item: BR })[0], full(null), full(BR)], [-14, -14, -14]);
  });
  guard("D3-fix81 6: 상대 HP 9 → +5 / 상대 HP 1 → +1(큰뿌리 있어도 +1)", () => {
    const at = (hp, item) => { const st = battle([A("기가드레인", item)], [T()]); st.b.currentHp = hp; const r = run(st, "기가드레인"); return [r[0], r[1]]; };
    return eq([at(9), at(1), at(1, BR)], [[5, 9], [1, 1], [1, 1]]);
  });
  guard("D3-fix81 7: 대타를 때리면 올림 — 드레인키스 대타 HP 11 → 피해 11·+9(반올림이면 8) / 기가드레인 대타 HP 9 → +5", () => {
    const sub = (m, hp) => { const st = battle([A(m)], [T()]); st.b.substituteHp = hp; st.a.currentHp = Math.floor(st.a.maxHp / 2); const a0 = st.a.currentHp, s0 = hp; const s = next(rt.runTurn(acc6(st), mv(m), mv(IDLE), R(0.999))); return [s.a.currentHp - a0, s0 - (s.b.substituteHp ?? 0)]; };
    return eq([sub("드레인키스", 11), sub("기가드레인", 9), sub("드레인키스", 58)], [[9, 11], [5, 9], [14, 18]]);
  });
  guard("D3-fix81 8: 대타 뒤 해감액도 큰뿌리 전 값 −14", () => {
    const st = battle([A("기가드레인", BR)], [T("해감액")]); st.b.substituteHp = 58; const r = run(st, "기가드레인"); return eq(r[0], -14);
  });
  guard("D3-fix81 9: 회복봉인 상태의 사용자 — 기술 실패(피해 0·회복 0)", () => {
    const st = battle([A("기가드레인")], [T()]); st.a.volatile = { ...st.a.volatile, active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 2 } } };
    const r = run(st, "기가드레인"); return eq([r[0], r[1]], [0, 0]);
  });
  guard("D3-fix81 10: 불변 — 뿌리박기·씨뿌리기류 큰뿌리 회복·반동은 현행 그대로(브레이브버드 반동 31)", () => {
    const st = battle([A("브레이브버드")], [T()]); const a0 = st.a.currentHp; const s = next(rt.runTurn(acc6(st), mv("브레이브버드"), mv(IDLE), R(0.999))); return eq(a0 - s.a.currentHp, 31);
  });
  guard("D3-fix81 11: 결정 1 — AI 흡수 추정: 해감액 상대면 큰뿌리를 들어도 자해 추정이 같다(×1.3 아님)", () => {
    const rate = (item) => { const st = acc6(battle([A("기가드레인", item)], [T("해감액")])); const e = md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove("기가드레인")); return Math.round(e.selfHpRate * 1e6); };
    return eq(rate(BR) === rate(null), true);
  });
  guard("D3-fix81 12: 결정 2 — 매직가드 사용자의 드레인키스 vs 해감액: 사용자 HP 변화 0", () => eq(run(battle([A("드레인키스", null, "매직가드")], [T("해감액")]), "드레인키스")[0], 0));
}
