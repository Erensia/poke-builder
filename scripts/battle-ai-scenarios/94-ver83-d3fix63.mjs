// 8.3 D3-fix-63 (E8-57 + 검수 R1~R6) 전광쌍격은 맞힌 뒤에 전기 타입을 잃고, 전기 타입이 없으면 쓸 수 없다.
// Showdown 965a535: onTryMove(전기 타입이 아니면 -fail, PP는 이미 깎인 뒤)·self.onHit(피해 직후·피격 반응(정전기) 앞에서 타입 제거). 상성 0·빗나감·방어면 유지, 대타·탈이면 잃는다.
// 설계 `8.3-D3-fix63-전광쌍격자속설계.md` §4, 검수 `…-검수.md`(Showdown A1~A7·B1~B7).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const SW = (i) => ({ kind: "switch", toIndex: i });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const DS = "전광쌍격";
  const P0 = pts(); // 포인트 0 — Showdown Lv50 EV 0과 같은 실능
  const pawmot = (ability = "축전", item = null) => mon("빠르모트", [DS, "10만볼트", "번개펀치"], ability, item, P0);
  const bench = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const target = (id = "잠만보", ability = "두꺼운지방", moves = ["잠꼬대"]) => mon(id, moves, ability, null, P0);
  const fresh = ({ a = pawmot(), b = target() } = {}) => battle([a, bench()], [b, bench()]);
  // 난수 0.999 = 명중·최대 난수·급소 없음. a가 aMove, b가 bMove를 한 턴 실행 → 피해·사유·타입·로그 필드
  const play = (st, aMove = DS, bMove = "잠꼬대", rv = 0.999, ac = mv(aMove), bc = mv(bMove)) => {
    const hp0 = st.b.currentHp, pp0 = st.a.remainingPp?.[aMove];
    const o = rt.runTurn(st, ac, bc, () => rv);
    const ns = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "a");
    return { st: ns, dmg: hp0 - ns.b.currentHp, reason: act?.blockedReason ?? null, lost: act?.lostTypeAfterUse ?? null, types: ns.a.types, pp: pp0 !== undefined ? pp0 - ns.a.remainingPp[aMove] : null, status: ns.a.status.condition };
  };

  // ① 명중 — 자속 포함 127(현행 85)·lostTypeAfterUse 전기·사용 뒤 [격투]
  guard("D3-fix63 1: 명중 — 피해 127(자속 ×1.5 포함)·전기 타입 소실 기록·[격투]", () => {
    const r = play(fresh());
    return eq([r.dmg, r.lost, r.types], [127, "전기", ["격투"]]);
  });
  // ② 철주먹 ×1.2 유지
  guard("D3-fix63 2: 철주먹 — 피해 153", () => eq(play(fresh({ a: pawmot("철주먹") })).dmg, 153));
  // ③ 빗나감 — 타입 유지(현행: 잃음). 상대 회피 +6 + 난수 0.999 = 빗나감
  guard("D3-fix63 3: 빗나감 — [전기,격투] 유지·소실 기록 없음", () => {
    const st = fresh(); st.b.accuracyStages = { accuracy: 0, evasion: 6 };
    const r = play(st);
    return eq([r.dmg, r.lost, r.types], [0, null, ["전기", "격투"]]);
  });
  // ④ 땅 타입(무효)
  guard("D3-fix63 4: 땅 타입 상대(무효) — 타입 유지", () => {
    const r = play(fresh({ b: target("한카리아스", "까칠한피부") }));
    return eq([r.dmg, r.lost, r.types], [0, null, ["전기", "격투"]]);
  });
  // ⑤ 방어에 막힘
  guard("D3-fix63 5: 방어에 막힘 — 타입 유지", () => {
    const r = play(fresh({ b: target("잠만보", "두꺼운지방", ["방어"]) }), DS, "방어");
    return eq([r.dmg, r.lost, r.types], [0, null, ["전기", "격투"]]);
  });
  // ⑥ 대타를 때림 — 피해 0이어도 잃는다
  guard("D3-fix63 6: 대타를 때림 — 전기 타입 소실", () => {
    const st = fresh(); st.b.substituteHp = 200;
    const r = play(st);
    return eq([r.lost, r.types], ["전기", ["격투"]]);
  });
  // ⑦ 둘째 사용(전기 없음) — 실패(usageCondition)·피해 0·PP는 깎인다(현행: 성공)
  guard("D3-fix63 7: 전기 타입이 없으면 실패 — usageCondition·피해 0·PP −1", () => {
    const st = fresh(); st.a.types = ["격투"];
    const r = play(st);
    return eq([r.reason, r.dmg, r.lost, r.pp, r.types], ["usageCondition", 0, null, 1, ["격투"]]);
  });
  // ⑧ 프레셔 상대 — 실패에도 PP 2
  guard("D3-fix63 8: 프레셔 상대에 실패 — PP −2", () => {
    const st = fresh({ b: target("잠만보", "프레셔") }); st.a.types = ["격투"];
    return eq([play(st).reason, play(st).pp], ["usageCondition", 2]);
  });
  // ⑨ 교체로 물러났다 돌아오면 전기 타입 복원, 다시 쓰면 성공(R1 — 기존 동작 회귀 가드)
  guard("D3-fix63 9: 교체로 물러났다 돌아오면 [전기,격투] 복원·다시 사용 가능", () => {
    let st = play(fresh()).st;
    st = rt.runTurn(st, SW(1), mv("잠꼬대"), () => 0.999).nextState;
    st = rt.runTurn(st, SW(0), mv("잠꼬대"), () => 0.999).nextState;
    const again = play(st);
    return eq([st.a.types, again.reason, again.lost], [["전기", "격투"], null, "전기"]);
  });
  // ⑩ 정전기 상대 — 타입이 빠진 뒤 판정돼 사용자가 마비된다(R2). 대조: 번개펀치는 전기 타입이 남아 마비 안 됨
  guard("D3-fix63 10a: 정전기 상대(발동 난수) — 전광쌍격 사용자가 마비", () => {
    const r = play(fresh({ b: target("피카츄", "정전기") }), DS, "잠꼬대", 0);
    return eq([r.status, r.lost], ["paralysis", "전기"]);
  });
  guard("D3-fix63 10b: (대조) 번개펀치는 전기 타입이 남아 마비되지 않는다", () => {
    const r = play(fresh({ b: target("피카츄", "정전기") }), "번개펀치", "잠꼬대", 0);
    return eq([r.status, r.lost], [null, null]);
  });
  // ⑪ 전기 흡수 특성 상대 — 상성 0으로 들어와 타입 유지
  guard("D3-fix63 11: 축전·피뢰침 상대 — 타입 유지", () => {
    const a = play(fresh({ b: target("쥬피썬더", "축전") }));
    const b = play(fresh({ b: target("라이츄", "피뢰침") }));
    return eq([a.lost, a.types, b.lost, b.types], [null, ["전기", "격투"], null, ["전기", "격투"]]);
  });
  // ⑫ 순수 전기 사용자 → 무타입
  guard("D3-fix63 12: 순수 전기 사용자 — 무타입([])", () => {
    const r = play(fresh({ a: mon("쥬피썬더", [DS], "축전", null, P0) }));
    return eq([r.lost, r.types], ["전기", []]);
  });
  // ⑬ 상대가 기절해도 잃는다
  guard("D3-fix63 13: 상대가 기절해도 전기 타입 소실", () => {
    const st = fresh(); st.b.currentHp = 1;
    const r = play(st);
    return eq([r.lost, r.types], ["전기", ["격투"]]);
  });
  // ⑭ 전광쌍격이 아닌 기술은 불변
  guard("D3-fix63 14: 10만볼트 — 타입 불변·소실 기록 없음", () => {
    const r = play(fresh(), "10만볼트");
    return eq([r.lost, r.types], [null, ["전기", "격투"]]);
  });
  // ⑮ AI 거울: 전기 타입이 없는 사용자의 전광쌍격은 후보에서 빠진다
  guard("D3-fix63 15: isUsageBlocked — 전기 없으면 막고, 있으면 통과", () => {
    const st = fresh(); const m = data.getMove(DS);
    const withE = uc.isUsageBlocked(st, st.a, m, st.b);
    st.a.types = ["격투"];
    const without = uc.isUsageBlocked(st, st.a, m, st.b);
    return eq([withE, without], [false, true]);
  });
}
