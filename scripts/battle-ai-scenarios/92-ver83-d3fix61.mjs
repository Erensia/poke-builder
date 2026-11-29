// 8.3 D3-fix-61 (E8-53 + 검수 R1~R5·N1·N2) 기술의 사용 조건 게이트(아이언롤러 등)는 BeforeMove(잠듦·마비·혼란·풀죽음)를 통과하고 PP를 낸 뒤(TryMove·onTry)에 확인한다.
// 여왕의위엄(TryMove) → 게이트(onTry) → 사이코필드(TryHit) 순서, 깨어 있는 코골기·잠꼬대도 BeforeMove 뒤 실패, 막힌 킬가르도도 폼이 바뀐다(ModifyMove는 TryMove 앞).
// 설계 `8.3-D3-fix61-사용조건게이트순서설계.md` §4, 검수 `…-검수.md`(Showdown 실행 A~F).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const vc = await server.ssrLoadModule("/src/lib/volatileConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const asleep = (turnsElapsed) => ({ condition: "sleep", turnsElapsed, sleepTurns: 3 });
  // a(잠만보 기본, am) vs b(bId, bMoves, bm). b가 움직이는 턴의 b PP(bm)·사유·상태를 본다.
  const turn = ({ aMon, am = "잠꼬대", bId = "잠만보", bAb = "두꺼운지방", bMoves, bm, prep, rnd = () => 0.5 }) => {
    const st = battle([aMon ?? mon("잠만보", ["잠꼬대", "아이언헤드"]), mon("잠만보", ["잠꼬대"])], [mon(bId, bMoves, bAb), mon("잠만보", ["잠꼬대"])]);
    prep?.(st);
    const before = st.b.remainingPp[bm];
    const o = rt.runTurn(st, mv(am), mv(bm), rnd);
    const ns = o.nextState ?? o.partialResult;
    return { before, ppUsed: before - ns.b.remainingPp[bm], act: o.result.actions.find((x) => x.actor === "b"), st: ns };
  };

  // 게이트 10종: [표시, b 기술, b 기술 목록, 준비, a 특성(상대 습기용)]
  const GATES = [
    ["아이언롤러(필드 없음)", "아이언롤러", ["아이언롤러", "방어"], null, "두꺼운지방"],
    ["오로라베일(눈 아님)", "오로라베일", ["오로라베일", "방어"], null, "두꺼운지방"],
    ["비장의무기(다른 기술 미사용)", "비장의무기", ["비장의무기", "방어"], null, "두꺼운지방"],
    ["토해내기(비축 0)", "토해내기", ["토해내기", "방어"], null, "두꺼운지방"],
    ["폴터가이스트(상대 도구 없음)", "폴터가이스트", ["폴터가이스트", "방어"], null, "두꺼운지방"],
    ["기습(상대 변화기)", "기습", ["기습", "방어"], null, "두꺼운지방"],
    ["기선제압(상대 선제기 아님)", "기선제압", ["기선제압", "방어"], null, "두꺼운지방"],
    ["배수의진(이미 걸림)", "배수의진", ["배수의진", "방어"], (st) => { st.b.volatile = vc.inflictVolatile(st.b.volatile, "noRetreat", () => 0.5); }, "두꺼운지방"],
    ["비축하기(3스택)", "비축하기", ["비축하기", "방어"], (st) => { st.b.stockpileCount = 3; }, "두꺼운지방"],
    ["대폭발(상대 습기)", "대폭발", ["대폭발", "방어"], null, "습기"],
  ];
  const aOf = (ab) => mon("잠만보", ["잠꼬대", "아이언헤드"], ab);
  for (const [label, bm, bMoves, prep, aAb] of GATES) {
    // ① 잠듦: 게이트는 평가되지 않는다 — status, 카운터 진행, PP 불변
    guard(`D3-fix61 1: 잠듦 + ${label} — status·카운터 진행·PP 불변`, () => {
      const r = turn({ aMon: aOf(aAb), bMoves, bm, prep: (st) => { prep?.(st); st.b.status = asleep(1); } });
      return eq([r.act?.blockedReason, r.st.b.status.turnsElapsed, r.ppUsed], ["status", 2, 0]);
    });
    // ② 깨어 있음(회귀): 게이트 실패, PP −1
    guard(`D3-fix61 2: (회귀) 깨어 있음 + ${label} — usageCondition·PP −1`, () => {
      const r = turn({ aMon: aOf(aAb), bMoves, bm, prep });
      return eq([r.act?.blockedReason, r.ppUsed], ["usageCondition", 1]);
    });
  }
  // ③ 마비: 난수 0 → status·PP 불변, 난수 0.5 → usageCondition·PP −1
  guard("D3-fix61 3: 마비 + 아이언롤러 — 난수 0 행동불능(PP 불변) / 0.5 게이트 실패(PP −1)", () => {
    const mk = (rnd) => turn({ bMoves: ["아이언롤러", "방어"], bm: "아이언롤러", rnd, prep: (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; } });
    const lo = mk(() => 0), hi = mk(() => 0.5);
    return eq([lo.act?.blockedReason, lo.ppUsed, hi.act?.blockedReason, hi.ppUsed], ["status", 0, "usageCondition", 1]);
  });
  // ④ 혼란: 카운터가 줄고 통과한 뒤 게이트 실패
  guard("D3-fix61 4: 혼란 + 아이언롤러(난수 0.5) — 혼란 카운터 3→2·usageCondition·PP −1", () => {
    const r = turn({ bMoves: ["아이언롤러", "방어"], bm: "아이언롤러", prep: (st) => { st.b.volatile = { active: { confusion: { turnsRemaining: 3 } } }; } });
    return eq([r.st.b.volatile.active.confusion?.turnsRemaining, r.act?.blockedReason, r.ppUsed], [2, "usageCondition", 1]);
  });
  // ⑤ 속이기(기본 gen9 onTry 규칙): 이미 행동한 포켓몬이 잠듦으로 막히면 status·PP 불변, 속이기 창은 소진된 채
  guard("D3-fix61 5: 속이기(첫 턴 아님) + 잠듦 — status·PP 불변·hasActedSinceSwitchIn 유지", () => {
    const r = turn({ bMoves: ["속이기", "방어"], bm: "속이기", prep: (st) => { st.b.hasActedSinceSwitchIn = true; st.b.status = asleep(1); } });
    return eq([r.act?.blockedReason, r.ppUsed, r.st.b.hasActedSinceSwitchIn], ["status", 0, true]);
  });
  // ⑥ 킬가르도(배틀스위치) + 폴터가이스트(상대 도구 없음): 게이트 실패여도 블레이드폼 / 잠듦이면 폼 그대로
  guard("D3-fix61 6: 킬가르도 폴터가이스트(상대 도구 없음) — usageCondition이어도 블레이드폼·PP −1", () => {
    const r = turn({ bId: "킬가르도", bAb: "배틀스위치", bMoves: ["폴터가이스트", "방어"], bm: "폴터가이스트" });
    return eq([r.act?.blockedReason, r.act?.stanceChange?.to, r.ppUsed], ["usageCondition", "blade", 1]);
  });
  guard("D3-fix61 6b: 잠든 킬가르도 폴터가이스트 — status·폼 변화 없음·PP 불변", () => {
    const r = turn({ bId: "킬가르도", bAb: "배틀스위치", bMoves: ["폴터가이스트", "방어"], bm: "폴터가이스트", prep: (st) => { st.b.status = asleep(1); } });
    return eq([r.act?.blockedReason, r.act?.stanceChange?.to ?? null, r.st.b.currentStanceForm ?? "shield", r.ppUsed], ["status", null, "shield", 0]);
  });
  // ⑦ 회귀: 반동 턴
  guard("D3-fix61 7: (회귀) 반동 턴 — recharge·PP 불변", () => {
    const r = turn({ bMoves: ["아이언롤러", "파괴광선"], bm: "아이언롤러", prep: (st) => { st.b.volatile = { active: { recharge: { turnsRemaining: 1 } } }; } });
    return eq([r.act?.blockedReason, r.ppUsed], ["recharge", 0]);
  });
  // ⑨ R1: 사이코필드는 게이트 뒤 — 게이트가 먼저 실패하면 usageCondition, 게이트를 통과한 선제기만 사이코필드에 막힌다
  guard("D3-fix61 9: (R1) 사이코필드 + 기습(상대 변화기) — usageCondition(사이코필드 차단 아님)", () => {
    const r = turn({ bMoves: ["기습", "방어"], bm: "기습", prep: (st) => { st.field = "사이코필드"; } });
    return eq([r.act?.blockedReason, r.ppUsed], ["usageCondition", 1]);
  });
  guard("D3-fix61 9b: 사이코필드 + 기습(상대 공격기, 대조) — psychicFieldPriority", () => {
    const r = turn({ am: "아이언헤드", bMoves: ["기습", "방어"], bm: "기습", prep: (st) => { st.field = "사이코필드"; } });
    return eq([r.act?.blockedReason, r.ppUsed], ["psychicFieldPriority", 1]);
  });
  // ⑩ 여왕의위엄은 게이트 앞
  guard("D3-fix61 10: 여왕의위엄 + 기습(상대 변화기) — queenlyMajesty", () => {
    const r = turn({ aMon: aOf("여왕의위엄"), bMoves: ["기습", "방어"], bm: "기습" });
    return eq([r.act?.blockedReason, r.ppUsed], ["queenlyMajesty", 1]);
  });
  // ⑪ N1: 깨어 있는 코골기도 BeforeMove 뒤에 실패
  guard("D3-fix61 11a: (N1) 깨어 있는 코골기 + 혼란(난수 0.5) — 혼란 카운터 3→2·usageCondition·PP −1", () => {
    const r = turn({ bMoves: ["코골기", "방어"], bm: "코골기", prep: (st) => { st.b.volatile = { active: { confusion: { turnsRemaining: 3 } } }; } });
    return eq([r.st.b.volatile.active.confusion?.turnsRemaining, r.act?.blockedReason, r.ppUsed], [2, "usageCondition", 1]);
  });
  guard("D3-fix61 11b: (N1) 깨어 있는 코골기 + 마비(난수 0) — status·PP 불변", () => {
    const r = turn({ bMoves: ["코골기", "방어"], bm: "코골기", rnd: () => 0, prep: (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; } });
    return eq([r.act?.blockedReason, r.ppUsed], ["status", 0]);
  });
  guard("D3-fix61 11c: (회귀) 잠든 코골기 — 정상 사용(PP −1·카운터 진행)", () => {
    const r = turn({ bMoves: ["코골기", "방어"], bm: "코골기", prep: (st) => { st.b.status = asleep(1); } });
    return eq([r.act?.blockedReason ?? null, r.ppUsed, r.st.b.status.turnsElapsed], [null, 1, 2]);
  });
  // ⑫ 풀죽음 + 아이언롤러: 빠른 a가 아이언헤드(풀죽음, 난수 0)로 b를 막는다
  guard("D3-fix61 12: 풀죽음 + 아이언롤러 — flinch·PP 불변", () => {
    const r = turn({ aMon: mon("드래펄트", ["아이언헤드"]), am: "아이언헤드", bMoves: ["아이언롤러", "방어"], bm: "아이언롤러", rnd: () => 0 });
    return eq([r.act?.blockedReason, r.ppUsed], ["flinch", 0]);
  });
  // ⑬ N2: 여왕의위엄·사이코필드에 막힌 킬가르도도 블레이드폼
  guard("D3-fix61 13a: (N2) 킬가르도 야습 + 여왕의위엄 — queenlyMajesty·블레이드폼", () => {
    const r = turn({ aMon: aOf("여왕의위엄"), bId: "킬가르도", bAb: "배틀스위치", bMoves: ["야습", "방어"], bm: "야습" });
    return eq([r.act?.blockedReason, r.act?.stanceChange?.to], ["queenlyMajesty", "blade"]);
  });
  guard("D3-fix61 13b: (N2) 킬가르도 야습 + 사이코필드 — psychicFieldPriority·블레이드폼", () => {
    const r = turn({ bId: "킬가르도", bAb: "배틀스위치", bMoves: ["야습", "방어"], bm: "야습", prep: (st) => { st.field = "사이코필드"; } });
    return eq([r.act?.blockedReason, r.act?.stanceChange?.to], ["psychicFieldPriority", "blade"]);
  });
}
