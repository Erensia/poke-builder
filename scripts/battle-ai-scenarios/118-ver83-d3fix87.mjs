// 8.3 D3-fix-87 (E10-08 + E10-15 합침 + 검수 R1~R9) 작아지기 보너스(누르기·드래곤다이브·썬더다이브·플라잉프레스·히트스탬프·헤비봄버)는 위력이 아니라 최종 피해 ×2이고,
// 교체하면 사라지며, 반무적 ×2(지진·파도타기·바다회오리)도 최종 피해 ×2이다(번개는 배율 없음). Showdown stomp/minimize·digging/diving 컨디션 onSourceModifyDamage.
// 설계 `8.3-D3-fix87-작아지기보너스설계.md` §3-A·§4. 기대값은 Showdown 실측(포인트 0·최대 난수). 1턴: 상대 작아지기 / 2턴: 공격.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const next = (o) => o.nextState ?? o.partialResult;
  const IDLE = "잠꼬대";
  const M = (sp, moves, ab = "먹보", item = null) => mon(sp, moves, ab, item, P0);
  // 2턴: [1턴 a 행동, 1턴 b 행동], [2턴 a, 2턴 b]. 반환: 2턴 b(활성)의 HP 손실·최종 상태
  const run = (A, Bs, t1, t2, { acc6 = true, rnd = 0.999, setup } = {}) => {
    let st = battle(Array.isArray(A) ? A : [A], Bs);
    if (acc6) { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 }; }
    if (setup) setup(st);
    const cmd = (c) => typeof c === "string" ? mv(c) : c;
    st = next(rt.runTurn(st, cmd(t1[0]), cmd(t1[1]), () => rnd));
    const b0 = st.b.currentHp, id0 = st.b.slot.pokemonId;
    const o = rt.runTurn(st, cmd(t2[0]), cmd(t2[1]), () => rnd); const s = next(o);
    return { loss: s.b.slot.pokemonId === id0 ? b0 - s.b.currentHp : null, s, o, b0 };
  };
  const GAR = (move, item = null) => M("한카리아스", [IDLE, move], "먹보", item);
  const SNO = (extra = [], ab = "먹보", item = null) => M("잠만보", ["작아지기", IDLE, ...extra], ab, item);
  const hit = (move, B = [SNO()], extra = {}) => run(GAR(move, extra.item), B, [IDLE, "작아지기"], [move, IDLE], extra);

  guard("D3-fix87 1: 누르기 136·썬더다이브 158 (작아지기 상대) — 최종 피해 ×2", () => eq([hit("누르기").loss, hit("썬더다이브").loss], [136, 158]));
  guard("D3-fix87 2: 드래곤다이브·플라잉프레스 235(KO)", () => eq([hit("드래곤다이브").loss, hit("플라잉프레스").loss], [235, 235]));
  guard("D3-fix87 3: 히트스탬프·헤비봄버(한카리아스 → 잠만보) 66·66 — 새로 ×2(현행 보너스 없음)", () => eq([hit("히트스탬프").loss, hit("헤비봄버").loss], [66, 66]));
  guard("D3-fix87 4: 잠만보 히트스탬프·헤비봄버 → 샤미드 86·86, 한카리아스 50·102, 대도각참 136·34 (무게 위력 3단계 × 2)", () => {
    const f = (sp, move) => run(M("잠만보", [IDLE, move]), [M(sp, ["작아지기", IDLE])], [IDLE, "작아지기"], [move, IDLE]).loss;
    return eq([["샤미드", "히트스탬프"], ["샤미드", "헤비봄버"], ["한카리아스", "히트스탬프"], ["한카리아스", "헤비봄버"], ["대도각참", "히트스탬프"], ["대도각참", "헤비봄버"]].map(([s, m]) => f(s, m)), [86, 86, 50, 102, 136, 34]);
  });
  guard("D3-fix87 5: 교체 후 68 / 작아지기 유지 136 / 작아지기 없음 68", () => {
    const B = () => [SNO(), M("잠만보", ["작아지기", IDLE])];
    const sw = run(GAR("누르기"), B(), [IDLE, "작아지기"], ["누르기", { kind: "switch", toIndex: 1 }]).loss;
    const keep = hit("누르기").loss;
    const none = run(GAR("누르기"), [M("잠만보", ["작아지기", IDLE])], [IDLE, IDLE], ["누르기", IDLE]).loss;
    return eq([sw, keep, none], [68, 136, 68]);
  });
  guard("D3-fix87 6: 필중 — 드래곤다이브(명중 75) 난수 0.99·명중 보정 없음: 작아지기 직후 235 / 교체 뒤 0 / 없음 0", () => {
    const o = { acc6: false, rnd: 0.99 };
    const B = () => [SNO(), M("잠만보", ["작아지기", IDLE])];
    const after = run(GAR("드래곤다이브"), B(), [IDLE, "작아지기"], ["드래곤다이브", IDLE], o).loss;
    const sw = run(GAR("드래곤다이브"), B(), [IDLE, "작아지기"], ["드래곤다이브", { kind: "switch", toIndex: 1 }], o).loss;
    const none = run(GAR("드래곤다이브"), [M("잠만보", ["작아지기", IDLE])], [IDLE, IDLE], ["드래곤다이브", IDLE], o).loss;
    return eq([after, sw, none], [235, 0, 0]);
  });
  guard("D3-fix87 7: 체인 — 생명의구슬 177·카리열매 68(다른 최종 보정과 한 체인)", () => eq([hit("누르기", [SNO()], { item: "생명의구슬" }).loss, hit("누르기", [SNO([], "먹보", "카리열매")]).loss], [177, 68]));
  guard("D3-fix87 8: 작아지기를 쓰면 minimized가 켜지고(유지), 교체로 나간 포켓몬은 꺼진다", () => {
    const keep = run(GAR("누르기"), [SNO(), M("잠만보", [IDLE])], [IDLE, "작아지기"], [IDLE, IDLE]);
    const sw = run(GAR("누르기"), [SNO(), M("잠만보", [IDLE])], [IDLE, "작아지기"], [IDLE, { kind: "switch", toIndex: 1 }]);
    return eq([!!keep.s.sideB.party[0].minimized, !!sw.s.sideB.party[0].minimized, !!sw.s.sideB.party[1].minimized], [true, false, false]);
  });
  guard("D3-fix87 9: 평가기 결정력·피해 — 작아지기 가정 토글 켬/끔 비 ×2(누르기·히트스탬프·헤비봄버, 현행 표시 유지)", () => {
    const rate = (move) => {
      const a = GAR(move), b = SNO();
      const on = me.evaluateSlotMatchup(a.slot, data.getMove(move), b.slot, { defenderMinimized: true }), off = me.evaluateSlotMatchup(a.slot, data.getMove(move), b.slot, {});
      return [on.rawOffensePower / off.rawOffensePower, on.damageParts && off.damageParts ? on.damageParts.finalMultiplier / off.damageParts.finalMultiplier : null];
    };
    return eq(["누르기", "히트스탬프", "헤비봄버"].map((m) => rate(m).map((x) => (x === null ? null : Math.round(x * 100) / 100))), [[2, 2], [2, 2], [2, 2]]);
  });
  // E10-15 반무적 ×2 — 숨는 쪽이 먼저 움직인다(1턴에 숨고 같은 턴에 맞는다)
  const semi = (hideSp, hideMove, atkMove, hideAb = "먹보") => {
    const st = battle([M("잠만보", [IDLE, atkMove])], [M(hideSp, [hideMove, IDLE], hideAb)]);
    st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
    const hp0 = st.b.currentHp; const s = next(rt.runTurn(st, mv(atkMove), mv(hideMove), () => 0.999)); return hp0 - s.b.currentHp;
  };
  guard("D3-fix87 10: 구멍파기 ← 지진 102·다이빙 ← 파도타기 68·나무킹 다이빙 ← 파도타기 34 (최종 ×2)", () => eq([semi("한카리아스", "구멍파기", "지진"), semi("한카리아스", "다이빙", "파도타기"), semi("나무킹", "다이빙", "파도타기")], [102, 68, 34]));
  guard("D3-fix87 11: 번개 → 공중날기(대도각참)는 배율 없이 41", () => eq(semi("대도각참", "공중날기", "번개"), 41));
  guard("D3-fix87 12: 바다회오리 → 다이빙 중인 한카리아스 50(다이빙 통과·×2, 현행 빗나감 0)", () => eq(semi("한카리아스", "다이빙", "바다회오리"), 50));
}
