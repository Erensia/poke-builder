// fix-59 검수 엔진 프로브 — fix-56 시험과 같은 장면(a 예비1(HP 1) 교체 → 스텔스록 기절 → 같은 턴 b 행동).
// 기대값 = Showdown 965a535 실측(fix59-review-run.cjs·설계서 §1).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const SW = (i) => ({ kind: "switch", toIndex: i });
  const R = (v) => () => v;
  const scene = ({ bId = "잠만보", bMoves, bAb = "두꺼운지방", bItem = null, spareAb = "두꺼운지방" } = {}) => {
    const st = battle([mon("잠만보", ["누르기"]), mon("잠만보", ["누르기"], spareAb), mon("잠만보", ["누르기"])], [mon(bId, bMoves, bAb, bItem), mon("잠만보", ["누르기"])]);
    st.sideA.hazards = { ...st.sideA.hazards, stealthRock: true };
    st.sideA.party[1].currentHp = 1;
    return st;
  };
  const go = (st, bm, r = R(0.5)) => rt.runTurn(st, SW(1), mv(bm), r);
  const bAct = (o) => o.result.actions.find((x) => x.actor === "b");
  const probe = (name, want, fn) => { try { const got = fn(); const ok = JSON.stringify(got) === JSON.stringify(want); check(name, ok, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); } catch (e) { check(name, false, "예외 " + e.message); } };
  const sleep = (st) => { st.b.status = { condition: "sleep", turnsElapsed: 0, sleepTurns: 3 }; return st; };

  probe("P1 여왕의위엄(쓰러진 대상) + 신속 → usageCondition", ["usageCondition"], () => [bAct(go(scene({ bMoves: ["신속", "방어"], spareAb: "여왕의위엄" }), "신속"))?.blockedReason]);
  probe("P2 사이코필드 + 전광석화 → usageCondition", ["usageCondition"], () => { const st = scene({ bMoves: ["전광석화", "방어"] }); st.field = "사이코필드"; st.fieldTurnsRemaining = 5; return [bAct(go(st, "전광석화"))?.blockedReason]; });
  probe("P3 습기(쓰러진 대상) + 대폭발 → 사용자 기절(fix-56 7b)", ["usageCondition", 0], () => { const o = go(scene({ bMoves: ["대폭발", "방어"], spareAb: "습기" }), "대폭발"); return [bAct(o)?.blockedReason, o.nextState.b.currentHp]; });
  probe("P4 습기(쓰러진 대상) + 잠든 사용자 대폭발 → 잠듦으로 막힘, 기절 없음", ["status", true], () => { const o = go(sleep(scene({ bMoves: ["대폭발", "방어"], spareAb: "습기" })), "대폭발"); return [bAct(o)?.blockedReason, o.nextState.b.currentHp > 0]; });
  probe("P5 아이언롤러(필드 없음) + 잠듦 → 잠듦으로 막힘", ["status"], () => [bAct(go(sleep(scene({ bMoves: ["아이언롤러", "방어"] })), "아이언롤러"))?.blockedReason]);
  probe("P6 잠듦(3) → 잠듦으로 막힘·카운터 진행", ["status", 1], () => { const o = go(sleep(scene({ bMoves: ["누르기", "방어"] })), "누르기"); return [bAct(o)?.blockedReason, o.nextState.b.status.turnsElapsed]; });
  probe("P7 구애스카프 → 대상 없음 + 고정", ["usageCondition", "누르기", "누르기"], () => { const o = go(scene({ bMoves: ["누르기", "방어"], bItem: "구애스카프" }), "누르기"); return [bAct(o)?.blockedReason, o.nextState.b.choiceLockedMoveId ?? null, o.nextState.b.lastMoveId ?? null]; });
  probe("P8 배틀스위치 섀도볼 → 블레이드폼", ["usageCondition", "blade"], () => { const o = go(scene({ bId: "킬가르도", bMoves: ["섀도볼", "킹실드"], bAb: "배틀스위치" }), "섀도볼"); return [bAct(o)?.blockedReason, o.nextState.b.currentStanceForm ?? null]; });
  probe("P9 변환자재 누르기 → 타입 불변", ["usageCondition", false], () => { const st = scene({ bId: "개굴닌자", bMoves: ["누르기", "방어"], bAb: "변환자재" }); const t0 = JSON.stringify(st.b.types); const o = go(st, "누르기"); return [bAct(o)?.blockedReason, JSON.stringify(o.nextState.b.types) !== t0]; });
  probe("P10 혼란(4) → 카운터 감소 후 대상 없음", ["usageCondition", 3], () => { const st = scene({ bMoves: ["누르기", "방어"] }); st.b.volatile = { active: { confusion: { turnsRemaining: 4 } } }; const o = go(st, "누르기", R(0.9)); return [bAct(o)?.blockedReason, o.nextState.b.volatile.active.confusion?.turnsRemaining ?? null]; });
}
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const scene = () => { const st = battle([mon("잠만보", ["누르기"]), mon("잠만보", ["누르기"]), mon("잠만보", ["누르기"])], [mon("잠만보", ["누르기", "방어"]), mon("잠만보", ["누르기"])]); st.sideA.hazards = { ...st.sideA.hazards, stealthRock: true }; st.sideA.party[1].currentHp = 1; return st; };
  const run = (name, prep, r) => { const st = scene(); prep(st); const last0 = st.b.lastMoveId; const o = rt.runTurn(st, { kind: "switch", toIndex: 1 }, mv("누르기"), () => r); const b = o.result.actions.find((x) => x.actor === "b"); check(name, true, `reason ${b?.blockedReason} lastMoveId ${o.nextState.b.lastMoveId ?? "-"}(전 ${last0 ?? "-"}) flinch ${!!o.nextState.b.volatile.active.flinch} selfDmg ${b?.selfDamage}`); };
  run("풀죽음", (st) => { st.b.volatile = { active: { flinch: { turnsRemaining: 1 } } }; }, 0.5);
  run("마비 rnd 0", (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; }, 0);
  run("마비 rnd 0.5", (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; }, 0.5);
  run("혼란 자해 rnd 0.1", (st) => { st.b.volatile = { active: { confusion: { turnsRemaining: 4 } } }; }, 0.1);
}
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  for (const m of ["기습", "아이언롤러", "폴터가이스트"]) {
    const st = battle([mon("드래펄트", ["누르기"])], [mon("잠만보", [m, "방어"])]);
    st.b.status = { condition: "sleep", turnsElapsed: 0, sleepTurns: 3 };
    const o = rt.runTurn(st, mv("누르기"), mv(m), () => 0.5);
    const b = o.result.actions.find((x) => x.actor === "b");
    check(`살아 있는 대상 + 잠듦 + ${m}`, b?.blockedReason === "status", `reason ${b?.blockedReason} turnsElapsed ${o.nextState.b.status.turnsElapsed}`);
  }
}
