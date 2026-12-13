// 8.3 D3-fix-95 (E10-18 + 검수 R1~R12, D1~D4) 매직미러로 반사된 변화기는 원래 사용자의 상성 면역·흡수 특성을 다시 본다(+S36 실패 판정).
// 설계 `8.3-D3-fix95-반사면역설계.md` §4. 기대값은 Showdown 실측.
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mf = await server.ssrLoadModule("/src/lib/battle/moveFailure.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const Z = "잠꼬대", EMP = "전기자석파";
  const M = (sp, ab, moves, item = null) => mon(sp, [...new Set([...moves, Z])], ab, item);
  const RES = () => M("잠만보", "먹보", []);
  // a가 move를 쓰고 b는 bMove. prep으로 상태 조정. 반환: 상태·a 행동 로그
  const run = (A, B, move, { bMove = Z, prep, rnd = 0.5 } = {}) => {
    const st0 = battle([A, RES()], [B, RES()]);
    prep?.(st0);
    const o = rt.runTurn(st0, mv(move), mv(bMove), () => rnd);
    return { st0, st: o.nextState, act: o.result.actions.find((x) => x.actor === "a") };
  };
  const para = (f) => f.status?.condition === "paralysis";
  const bounce = (aSp, move = EMP, opt = {}) => run(M(aSp, "먹보", [move]), M("에브이", "매직미러", []), move, opt);

  guard("D3-fix95 1: 땅 타입 시전자의 전기자석파 → 매직미러: 마비 없음(하마돈·가라르메더)", () =>
    eq(["하마돈", "가라르메더"].map((sp) => para(bounce(sp).st.a)), [false, false]));
  guard("D3-fix95 2: 비땅 시전자(잠만보·라이츄 대조) — 잠만보 마비 / 전기 타입 라이츄 마비 없음", () =>
    eq([para(bounce("잠만보").st.a), para(bounce("라이츄").st.a)], [true, false]));
  guard("D3-fix95 3: 저리가루 반사는 땅도 마비(가루는 상성 면역 아님)", () => eq(para(bounce("하마돈", "저리가루").st.a), true));
  guard("D3-fix95 4: 직접 사용 — 잠만보 → 하마돈: 마비 없음, 면역 표시(statusMoveTypeImmune)", () => {
    const r = run(M("잠만보", "먹보", [EMP]), M("하마돈", "먹보", []), EMP);
    return eq([para(r.st.b), r.act.statusMoveTypeImmune === true], [false, true]);
  });
  guard("D3-fix95 5: 반사 + 대타 — 땅 시전자는 면역 줄만(대타 사유 없음), 비땅 시전자는 대타 사유", () => {
    const prep = (s) => { s.a.substituteHp = 20; };
    const g = bounce("하마돈", EMP, { prep }), n = bounce("잠만보", EMP, { prep });
    return eq([!g.act.blockedBySubstituteMoveName, g.act.statusMoveTypeImmune === true, !!n.act.blockedBySubstituteMoveName], [true, true, true]);
  });
  guard("D3-fix95 6: 반사 로그 — 면역 표시 한 번(하마돈), 마비 면역 줄은 이 표시가 대신한다(메더)", () =>
    eq(["하마돈", "가라르메더"].map((sp) => bounce(sp).act.statusMoveTypeImmune === true), [true, true]));
  // 흡수 특성(D1)
  const absorb = (aSp, aAb, move, prep) => run(M(aSp, aAb, [move]), M("에브이", "매직미러", []), move, { prep });
  guard("D3-fix95 7: 피뢰침 라이츄 — 반사된 전기자석파로 특공 +1, 마비 없음", () => {
    const r = absorb("라이츄", "피뢰침", EMP);
    return eq([r.st.a.stages.spa, para(r.st.a)], [1, false]);
  });
  guard("D3-fix95 8: 전기엔진 에몽가 — 스피드 +1", () => eq(absorb("에몽가", "전기엔진", EMP).st.a.stages.spe, 1));
  guard("D3-fix95 9: 초식 고고트 — 반사된 씨뿌리기로 공격 +1, 씨 없음", () => {
    const r = absorb("고고트", "초식", "씨뿌리기");
    return eq([r.st.a.stages.atk, !!r.st.a.volatile?.active?.leechSeed], [1, false]);
  });
  guard("D3-fix95 10: 축전 쥬피썬더(HP 절반) — 반사된 전기자석파로 회복", () => {
    const r = absorb("쥬피썬더", "축전", EMP, (s) => { s.a.currentHp = Math.floor(s.a.maxHp / 2); });
    return eq([r.st.a.currentHp > r.st0.a.currentHp, para(r.st.a)], [true, false]);
  });
  guard("D3-fix95 11: 타오르는불꽃 샹델라 — 반사된 도깨비불로 불꽃 ×1.5 켜짐, 화상 없음", () => {
    const r = absorb("샹델라", "타오르는불꽃", "도깨비불");
    return eq([r.st.a.status?.condition ?? null, (r.st.a.ownMoveTypeBoosts?.["불꽃"] ?? 1) > 1], [null, true]);
  });
  guard("D3-fix95 12: 잠만보 전기자석파 → 하마돈(매직미러) — 반사돼 잠만보 마비", () => {
    const r = run(M("잠만보", "먹보", [EMP]), M("하마돈", "매직미러", []), EMP);
    return eq(para(r.st.a), true);
  });
  // S36(D4 = B): 실패 판정
  guard("D3-fix95 13: S36 — 직접 사용의 상성 면역·반사된 기술은 실패, 방어에 막힌 건 실패 아님", () => {
    const direct = run(M("잠만보", "먹보", [EMP]), M("하마돈", "먹보", []), EMP);
    const refl = bounce("잠만보", "맹독");
    const prot = run(M("잠만보", "먹보", [EMP]), M("하마돈", "먹보", ["방어"]), EMP, { bMove: "방어" });
    return eq([mf.actionFailed(direct.act), mf.actionFailed(refl.act), mf.actionFailed(prot.act)], [true, true, false]);
  });
}
