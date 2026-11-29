// 8.3 D3-fix-59 (E8-51 f + 검수 R1~R6) 먼저 움직인 상대가 쓰러져 대상이 없을 때, 후공의 "대상 없음" 실패를 행동방해 판정(BeforeMove: 잠듦·혼란·마비·풀죽음, 카운터 갱신)
// 뒤로 옮기고, 그 앞에서 lastMove·구애 고정을 기록한다. 설계 `8.3-D3-fix59-대상없음판정순서설계.md` §4, 검수 `…-검수.md`.
// 공통 장면: p1(a)이 예비1(HP 1)로 교체 → 스텔스록 기절 → 같은 턴 p2(b)의 기술(fix-56과 같다).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const SW = (i) => ({ kind: "switch", toIndex: i });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const scene = ({ bId = "잠만보", bMoves = ["누르기", "방어"], bAb = "두꺼운지방", bItem = null, deadAb = "두꺼운지방", field = null } = {}) => {
    const st = battle([mon("잠만보", ["누르기"]), mon("잠만보", ["누르기"], deadAb), mon("잠만보", ["누르기"])], [mon(bId, bMoves, bAb, bItem), mon("잠만보", ["누르기"])]);
    st.sideA.hazards = { ...st.sideA.hazards, stealthRock: true };
    st.sideA.party[1].currentHp = 1;
    if (field) st.field = field;
    return st;
  };
  const go = (st, bm = "누르기", rnd = () => 0.5) => rt.runTurn(st, SW(1), mv(bm), rnd);
  const bAct = (o) => o.result.actions.find((x) => x.actor === "b");
  const reason = (o) => bAct(o)?.blockedReason ?? null;
  const asleep = (turnsElapsed) => ({ condition: "sleep", turnsElapsed, sleepTurns: 3 });
  const conf = (turnsRemaining) => ({ active: { confusion: { turnsRemaining } } });

  // ① 잠듦: 카운터가 진행되고 "대상 없음"이 아니라 잠듦으로 막힌다
  guard("D3-fix59 1: 잠듦 — sleep으로 막히고 카운터 진행", () => {
    const st = scene(); st.sideB.party[0].status = asleep(1);
    const o = go(st);
    return eq([reason(o), o.nextState.b.status.turnsElapsed], ["status", 2]);
  });
  // ② 잠듦 마지막 턴: 깨어난 뒤 대상 없음, lastMoveId 기록
  guard("D3-fix59 2: 잠듦 마지막 턴 — 깨어난 뒤 대상 없음·lastMoveId 기록", () => {
    const st = scene(); st.sideB.party[0].status = asleep(3);
    const o = go(st);
    return eq([reason(o), o.nextState.b.status.condition ?? null, o.nextState.b.lastMoveId], ["usageCondition", null, "누르기"]);
  });
  // ③ 혼란: 카운터 감소 후 대상 없음
  guard("D3-fix59 3: 혼란 — 카운터 3→2 후 대상 없음", () => {
    const st = scene(); st.sideB.party[0].volatile = conf(3);
    const o = go(st);
    return eq([reason(o), o.nextState.b.volatile.active.confusion?.turnsRemaining, o.nextState.b.lastMoveId], ["usageCondition", 2, "누르기"]);
  });
  // ④ 혼란 자해(난수 낮게): 자해 사유로 막히고 lastMoveId 불변
  guard("D3-fix59 4: 혼란 자해 — 자해로 막히고 lastMoveId 불변", () => {
    const st = scene(); st.sideB.party[0].volatile = conf(3);
    const o = go(st, "누르기", () => 0);
    return eq([reason(o) !== "usageCondition" && reason(o) !== null, o.nextState.b.lastMoveId ?? null], [true, null]);
  });
  // ⑤ 구애스카프: 대상 없음 뒤에도 고정 기록
  guard("D3-fix59 5: 구애스카프 — 대상 없음 뒤에도 choiceLockedMoveId 기록", () => {
    const o = go(scene({ bItem: "구애스카프" }));
    return eq([reason(o), o.nextState.b.choiceLockedMoveId], ["usageCondition", "누르기"]);
  });
  // ⑥ 풀죽음(같은 턴 안): a(빠름, HP 1)가 아이언헤드로 풀죽음을 걸고 까칠한피부 반사로 쓰러진다 → b는 풀죽음으로 막힌다
  guard("D3-fix59 6: 풀죽음 — 같은 턴에 걸린 풀죽음으로 막힌다(대상 없음 아님)", () => {
    const st = battle([mon("드래펄트", ["아이언헤드"]), mon("잠만보", ["누르기"])], [mon("잠만보", ["누르기", "방어"], "까칠한피부"), mon("잠만보", ["누르기"])]);
    st.a.currentHp = 1;
    const o = rt.runTurn(st, mv("아이언헤드"), mv("누르기"), () => 0);
    return eq([reason(o) !== "usageCondition" && reason(o) !== null], [true]);
  });
  // ⑦ 마비: 난수 0 → 마비로 막힘, 0.5 → 대상 없음 + lastMoveId
  guard("D3-fix59 7: 마비 — 난수 0이면 행동불능, 0.5이면 대상 없음·lastMoveId 기록", () => {
    const mk = () => { const st = scene(); st.sideB.party[0].status = { condition: "paralysis", turnsElapsed: 1 }; return st; };
    const lo = go(mk(), "누르기", () => 0), hi = go(mk());
    return eq([reason(lo) !== "usageCondition" && reason(lo) !== null, reason(hi), hi.nextState.b.lastMoveId], [true, "usageCondition", "누르기"]);
  });
  // ⑧ 회귀: 대상이 살아 있으면 상태이상 카운터·기록이 평소대로(잠듦 카운터 진행, 막힘)
  guard("D3-fix59 8: (회귀) 대상이 살아 있는 턴 — 잠듦이 평소대로 막고 대상 없음 사유가 아니다", () => {
    const st = battle([mon("잠만보", ["누르기"]), mon("잠만보", ["누르기"])], [mon("잠만보", ["누르기", "방어"]), mon("잠만보", ["누르기"])]);
    st.sideB.party[0].status = asleep(1);
    const o = rt.runTurn(st, mv("누르기"), mv("누르기"), () => 0.5);
    return eq([reason(o), o.nextState.b.status.turnsElapsed], ["status", 2]);
  });
  // ⑨ 변환자재: 대상 없음이면 타입이 바뀌지 않는다
  guard("D3-fix59 9: 변환자재 + 대상 없음 — 타입 불변", () => {
    const st = scene({ bId: "개굴닌자", bMoves: ["누르기", "방어"], bAb: "변환자재" }); const before = JSON.stringify(st.b.types);
    const o = go(st);
    return eq([reason(o), JSON.stringify(o.nextState.b.types) === before], ["usageCondition", true]);
  });
  // ⑩ 자폭류: 대상 없음이어도 사용자는 기절(fix-56 유지)
  guard("D3-fix59 10: 대폭발 + 대상 없음 — 사용자 기절", () => {
    const o = go(scene({ bMoves: ["대폭발", "방어"] }), "대폭발");
    return eq([reason(o), o.nextState.b.currentHp], ["usageCondition", 0]);
  });
  // ⑪ R1: 쓰러진 대상이 습기 + 잠든 사용자 대폭발 → 잠듦으로 막힘·기절 없음 / 잠든 사용자 아이언롤러(필드 없음) → 잠듦으로 막힘
  guard("D3-fix59 11: (R1) 습기 대상 + 잠든 사용자 대폭발 — 잠듦으로 막히고 기절 없음", () => {
    const st = scene({ bMoves: ["대폭발", "방어"], deadAb: "습기" }); st.sideB.party[0].status = asleep(1); const h0 = st.b.currentHp;
    const o = go(st, "대폭발");
    return eq([reason(o), o.nextState.b.currentHp === h0], ["status", true]);
  });
  guard("D3-fix59 11b: (R1) 잠든 사용자 아이언롤러(필드 없음) — 잠듦으로 막힌다", () => {
    const st = scene({ bMoves: ["아이언롤러", "방어"] }); st.sideB.party[0].status = asleep(1);
    return eq([reason(go(st, "아이언롤러"))], ["status"]);
  });
  // ⑫ R2: 쓰러진 대상의 여왕의위엄·사이코필드는 대상 없음 뒤라 발동하지 않는다
  guard("D3-fix59 12: (R2) 여왕의위엄 대상 + 신속 — usageCondition(특성 차단 아님)", () => eq([reason(go(scene({ bMoves: ["신속", "방어"], deadAb: "여왕의위엄" }), "신속"))], ["usageCondition"]));
  guard("D3-fix59 12b: (R2) 사이코필드 + 전광석화 — usageCondition(필드 차단 아님)", () => eq([reason(go(scene({ bMoves: ["전광석화", "방어"], field: "사이코필드" }), "전광석화"))], ["usageCondition"]));
  // ⑬ R4: 킬가르도(실드폼) 섀도볼 → 대상 없음 + 블레이드폼 전환 로그
  guard("D3-fix59 13: (R4) 킬가르도 섀도볼 — 대상 없음이어도 블레이드폼 전환이 로그에 남는다", () => {
    const o = go(scene({ bId: "킬가르도", bMoves: ["섀도볼", "방어"], bAb: "배틀스위치" }), "섀도볼");
    return eq([reason(o), bAct(o)?.stanceChange?.to], ["usageCondition", "blade"]);
  });
}
