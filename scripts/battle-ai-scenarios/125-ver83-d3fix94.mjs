// 8.3 D3-fix-94 (E10-17 + 검수 R1~R13·R1~R12·재검수 R1~R5) 반격 4종은 대타에 막히고 일반 데미지 기술처럼 처리된다.
// 설계 `8.3-D3-fix94-반격대타설계.md` §4. 기대값은 Showdown 실측을 관계식으로 옮긴 것(받은 피해 L 기준 ×2·×1.5).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const Z = "잠꼬대";
  const M = (sp, ab, moves, item = null) => mon(sp, [...new Set([...moves, Z])], ab, item);
  const RES = () => M("잠만보", "먹보", []);
  const PHYS = "누르기", SPEC = "냉동빔";
  const CTR = { 카운터: PHYS, 미러코트: SPEC, 메탈버스트: PHYS, 앙갚음: PHYS };
  const mult = (c) => (c === "카운터" || c === "미러코트" ? 2 : 1.5);
  // a(반격 사용자)가 반격, b가 먼저 때린다. prep으로 b 상태(대타·HP) 조정. 반환: 상태·a 행동 로그
  const play = ({ c = "카운터", aSp = "캥카", aAb = "먹보", aItem = null, bSp = "한카리아스", bAb = "먹보", bItem = null, bMove, aMove, prep, rnd = 0.5 } = {}) => {
    const bm = bMove ?? CTR[c];
    const st0 = battle([M(aSp, aAb, [aMove ?? c], aItem), RES()], [M(bSp, bAb, [bm], bItem), RES()]);
    prep?.(st0);
    const o = rt.runTurn(st0, mv(aMove ?? c), mv(bm), () => rnd);
    return { st: o.nextState, st0, act: o.result.actions.find((x) => x.actor === "a"), res: o.result };
  };
  const big = (s) => { s.b.maxHp = s.b.currentHp = 3000; };
  const sub = (hp) => (s) => { s.b.substituteHp = hp; };
  // 대조: 반격 없이 b가 때린 피해량 = 받은 피해
  const taken = (c) => { const r = play({ c, aMove: Z }); return r.st0.a.currentHp - r.st.a.currentHp; };

  guard("D3-fix94 1: 대타 없음(대조) — 반격 값 ×2·×1.5", () => {
    return eq(["카운터", "미러코트", "메탈버스트", "앙갚음"].map((c) => { const r = play({ c, prep: big }); return r.st0.b.currentHp - r.st.b.currentHp === Math.floor(taken(c) * mult(c)); }), [true, true, true, true]);
  });
  guard("D3-fix94 2: 대타를 맞힌 반격 — 본체 HP 그대로, hitSubstitute·실패 줄 없음", () => {
    const rs = ["카운터", "미러코트", "메탈버스트", "앙갚음"].map((c) => play({ c, prep: (s) => { big(s); s.b.substituteHp = 10; } }));
    return eq(rs.map((r) => [r.st.b.currentHp === r.st0.b.currentHp, r.act.hitSubstitute === true, !r.act.blockedBySubstituteMoveName, !r.act.counterFailed]), [[true, true, true, true], [true, true, true, true], [true, true, true, true], [true, true, true, true]]);
  });
  guard("D3-fix94 3: 대타가 큰 경우 — 대타만 깎이고(자르지 않음 아님) 본체 그대로", () => {
    const r = play({ c: "카운터", prep: (s) => { big(s); s.b.substituteHp = 2000; } });
    const expect = 2000 - taken("카운터") * 2;
    return eq([r.st.b.currentHp, r.st.b.substituteHp], [3000, expect]);
  });
  guard("D3-fix94 4: 받은 피해 없는 반격(대타 있음) — 실패 줄 한 번(blockedBySubstituteMoveName 없음)·레드카드 미발동", () => {
    const r = play({ c: "카운터", bMove: Z, bItem: "레드카드", prep: sub(30) });
    return eq([!!r.act.counterFailed, !r.act.blockedBySubstituteMoveName, r.st.b.currentItemId], [true, true, "레드카드"]);
  });
  guard("D3-fix94 5: 기합의띠 — 치명 반격을 HP 1로 버틴다(띠 소모)", () => {
    const rs = ["카운터", "미러코트", "메탈버스트", "앙갚음"].map((c) => play({ c, bItem: "기합의띠", prep: (s) => { s.b.maxHp = s.b.currentHp = 30; } }));
    return eq(rs.map((r) => [r.st.b.currentHp, r.st.b.currentItemId]), [[1, null], [1, null], [1, null], [1, null]]);
  });
  guard("D3-fix94 6: 까칠한피부 — 접촉 반격(카운터·앙갚음)은 사용자가 반응 피해, 비접촉(미러코트·메탈버스트)은 없음", () => {
    const d = (c) => { const ctl = play({ c, prep: big }), r = play({ c, bAb: "까칠한피부", prep: big }); return ctl.st.a.currentHp - r.st.a.currentHp; };
    const e = Math.floor(play().st0.a.maxHp / 8);
    return eq(["카운터", "앙갚음", "미러코트", "메탈버스트"].map(d), [e, e, 0, 0]);
  });
  guard("D3-fix94 7: 생명의구슬 반동(반격 사용자) — maxHp/10, 대타를 맞혀도", () => {
    const rec = (prep) => { const ctl = play({ prep }), r = play({ aItem: "생명의구슬", prep }); return ctl.st.a.currentHp - r.st.a.currentHp; };
    const w = Math.floor(play().st0.a.maxHp / 10);
    return eq([rec(big), rec((s) => { big(s); s.b.substituteHp = 10; })], [w, w]);
  });
  guard("D3-fix94 8: 조개껍질방울(반격 사용자) — 본체 피해/8 회복, 대타만 맞히면 회복 없음", () => {
    const heal = (prep) => { const ctl = play({ prep }), r = play({ aItem: "조개껍질방울", prep }); return [r.st.a.currentHp - ctl.st.a.currentHp, ctl.st0.b.currentHp - ctl.st.b.currentHp]; };
    const [h, dmg] = heal(big);
    const [hs] = heal((s) => { big(s); s.b.substituteHp = 10; });
    return eq([h, Math.floor(dmg / 8), hs], [Math.floor(dmg / 8), Math.floor(dmg / 8), 0]);
  });
  guard("D3-fix94 9: 탈 — 반격 피해 0, 반동만(maxHp/8)", () => {
    const r = play({ c: "미러코트", bSp: "따라큐", bAb: "탈", bMove: SPEC });
    return eq([r.st0.b.currentHp - r.st.b.currentHp], [Math.floor(r.st0.b.maxHp / 8)]);
  });
  // 부자유친(⑲)
  const PB = { aSp: "캥카", aAb: "부자유친" };
  guard("D3-fix94 10: 부자유친 반격 — 둘째 타도 같은 값(감소 없음), 대타 없음", () =>
    eq(["카운터", "미러코트", "메탈버스트", "앙갚음"].map((c) => { const r = play({ c, ...PB, prep: big }); return r.st0.b.currentHp - r.st.b.currentHp === 2 * Math.floor(taken(c) * mult(c)); }), [true, true, true, true]));
  guard("D3-fix94 11: 부자유친 반격 → 대타(첫 타가 깸) — 둘째 타가 본체, 반격 값 = followUpHitDamage", () => {
    const rs = ["카운터", "미러코트", "메탈버스트", "앙갚음"].map((c) => { const r = play({ c, ...PB, prep: (s) => { big(s); s.b.substituteHp = 10; } }); const v = Math.floor(taken(c) * mult(c)); return [r.st0.b.currentHp - r.st.b.currentHp, v, r.act.bodyHitAfterSubstitute === true, r.act.followUpHitDamage]; });
    return eq(rs.map(([d, v, ok, f]) => [d === v, ok, f === v]), [[true, true, true], [true, true, true], [true, true, true], [true, true, true]]);
  });
  guard("D3-fix94 12: 부자유친 반격 → 큰 대타 — 두 타 모두 대타, 본체 0, 반격 줄 조건 거짓", () => {
    const r = play({ c: "메탈버스트", ...PB, prep: (s) => { big(s); s.b.substituteHp = 2500; } });
    return eq([r.st.b.currentHp, r.act.hitSubstitute === true, !r.act.bodyHitAfterSubstitute], [3000, true, true]);
  });
  guard("D3-fix94 13: 부자유친 반격 — 첫 타로 상대 기절하면 둘째 타 없음", () => {
    const r = play({ c: "카운터", ...PB, prep: (s) => { s.b.maxHp = 400; s.b.currentHp = 20; } });
    return eq([r.st.b.currentHp, r.act.followUpHitDamage ?? 0], [0, 0]);
  });
  guard("D3-fix94 14: 부자유친 + 기합의띠 — 첫 타를 HP 1로 버티고 둘째 타로 기절", () => {
    const r = play({ c: "카운터", ...PB, bItem: "기합의띠", prep: (s) => { s.b.maxHp = s.b.currentHp = 30; } });
    return eq(r.st.b.currentHp, 0);
  });
  guard("D3-fix94 15: 부자유친 + 생명의구슬·조개껍질방울 — 반동 1회·회복 1회", () => {
    const ctl = play({ c: "카운터", ...PB, prep: big });
    const lo = play({ c: "카운터", ...PB, aItem: "생명의구슬", prep: big }), sb = play({ c: "카운터", ...PB, aItem: "조개껍질방울", prep: big });
    const dmg = ctl.st0.b.currentHp - ctl.st.b.currentHp;
    return eq([ctl.st.a.currentHp - lo.st.a.currentHp, sb.st.a.currentHp - ctl.st.a.currentHp], [Math.floor(ctl.st0.a.maxHp / 10), Math.floor(dmg / 8)]);
  });
  guard("D3-fix94 16: 조개껍질방울 R1 — 부자유친 반격이 대타를 깬 뒤 본체 몫만 센다", () => {
    const prep = (s) => { big(s); s.b.substituteHp = 10; };
    const ctl = play({ c: "카운터", ...PB, prep }), sb = play({ c: "카운터", ...PB, aItem: "조개껍질방울", prep });
    const body = ctl.st0.b.currentHp - ctl.st.b.currentHp;
    return eq(sb.st.a.currentHp - ctl.st.a.currentHp, Math.floor(body / 8));
  });
  guard("D3-fix94 17: 조개껍질방울 R1 — 일반 부자유친 공격이 대타를 깬 뒤 본체 몫만 센다", () => {
    const prep = (s) => { big(s); s.b.substituteHp = 10; s.a.currentHp = Math.floor(s.a.maxHp / 2); };
    const go = (item) => { const st0 = battle([M("캥카", "부자유친", [PHYS], item), RES()], [M("한카리아스", "먹보", [Z]), RES()]); prep(st0); const o = rt.runTurn(st0, mv(PHYS), mv(Z), () => 0.5); return { st0, st: o.nextState }; };
    const ctl = go(null), sb = go("조개껍질방울");
    const body = ctl.st0.b.currentHp - ctl.st.b.currentHp;
    return eq([body > 0, sb.st.a.currentHp - ctl.st.a.currentHp], [true, Math.floor(body / 8)]);
  });
  guard("D3-fix94 18: 연속기 뒤 반격 — 마지막 타만 되돌린다(고정 난수라 두 타가 같다 → 반격 ≈ 총 받은 피해의 절반 × 1.5)", () => {
    const st0 = battle([M("캥카", "먹보", ["메탈버스트"]), RES()], [M("한카리아스", "먹보", ["더블윙"]), RES()]);
    big(st0);
    const o = rt.runTurn(st0, mv("메탈버스트"), mv("더블윙"), () => 0.5);
    const total = st0.a.currentHp - o.nextState.a.currentHp, drop = st0.b.currentHp - o.nextState.b.currentHp;
    return Math.abs(drop - total * 0.75) <= 1.5 ? true : `drop ${drop} total ${total}`;
  });
}
