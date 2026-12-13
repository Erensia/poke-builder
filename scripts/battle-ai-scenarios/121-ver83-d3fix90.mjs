// 8.3 D3-fix-90 (E10-11 + 검수 R1~R7, D1=A) 추억의선물은 상대에게 닿았을 때만 사용자가 기절한다(Showdown selfdestruct "ifHit"). 습기도 막지 않는다.
// 설계 `8.3-D3-fix90-추억의선물설계.md` §4. 자폭류(always)는 불변.
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const IDLE = "잠꼬대";
  const MEMENTO = "추억의선물";
  const BOOMS = ["자폭", "대폭발", "미스트버스트"];
  const scene = (move, { aSp = "팬텀", aAb = "먹보", bSp = "잠만보", bAb = "먹보", bMoves = [IDLE], prep } = {}) => {
    const st = battle([mon(aSp, [move, IDLE], aAb), mon("잠만보", [IDLE], "먹보")], [mon(bSp, bMoves, bAb), mon("잠만보", [IDLE], "먹보")]);
    prep?.(st);
    return st;
  };
  // [사용자 기절, 상대 공격 랭크, 상대 특공 랭크]
  const cast = (move, o = {}, bm = IDLE) => {
    const n = rt.runTurn(scene(move, o), mv(move), mv(bm), () => 0.5).nextState;
    return [n.sideA.party[0].currentHp === 0, n.sideB.party[0].stages.atk, n.sideB.party[0].stages.spa];
  };
  const sub = (s) => { s.b.substituteHp = 45; };
  const stages = (atk, spa) => (s) => { s.b.stages = { ...s.b.stages, atk, spa }; };
  // 1턴 상대가 공중날기를 충전(사용자 대기) → 2턴 공중의 상대에게
  const vsFly = (move) => {
    const first = rt.runTurn(scene(move, { bMoves: ["공중날기", IDLE] }), mv(IDLE), mv("공중날기"), () => 0.5).nextState;
    const n = rt.runTurn(first, mv(move), mv("공중날기"), () => 0.5).nextState;
    return n.sideA.party[0].currentHp === 0;
  };
  // 상대가 예비(HP 1)로 교체 → 스텔스록 기절 → 같은 턴 사용자의 기술은 대상 없음
  const noTarget = (move) => {
    const st = scene(move);
    st.sideB.hazards = { ...st.sideB.hazards, stealthRock: true };
    st.sideB.party[1].currentHp = 1;
    return rt.runTurn(st, mv(move), { kind: "switch", toIndex: 1 }, () => 0.5).nextState.sideA.party[0].currentHp === 0;
  };

  guard("D3-fix90 1: 일반 상대 — −2/−2·기절(대조)", () => eq(cast(MEMENTO), [true, -2, -2]));
  guard("D3-fix90 2: 앞 턴 대타 — 생존, 랭크·대타 HP 그대로", () => {
    const n = rt.runTurn(scene(MEMENTO, { prep: sub }), mv(MEMENTO), mv(IDLE), () => 0.5).nextState;
    return eq([n.sideA.party[0].currentHp === 0, n.b.stages.atk, n.b.substituteHp], [false, 0, 45]);
  });
  guard("D3-fix90 3: 방어 — 생존", () => eq(cast(MEMENTO, { bMoves: ["방어"] }, "방어"), [false, 0, 0]));
  guard("D3-fix90 4: 황금몸 — 생존", () => eq(cast(MEMENTO, { bAb: "황금몸" }), [false, 0, 0]));
  guard("D3-fix90 5: 이미 −6 — 기절, 공격만 −6이면 특공만 −2(대조)", () =>
    eq([cast(MEMENTO, { prep: stages(-6, -6) }), cast(MEMENTO, { prep: stages(-6, 0) })], [[true, -6, -6], [true, -6, -2]]));
  guard("D3-fix90 6: 클리어바디·미러아머 — 기절, 상대 랭크 불변(대조)", () =>
    eq([cast(MEMENTO, { bAb: "클리어바디" }), cast(MEMENTO, { bAb: "미러아머" })], [[true, 0, 0], [true, 0, 0]]));
  guard("D3-fix90 7: 자폭류는 방어·대타·면역·공중날기·대상 없음에도 기절(대조)", () => {
    const got = BOOMS.map((m) => [
      cast(m, { bMoves: ["방어"] }, "방어")[0],
      cast(m, { prep: sub })[0],
      cast(m, { prep: (s) => { s.b.types = [m === "미스트버스트" ? "강철" : "고스트"]; } })[0],
      vsFly(m),
      noTarget(m),
    ]);
    return eq(got, BOOMS.map(() => [true, true, true, true, true]));
  });
  guard("D3-fix90 8: 습기(상대·사용자) — 추억의선물 성공, 자폭류는 사용 실패, AI 판정도 같다", () => {
    const blockedFor = (m) => { const s = scene(m, { bAb: "습기" }); return uc.isUsageBlocked(s, s.a, data.getMove(m), s.b); };
    return eq(
      [cast(MEMENTO, { bAb: "습기" }), cast(MEMENTO, { aAb: "습기" }), BOOMS.map((m) => cast(m, { bAb: "습기" })[0]), blockedFor(MEMENTO), blockedFor("대폭발")],
      [[true, -2, -2], [true, -2, -2], [false, false, false], false, true],
    );
  });
  guard("D3-fix90 9: 공중날기 중인 상대 — 빗나감, 생존", () => eq(vsFly(MEMENTO), false));
  guard("D3-fix90 10: 대상 없음 — 생존", () => eq(noTarget(MEMENTO), false));
  guard("D3-fix90 11: 매직미러 — 반사 제외 기술이라 −2/−2·기절", () => eq(cast(MEMENTO, { bAb: "매직미러" }), [true, -2, -2]));
  guard("D3-fix90 12: 짓궂은마음 → 악 타입 — 생존(대조)", () => eq(cast(MEMENTO, { aSp: "엘풍", aAb: "짓궂은마음", bSp: "앱솔" }), [false, 0, 0]));
}
