// 8.3 D3-fix-112 — 명중 굴림보다 앞선 판정(숨음 → 방어류·방음·방탄·황금몸·옹골참 → 타입·일격기·가루 면역), 싱글 실패 변화기(failsInSingles),
// 뿌리박기·떨어뜨리기 중 전자부유 실패, 풀 매직미러의 가루 반사. 설계 `8.3-D3-fix112-명중보다앞선판정과실패조건설계.md` §5, 장면은 검수 R1~R24·L1(Showdown 965a535 실측).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const sme = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  // a = 기술 쓰는 쪽(기본 잠만보), b = 상대. 난수 0.999(명중 굴림이면 빗나감), 정확도 보정 없음. 난수 호출 수도 센다
  const run = (aMoves, [bn, ba, bMoves], p = {}) => {
    const A = mon(p.a?.[0] ?? "잠만보", aMoves, p.a?.[1] ?? "두꺼운지방", null, pts()), B = mon(bn, bMoves, ba, null, pts());
    const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
    let st = battle([A, spare()], [B, spare()]);
    if (p.asleep) st.a.status = { condition: "sleep", turnsElapsed: 0, sleepTurns: 3 };
    if (p.setup) p.setup(st);
    let calls = 0;
    const rnd = () => { calls++; return p.r ?? 0.999; };
    const acts = [];
    for (const [i, j] of p.plan ?? [[0, 0]]) {
      const o = rt.runTurn(st, { kind: "move", move: A.moves[i] }, { kind: "move", move: B.moves[j] }, rnd);
      st = o.nextState;
      acts.push(o.result.actions.find((x) => x.actor === "a"));
    }
    return { st, act: acts[acts.length - 1], acts, calls };
  };

  // 1. S14: 명중 실패 난수에서도 면역·방어가 먼저 — 굴림을 생략한다
  const venus = run(["수면가루"], ["이상해꽃", "엽록소", ["명상"]]);
  const prot = run(["수면가루"], ["잠만보", "두꺼운지방", ["방어"]]);
  const miss = run(["수면가루"], ["잠만보", "두꺼운지방", ["명상"]]);
  eq("D3-fix112 1: 수면가루 → 이상해꽃 — 가루 면역 표시(빗나감 아님)", [venus.act.hit, venus.act.powderBlockedMoveName ?? null, venus.st.b.status?.condition ?? null], [true, "수면가루", null]);
  eq("D3-fix112 1: 수면가루 → 방어 — 방어로 막힘(빗나감 아님)", [prot.act.hit, prot.act.blockedByProtectMoveName ?? null, prot.st.b.status?.condition ?? null], [true, "방어", null]);
  eq("D3-fix112 1: 수면가루 → 비풀 잠만보 — 빗나감(기준)", miss.act.hit, false);
  eq("D3-fix112 1: 면역·방어는 명중 난수를 쓰지 않는다", [venus.calls < miss.calls, prot.calls <= miss.calls], [true, true]);

  // 2·3. 숨은 상대가 반사·흡수·차단보다 먼저(R13·R14) — 상대가 빨라 먼저 구멍파기
  const r13 = run(["수면가루"], ["나무킹", "심록", ["구멍파기"]]);
  eq("D3-fix112 2(R13): 구멍파기 중인 나무킹에게 수면가루 — 빗나감(숨음)", [r13.act.hit, !!r13.act.evadedByCharge, r13.act.powderBlockedMoveName ?? null], [false, true, null]);
  const r14 = run(["전기자석파"], ["에브이", "매직미러", ["구멍파기"]]);
  eq("D3-fix112 3(R14): 구멍파기 중인 매직미러 에브이에게 전기자석파 — 반사 없이 빗나감", [r14.act.hit, r14.st.a.status?.condition ?? null], [false, null]);

  // 4. 타입·일격기 면역 + 명중 실패 난수 → 면역(hit true, 피해 0)
  const imm = (move, def) => { const r = run([move], def); return [r.act.hit, r.act.damage ?? 0]; };
  eq("D3-fix112 4(R1): 기합구슬 → 팬텀 — 면역", imm("기합구슬", ["팬텀", "저주받은바디", ["명상"]]), [true, 0]);
  eq("D3-fix112 4(R3): 전기자석파 → 한카리아스 — 면역", imm("전기자석파", ["한카리아스", "모래숨기", ["칼춤"]]), [true, 0]);
  const r10 = run(["뿔드릴"], ["바리톱스", "옹골참", ["칼춤"]]);
  eq("D3-fix112 4(R10): 뿔드릴 → 옹골참 — 특성으로 막힘", [r10.act.hit, r10.act.ohkoBlockedByAbilityName ?? null], [true, "옹골참"]);
  eq("D3-fix112 4(R11): 절대영도 → 글레이시아(얼음) — 면역", imm("절대영도", ["글레이시아", "눈숨기", ["명상"]]), [true, 0]);
  eq("D3-fix112 4(R12): 땅가르기 → 리자몽(비행) — 면역", imm("땅가르기", ["리자몽", "맹화", ["칼춤"]]), [true, 0]);

  // 5. 무릎차기 → 고스트: 면역 + 자멸 1/2
  const r2 = run(["무릎차기"], ["팬텀", "저주받은바디", ["명상"]]);
  eq("D3-fix112 5(R2): 무릎차기 → 팬텀 — 면역, 자멸 1/2", [r2.act.hit, r2.st.a.maxHp - r2.st.a.currentHp], [true, Math.floor(r2.st.a.maxHp / 2)]);

  // 6·7. 싱글에서 실패하는 변화기
  for (const m of ["분노가루", "날따름", "순서미루기", "도우미", "아로마미스트"]) {
    const r = run([m], ["잠만보", "두꺼운지방", ["명상"]], { a: ["에브이", "싱크로"] });
    eq(`D3-fix112 6: ${m}(싱글) — 실패, AI 후보 제외`, [r.act.blockedReason ?? null, uc.isUsageBlocked(r.st, r.st.a, data.getMove(m), r.st.b)], ["usageCondition", true]);
  }
  const talk = run(["잠꼬대", "분노가루"], ["잠만보", "두꺼운지방", ["명상"]], { asleep: true });
  eq("D3-fix112 7: 잠든 채 [잠꼬대, 분노가루] — 후보에 남고 불려도 실패", [talk.act.sleepTalkCalledMoveName ?? null, talk.act.blockedReason ?? null], ["분노가루", "usageCondition"]);

  // 8. 뿌리박기·떨어뜨리기 뒤 전자부유 — 엔진·AI 두 곳 모두 실패
  const ingrain = run(["뿌리박기", "전자부유"], ["잠만보", "두꺼운지방", ["명상"]], { a: ["에브이", "싱크로"], plan: [[0, 0], [1, 0]] });
  const afterIngrain = run(["뿌리박기", "전자부유"], ["잠만보", "두꺼운지방", ["명상"]], { a: ["에브이", "싱크로"] }).st; // 뿌리박기만 한 상태
  eq("D3-fix112 8(S7): 뿌리박기 뒤 전자부유 — 실패, AI도 실패로 본다",
    [ingrain.act.magnetRiseFailed ?? null, ingrain.st.a.magnetRiseTurnsRemaining ?? 0, sme.effectMoveFails(afterIngrain, "a", data.getMove("전자부유"))], [true, 0, true]);
  const smack = run(["칼춤", "전자부유"], ["잠만보", "두꺼운지방", ["떨어뜨리기"]], { a: ["리자몽", "맹화"], plan: [[0, 0], [1, 0]], r: 0.5 });
  eq("D3-fix112 8(R18): 떨어뜨리기 맞은 리자몽의 전자부유 — 실패", smack.act.magnetRiseFailed ?? null, true);

  // 9~11. 풀 + 매직미러(가상 조합)의 가루 반사, 매직미러 없는 풀은 그대로 면역
  const l1 = run(["수면가루"], ["이상해꽃", "엽록소", ["명상"]], { r: 0.5 });
  eq("D3-fix112 9(L1): 매직미러 없는 이상해꽃에게 수면가루(명중) — 잠들지 않음", l1.st.b.status?.condition ?? null, null);
  const r22 = run(["수면가루"], ["이상해꽃", "매직미러", ["명상"]], { r: 0.5 });
  eq("D3-fix112 10(R22): 풀+매직미러에게 비풀 사용자의 수면가루 — 반사로 사용자 잠듦, 면역 줄 없음",
    [r22.st.a.status?.condition ?? null, r22.act.powderBlockedMoveName ?? null], ["sleep", null]);
  const r23 = run(["수면가루"], ["이상해꽃", "매직미러", ["명상"]], { a: ["이상해꽃", "엽록소"], r: 0.5 });
  eq("D3-fix112 11(R23): 풀 사용자의 수면가루 — 반사돼도 사용자 면역", [r23.st.a.status?.condition ?? null, r23.st.b.status?.condition ?? null], [null, null]);
}
