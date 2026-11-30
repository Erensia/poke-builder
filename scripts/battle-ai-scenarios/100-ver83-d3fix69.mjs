// 8.3 D3-fix-69 (E8-65 + 검수 R1·R2) 픽업은 빈손일 때 턴 종료에 상대가 이번 턴 소비한 도구를 줍는다.
// Showdown 965a535: pickup.onResidual(order 28/2) — lastItem && usedItemThisTurn, 풍선 터짐은 lastItem을 남기지 않는다(설계 §1).
// 설계 `8.3-D3-fix69-픽업설계.md` §4(시험 ①~⑮), 검수 `…-검수.md`. R3(주운 도구 즉시 발동)은 범위 밖.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sw = await server.ssrLoadModule("/src/lib/battle/switching.ts");
  const EL = await server.ssrLoadModule("/src/components/turnLog/EndOfTurnLines.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const FILL = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const BERRY = "자뭉열매";
  const DEDE = (item = null, ab = "픽업", moves = ["10만볼트"]) => mon("데덴네", moves, ab, item, P0);
  const SNORLAX = (item, ab = "두꺼운지방", moves = ["잠꼬대"]) => mon("잠만보", moves, ab, item, P0);
  const half = (s) => { s.b.currentHp = Math.floor(s.b.maxHp * 0.51); }; // 51% — 맞으면 반 이하로 내려가 자뭉열매를 먹는다
  const turn = (a, b, ac = mv("10만볼트"), bc = IDLE, { prep, rnd = R(0.5) } = {}) => {
    const st0 = battle([a, FILL()], [b, FILL()]); prep?.(st0);
    const o = rt.runTurn(st0, ac, bc, rnd); const st = o.nextState ?? o.partialResult;
    return { st, o };
  };
  const eot = (r) => r.o.result.endOfTurn ?? [];

  // ① 데덴네(빈손) 10만볼트 → HP 51% 자뭉열매 잠만보가 열매를 먹음 → 턴 말 줍는다
  guard("D3-fix69 1: 상대가 이번 턴 열매를 먹으면 데덴네(픽업)가 줍는다 — 상대 lastConsumedItemId 비움", () => {
    const r = turn(DEDE(), SNORLAX(BERRY), mv("10만볼트"), IDLE, { prep: half });
    return eq([r.st.b.itemConsumed, r.st.a.currentItemId, r.st.b.lastConsumedItemId ?? null], [true, BERRY, null]);
  });
  // ② 이미 도구를 지니면 줍지 않는다
  guard("D3-fix69 2: 데덴네가 이미 도구를 지니면 줍지 않는다", () => {
    const r = turn(DEDE("기합의머리띠"), SNORLAX(BERRY), mv("10만볼트"), IDLE, { prep: half });
    return eq([r.st.b.itemConsumed, r.st.a.currentItemId], [true, "기합의머리띠"]);
  });
  // ③ 과거 턴에 소비한 도구(이번 턴 사용 기록 없음)는 줍지 않는다
  guard("D3-fix69 3: 과거 턴 소비(usedItemThisTurn 꺼짐)는 줍지 않는다", () => {
    const r = turn(DEDE(), SNORLAX(null), IDLE, IDLE, { prep: (s) => { s.b.lastConsumedItemId = BERRY; s.turnNumber = 3; } });
    return eq(r.st.a.currentItemId ?? null, null);
  });
  // ⑤ 풍선 터짐은 줍지 않는다(Showdown: lastItem·usedItemThisTurn 미설정)
  guard("D3-fix69 5: 풍선 터짐은 줍지 않는다", () => {
    const r = turn(DEDE(), SNORLAX("풍선"), mv("아이언테일"));
    return eq([r.st.b.itemConsumed, r.st.a.currentItemId ?? null], [true, null]);
  });
  // ⑥ 던지기로 던진 도구는 줍는다(useItem 경로)
  guard("D3-fix69 6: 상대가 내던지기로 던진 열매를 줍는다", () => {
    const r = turn(DEDE(), SNORLAX(BERRY, "두꺼운지방", ["내던지기"]), IDLE, mv("내던지기"));
    return eq([r.st.b.itemConsumed, r.st.a.currentItemId ?? null], [true, BERRY]);
  });
  // ⑧ 주운 도구는 다음 턴에 효과를 낸다 — 빈손이던 데덴네가 열매를 줍고, HP를 깎아 둔 다음 턴 끝에 먹는다
  guard("D3-fix69 8: 주운 자뭉열매를 데덴네가 이후 턴에 먹는다(도구 효과 적용)", () => {
    const r1 = turn(DEDE(), SNORLAX(BERRY), mv("10만볼트"), IDLE, { prep: half });
    const st = r1.st; st.a.currentHp = Math.floor(st.a.maxHp * 0.4);
    const o2 = rt.runTurn(st, IDLE, IDLE, R(0.5)); const s2 = o2.nextState ?? o2.partialResult;
    return eq([s2.a.itemConsumed, s2.a.currentItemId ?? null], [true, null]);
  });
  // ⑪ 둘 다 픽업 — 소비한 쪽의 도구만 상대가 줍는다
  guard("D3-fix69 11: 둘 다 픽업이면 소비한 쪽의 도구를 상대가 줍고 자기 것은 줍지 않는다", () => {
    const r = turn(DEDE(), mon("데덴네", ["잠꼬대"], "픽업", BERRY, P0), mv("10만볼트"), IDLE, { prep: half });
    return eq([r.st.b.itemConsumed, r.st.a.currentItemId ?? null, r.st.b.currentItemId ?? null], [true, BERRY, null]);
  });
  // ⑫ 로그 서버 렌더
  guard("D3-fix69 12: 로그 — 'N의 픽업! 자뭉열매를 주웠다!'", () => {
    const r = turn(DEDE(), SNORLAX(BERRY), mv("10만볼트"), IDLE, { prep: half });
    const e = eot(r).find((x) => x.pickupItemName);
    if (!e) return "pickupItemName 항목 없음";
    const html = renderToStaticMarkup(React.createElement(EL.EndOfTurnLine, { entry: e, turnName: (k) => (k === "a" ? "데덴네" : "잠만보") }));
    return eq(/픽업/.test(html) && /자뭉열매/.test(html) && /주웠다/.test(html), true);
  });
  // ⑬ 대조군: 정전기 데덴네는 줍지 않는다
  guard("D3-fix69 13: 대조 — 픽업이 아닌 데덴네(정전기)는 줍지 않는다", () => {
    const r = turn(DEDE(null, "정전기"), SNORLAX(BERRY), mv("10만볼트"), IDLE, { prep: half });
    return eq([r.st.b.itemConsumed, r.st.a.currentItemId ?? null], [true, null]);
  });
  // ⑭ R1: 교체로 물러나면 이번 턴 사용 기록을 지운다
  guard("D3-fix69 14(R1): performSwitch로 물러난 포켓몬의 usedItemThisTurn이 지워진다", () => {
    const st = battle([DEDE(), FILL()], [SNORLAX(null), FILL()]);
    const out = st.sideB.party[st.sideB.activeIndex]; out.usedItemThisTurn = true; out.lastConsumedItemId = "탈출버튼";
    sw.performSwitch(st, "b", 1);
    return eq(out.usedItemThisTurn ?? false, false);
  });
  // ⑮ R2: 수확과 픽업이 같은 턴에 겹쳐도 열매가 둘로 늘지 않는다(처리 순서 무관하게 한 쪽만 갖는다)
  guard("D3-fix69 15(R2): 수확 보유 상대의 열매 — 수확 복원과 줍기가 겹쳐도 열매는 하나", () => {
    const r = turn(DEDE(null, "픽업", ["아이언테일"]), mon("한카리아스", ["잠꼬대"], "수확", BERRY, P0), mv("아이언테일"), IDLE, { prep: half, rnd: R(0) });
    const holders = [r.st.a.currentItemId, r.st.b.currentItemId].filter((x) => x === BERRY).length;
    return eq([r.st.b.itemConsumed === true || r.st.b.currentItemId === BERRY, holders], [true, 1]);
  });
}
