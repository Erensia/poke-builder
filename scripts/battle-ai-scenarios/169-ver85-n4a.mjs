// 8.5 N4 PR 1 — 구애머리띠·구애안경·돌격조끼·맹독구슬·화염구슬. 규칙 원본은 설계서/8.5-N4-도구8종설계.md(Showdown bbd68c4f 실행 대조).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const st0 = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const mm = await server.ssrLoadModule("/src/lib/battle/ai/opponentMoveModel.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 N4a " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };

  const m = (id, ability, moves, item = null) => mon(id, moves, ability, item, pts());
  const Z = (moves = ["칼춤"], item = null, ability = "먹보") => m("잠만보", ability, moves, item);
  const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: data.getMove(v) });
  const turn = (st, a, b = "칼춤", r = 0.999) => rt.runTurn(st, act(a), act(b), () => r);
  const lead = (side) => side.party[side.activeIndex];
  const fight = (a, b) => { const st = battle(a, b); st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6; return st; };
  const hpB = (o) => lead(o.nextState.sideB).currentHp;
  // B가 입은 피해(둘 다 잠만보, 최대 난수)
  const dmg = (aItem, move, bItem = null, bAbility = "먹보") => { const st = fight([Z([move], aItem)], [Z(["칼춤"], bItem, bAbility)]); const full = lead(st.sideB).currentHp; return full - hpB(turn(st, move)); };
  const ratio = (x, y) => Math.round((x / y) * 10) / 10;

  // 구애머리띠
  guard("1 구애머리띠: 물리 공격 ×1.5", 1.5, () => ratio(dmg("구애머리띠", "지진"), dmg(null, "지진")));
  guard("2 구애머리띠: 특수기에는 안 붙음", 1, () => ratio(dmg("구애머리띠", "파도타기"), dmg(null, "파도타기")));
  guard("3 구애머리띠: 바디프레스에도 붙음(Showdown은 값을 구한 뒤 분류로 이벤트를 정함)", 1.5, () => ratio(dmg("구애머리띠", "바디프레스"), dmg(null, "바디프레스")));
  guard("4 구애머리띠: 속임수에도 붙음", 1.5, () => ratio(dmg("구애머리띠", "속임수"), dmg(null, "속임수")));
  guard("5 구애머리띠: 처음 쓴 기술로 고정", "지진", () => { const o = turn(fight([Z(["지진", "칼춤"], "구애머리띠")], [Z()]), "지진"); return st0.choiceLockedMoveOf(o.nextState.a, o.nextState); });
  guard("6 구애머리띠: 매직룸이면 고정 안 됨", null, () => { const o = turn(fight([Z(["지진", "칼춤"], "구애머리띠")], [Z()]), "지진"); o.nextState.magicRoomTurnsRemaining = 5; return st0.choiceLockedMoveOf(o.nextState.a, o.nextState); });
  guard("7 구애머리띠: 매직룸이면 배율도 없음", 1, () => { const st = fight([Z(["지진"], "구애머리띠")], [Z()]); st.magicRoomTurnsRemaining = 5; const base = (() => { const s = fight([Z(["지진"])], [Z()]); s.magicRoomTurnsRemaining = 5; return lead(s.sideB).currentHp - hpB(turn(s, "지진")); })(); return ratio(lead(st.sideB).currentHp - hpB(turn(st, "지진")), base); });

  // 구애안경
  guard("8 구애안경: 특수 공격 ×1.5", 1.5, () => ratio(dmg("구애안경", "파도타기"), dmg(null, "파도타기")));
  guard("9 구애안경: 물리기에는 안 붙음", 1, () => ratio(dmg("구애안경", "지진"), dmg(null, "지진")));
  guard("10 구애안경: 사이코쇼크(특수, 물리 방어로 받음) ×1.5", 1.5, () => ratio(dmg("구애안경", "사이코쇼크"), dmg(null, "사이코쇼크")));
  guard("11 구애안경: 처음 쓴 기술로 고정", "파도타기", () => { const o = turn(fight([Z(["파도타기", "칼춤"], "구애안경")], [Z()]), "파도타기"); return st0.choiceLockedMoveOf(o.nextState.a, o.nextState); });

  // 돌격조끼
  guard("12 돌격조끼: 특수기 피해 ÷1.5", 0.7, () => ratio(dmg(null, "파도타기", "돌격조끼"), dmg(null, "파도타기")));
  guard("13 돌격조끼: 물리기는 변화 없음", 1, () => ratio(dmg(null, "지진", "돌격조끼"), dmg(null, "지진")));
  guard("14 돌격조끼: 사이코쇼크(물리 방어로 받음)는 변화 없음", 1, () => ratio(dmg(null, "사이코쇼크", "돌격조끼"), dmg(null, "사이코쇼크")));
  guard("15 돌격조끼: 변화기는 선택지에서 빠진다(AI·확률 모델 공용)", ["지진"], () => {
    const st = fight([Z(["지진", "칼춤"], "돌격조끼")], [Z()]);
    return mm.allowedByVolatiles(st.a, [data.getMove("지진"), data.getMove("칼춤")], st.b).map((x) => x.id);
  });
  guard("16 돌격조끼: 매직룸·서투름이면 제한 없음", [true, true, false], () => {
    const mk = () => fight([Z(["지진", "칼춤"], "돌격조끼")], [Z()]);
    const room = mk(); room.magicRoomTurnsRemaining = 5;
    const klutz = fight([Z(["지진", "칼춤"], "돌격조끼", "서투름")], [Z()]);
    const plain = mk();
    const free = (s) => mm.allowedByVolatiles(s.a, [data.getMove("지진"), data.getMove("칼춤")], s.b).length === 2;
    // 매직룸은 state를 받는 판정(화면·엔진)으로 본다 — AI의 allowedByVolatiles는 state를 안 받는다(구애 잠금과 같은 기존 한계)
    return [!st0.blocksStatusMovesOf(room.a, room), free(klutz), free(plain)];
  });
  guard("17 돌격조끼: 도발과 겹쳐도 한 번만 거른다", ["지진"], () => {
    const st = fight([Z(["지진", "칼춤", "도발"], "돌격조끼")], [Z()]);
    return mm.allowedByVolatiles(st.a, [data.getMove("지진"), data.getMove("칼춤"), data.getMove("도발")], st.b).map((x) => x.id);
  });

  // 맹독구슬
  const eot = (holder, foe = Z(), setup) => { const st = fight([foe], [holder]); setup?.(st); return turn(st, "칼춤"); };
  const condB = (o) => lead(o.nextState.sideB).status.condition;
  guard("18 맹독구슬: 턴 종료에 맹독 + 로그", ["badly-poisoned", true], () => { const o = eot(Z(["칼춤"], "맹독구슬")); return [condB(o), o.result.endOfTurn.some((e) => e.heldItemEffectLine?.includes("맹독구슬 때문에 맹독에 중독됐다"))]; });
  guard("19 맹독구슬: 이미 상태이상이면 그대로", "burn", () => { const o = eot(Z(["칼춤"], "맹독구슬"), Z(), (s) => { s.b.status = { condition: "burn" }; }); return condB(o); });
  guard("20 맹독구슬: 독·강철 타입은 안 걸림", [null, null], () => [condB(eot(m("아보크", "위협", ["칼춤"], "맹독구슬"))), condB(eot(m("레지스틸", "클리어바디", ["칼춤"], "맹독구슬")))]);
  guard("21 맹독구슬: 부식 보유자는 독 타입 자신에게도 걸림", "badly-poisoned", () => condB(eot(m("킬라플로르", "부식", ["칼춤"], "맹독구슬"))));
  guard("22 맹독구슬: 신비의부적 아래서도 걸림", "badly-poisoned", () => condB(eot(Z(["칼춤"], "맹독구슬"), Z(), (s) => { s.sideB.safeguardTurnsRemaining = 5; })));
  guard("23 맹독구슬: 미스트필드(땅)에서는 안 걸리고 비행이면 걸림", [null, "badly-poisoned"], () => {
    const misty = (s) => { s.field = "미스트필드"; s.fieldTurnsRemaining = 5; };
    return [condB(eot(Z(["칼춤"], "맹독구슬"), Z(), misty)), condB(eot(m("리자몽", "맹화", ["칼춤"], "맹독구슬"), Z(), misty))];
  });

  // 화염구슬
  guard("24 화염구슬: 턴 종료에 화상 + 로그", ["burn", true], () => { const o = eot(Z(["칼춤"], "화염구슬")); return [condB(o), o.result.endOfTurn.some((e) => e.heldItemEffectLine?.includes("화염구슬 때문에 화상을 입었다"))]; });
  guard("25 화염구슬: 불꽃 타입·수의베일은 안 걸림", [null, null], () => [condB(eot(m("윈디", "인페르노", ["칼춤"], "화염구슬"))), condB(eot(Z(["칼춤"], "화염구슬", "수의베일")))]);
  guard("26 화염구슬: 풀 타입 + 플라워베일도 걸림(자기 자신이 출처)", "burn", () => condB(eot(m("이상해꽃", "플라워베일", ["칼춤"], "화염구슬"))));
  guard("27 화염구슬: 이미 걸렸으면 한 번만(상태 유지)", "burn", () => { let o = eot(Z(["칼춤"], "화염구슬")); o = turn(o.nextState, "칼춤"); return condB(o); });
  guard("28 구슬: 기절한 상태에서는 안 걸림", null, () => { const st = fight([Z()], [Z(["칼춤"], "맹독구슬")]); st.b.currentHp = 0; return lead(turn(st, "칼춤").nextState.sideB).status.condition; });

  // 내던지기
  guard("29 내던지기: 화염구슬→화상, 맹독구슬→맹독", ["burn", "badly-poisoned"], () => {
    const thrown = (item) => lead(turn(fight([Z(["내던지기"], item)], [Z()]), "내던지기").nextState.sideB).status.condition;
    return [thrown("화염구슬"), thrown("맹독구슬")];
  });

  // 역산 후보
  const ai = await server.ssrLoadModule("/src/lib/attackInference.ts");
  const di = await server.ssrLoadModule("/src/lib/defenseInference.ts");
  guard("30 역산 후보: 공격에 구애머리띠·안경, 방어에 돌격조끼", [true, true, true], () => [
    ai.ATTACK_ITEM_CANDIDATES.some((i) => i.name === "구애머리띠"),
    ai.ATTACK_ITEM_CANDIDATES.some((i) => i.name === "구애안경"),
    di.DEFENSE_ITEM_CANDIDATES.some((i) => i.name === "돌격조끼"),
  ]);
}
