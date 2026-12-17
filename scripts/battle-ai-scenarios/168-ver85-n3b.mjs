// 8.5 N3 PR 2 — 변색·텍스처·텍스처2·특성 교환·복사 제한. 규칙 원본은 설계서/8.5-N3-신규특성기술설계.md(Showdown bbd68c4f 실행 대조).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 N3b " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };

  const m = (id, ability, moves = ["칼춤"], item = null) => mon(id, moves, ability, item, pts());
  const Z = (moves = ["칼춤"], ability = "먹보") => m("잠만보", ability, moves);
  const K = (moves = ["칼춤"]) => m("켈리몬", "변색", moves);
  const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: data.getMove(v) });
  const turn = (st, a, b = "칼춤", r = 0.999) => rt.runTurn(st, act(a), act(b), () => r);
  const state_struggle = (await server.ssrLoadModule("/src/lib/battle/state.ts")).STRUGGLE_MOVE;
  const lead = (side) => side.party[side.activeIndex];
  const fight = (a, b) => { const st = battle(a, b); st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6; return st; };
  const typesB = (o) => lead(o.nextState.sideB).types;
  const typesA = (o) => lead(o.nextState.sideA).types;

  // 변색
  guard("1 변색: 공격기 타입이 되고 로그에 남는다", [["물"], "물"], () => { const o = turn(fight([Z(["파도타기"])], [K()]), "파도타기"); return [typesB(o), o.result.actions.find((x) => x.colorChange)?.colorChange]; });
  guard("2 변색: 추가 효과(화상)가 먼저, 그 뒤 타입 변경", [["불꽃"], "burn"], () => { const o = turn(fight([Z(["화염방사"])], [K()]), "화염방사", "칼춤", 0.05); return [typesB(o), lead(o.nextState.sideB).status.condition]; });
  guard("3 변색: 변화기·이미 그 타입·발버둥·방어는 미발동", [["노말"], ["노말"], ["노말"], ["노말"]], () => [
    typesB(turn(fight([Z(["전기자석파"])], [K()]), "전기자석파")),
    typesB(turn(fight([Z(["누르기"])], [K()]), "누르기")),
    typesB(rt.runTurn(fight([Z()], [K()]), { kind: "move", move: state_struggle }, act("칼춤"), () => 0.999)),
    typesB(turn(fight([Z(["파도타기"])], [K(["방어"])]), "파도타기", "방어")),
  ]);
  guard("4 변색: 대타만 맞으면 미발동, 연속기가 대타를 깨고 본체를 때리면 발동", [["노말"], ["풀"]], () => {
    const one = fight([Z(["파도타기"])], [K()]); one.b.substituteHp = 500;
    const multi = fight([m("왕큰부리", "스킬링크", ["씨기관총"])], [K()]); multi.b.substituteHp = 1;
    return [typesB(turn(one, "파도타기")), typesB(turn(multi, "씨기관총"))];
  });
  guard("5 변색: 버티기로 피해 0이어도 발동", ["물"], () => { const st = fight([Z(["파도타기"])], [K(["버티기"])]); st.b.currentHp = 1; return typesB(turn(st, "파도타기", "버티기")); });
  guard("6 변색: 덧붙은 타입까지 사라지고 교체하면 원래 타입", [["물"], undefined, ["노말"]], () => {
    const st = fight([Z(["파도타기"])], [K(), Z()]); st.b.types = ["노말", "풀"]; st.b.addedType = "풀";
    const o = turn(st, "파도타기");
    const o2 = turn(o.nextState, "칼춤", 1);
    return [typesB(o), lead(o.nextState.sideB).addedType, o2.nextState.sideB.party[0].types];
  });
  guard("7 변색: 미래예지 지연 타격에도 발동(로그)", [["에스퍼"], "에스퍼"], () => {
    let o = turn(fight([Z(["미래예지", "칼춤"])], [K()]), "미래예지");
    o = turn(o.nextState, "칼춤"); o = turn(o.nextState, "칼춤");
    return [typesB(o), o.result.endOfTurn.find((e) => e.colorChange)?.colorChange];
  });
  guard("8 변색: 그 타격으로 얻어도(떠도는영혼) 발동", [["악"], "변색"], () => {
    const o = turn(fight([K(["탁쳐서떨구기"])], [m("데스판", "떠도는영혼")]), "탁쳐서떨구기");
    return [typesB(o), lead(o.nextState.sideB).effectiveAbilityId];
  });

  // 텍스처
  const P = (moves, ability = "적응력") => m("폴리곤Z", ability, moves);
  const conv = (moves, foe = Z(), b = "칼춤", ab) => turn(fight([P(moves, ab)], [foe]), "텍스처", b);
  guard("9 텍스처: 첫 칸 기술 타입이 되고 로그에 남는다", [["전기"], "전기"], () => { const o = conv(["10만볼트", "텍스처"]); return [typesA(o), o.result.actions.find((x) => x.changedUserType)?.changedUserType]; });
  guard("10 텍스처: 이미 그 타입이면 실패", [["노말"], true], () => { const o = conv(["누르기", "텍스처"]); return [typesA(o), !!o.result.actions.find((x) => x.actor === "a").typeChangeFailed]; });
  guard("11 텍스처: 웨더볼은 비여도 원래 타입(노말) → 실패", ["노말"], () => { const st = fight([P(["웨더볼", "텍스처"])], [Z()]); st.weather = "비"; st.weatherTurnsRemaining = 5; return typesA(turn(st, "텍스처")); });
  guard("12 텍스처: 방어·매직미러·황금몸·악 타입과 무관", [["전기"], ["전기"], ["전기"], ["전기"]], () => [
    typesA(conv(["10만볼트", "텍스처"], Z(["방어"]), "방어")),
    typesA(conv(["10만볼트", "텍스처"], m("에브이", "매직미러"))),
    typesA(conv(["10만볼트", "텍스처"], m("타부자고", "황금몸"))),
    typesA(conv(["10만볼트", "텍스처"], m("블래키", "정신력"), "칼춤", "짓궂은마음")),
  ]);
  guard("13 텍스처: 실패한 다음 턴 분함의발구르기 2배", 2, () => {
    const run = (first) => {
      const o = turn(fight([P(["누르기", "텍스처", "분함의발구르기"])], [Z()]), first);
      const hp = lead(o.nextState.sideB).currentHp;
      return hp - lead(turn(o.nextState, "분함의발구르기").nextState.sideB).currentHp;
    };
    return Math.round(run("텍스처") / run("누르기"));
  });
  guard("14 텍스처: 덧붙은 타입 제거, 교체하면 원래 타입", [["전기"], undefined, ["노말"]], () => {
    const st = fight([P(["10만볼트", "텍스처"]), Z()], [Z()]); st.a.types = ["노말", "풀"]; st.a.addedType = "풀";
    const o = turn(st, "텍스처");
    const o2 = turn(o.nextState, 1);
    return [typesA(o), lead(o.nextState.sideA).addedType, o2.nextState.sideA.party[0].types];
  });

  // 텍스처2 — 반감·무효 타입 중 무작위. 여러 난수의 결과 집합을 비교한다
  const resists = {
    물: ["드래곤", "물", "풀"], 페어리: ["강철", "독", "불꽃"], 에스퍼: ["강철", "악", "에스퍼"],
    풀: ["강철", "독", "드래곤", "벌레", "불꽃", "비행", "풀"], 불꽃: ["드래곤", "물", "바위", "불꽃"],
  };
  const C = (moves = ["칼춤", "텍스처2"], ability = "적응력") => P(moves, ability);
  // prep = 텍스처2를 쓰기 전 턴들 [a, b]. 마지막에 a가 텍스처2를 쓰고 상대는 last를 쓴다
  const set = (foes, prep, { a = C(), last = "칼춤", setup } = {}) => {
    const out = new Set();
    for (let k = 0; k < 20; k++) {
      let st = fight([a], [foes].flat());
      setup?.(st);
      for (const [x, y] of prep) st = turn(st, x, y).nextState;
      const o = turn(st, "텍스처2", last, k / 20 + 0.001);
      const me = o.result.actions.find((q) => q.actor === "a");
      out.add(me.typeChangeFailed ? "실패" : typesA(o)[0]);
    }
    return [...out].sort();
  };
  const Zw = () => Z(["파도타기", "칼춤"]);
  guard("15 텍스처2: 상대가 마지막에 쓴 타입을 반감·무효로 받는 타입", resists.물, () => set(Zw(), [["칼춤", "파도타기"]]));
  guard("16 텍스처2: 페어리스킨은 최종 타입(페어리)", resists.페어리, () => set(m("님피아", "페어리스킨", ["하이퍼보이스", "칼춤"]), [["칼춤", "하이퍼보이스"]]));
  guard("17 텍스처2: 상대가 아직 안 썼거나 교체 직후면 실패", [["실패"], ["실패"]], () => [set(Z(), []), set([Zw(), Z()], [["칼춤", "파도타기"], ["칼춤", 1]])]);
  // 방어는 우선도가 높아 먼저 나가므로 그 턴의 방어(노말)를 본다
  guard("18 텍스처2: 방어·대타는 통과", [["강철", "고스트", "바위"], resists.물], () => [
    set(Z(["파도타기", "방어"]), [["칼춤", "파도타기"]], { last: "방어" }),
    set(Zw(), [["칼춤", "파도타기"]], { setup: (st) => { st.b.substituteHp = 100; } }),
  ]);
  guard("19 텍스처2: 미래예지 예약·솔라빔 준비 턴도 기록", [resists.에스퍼, resists.풀], () => [
    set(Z(["미래예지", "칼춤"]), [["칼춤", "미래예지"]]),
    set(Z(["솔라빔"]), [["칼춤", "솔라빔"]], { last: "솔라빔" }),
  ]);
  guard("20 텍스처2: 황금몸·숨은 상대·짓궂은마음→악은 막히고 매직미러는 반사하지 않는다", [["노말"], ["노말"], ["노말"], true], () => [
    set(m("타부자고", "황금몸", ["섀도볼", "칼춤"]), [["칼춤", "섀도볼"]]),
    set(m("갸라도스", "먹보", ["공중날기"]), [["칼춤", "공중날기"]], { last: "공중날기" }),
    set(m("블래키", "정신력", ["사이코키네시스", "칼춤"]), [["칼춤", "사이코키네시스"]], { a: C(undefined, "짓궂은마음") }),
    !set(m("에브이", "매직미러", ["사이코키네시스", "칼춤"]), [["칼춤", "사이코키네시스"]]).includes("실패"),
  ]);
  guard("21 텍스처2: 발버둥 뒤는 실패", ["실패"], () => {
    const out = new Set();
    for (let k = 0; k < 10; k++) {
      let st = fight([C()], [Zw()]);
      st = turn(st, "칼춤", "파도타기").nextState;
      st = rt.runTurn(st, act("칼춤"), { kind: "move", move: state_struggle }, () => 0.999).nextState;
      const o = turn(st, "텍스처2", "칼춤", k / 10 + 0.001);
      out.add(o.result.actions.find((q) => q.actor === "a").typeChangeFailed ? "실패" : typesA(o)[0]);
    }
    return [...out];
  });
  guard("22 텍스처2: 매직미러가 반사한 기술은 반사한 쪽 타입으로 남는다", resists.불꽃, () =>
    set(Z(["기습", "칼춤"], "매직미러"), [["도깨비불", "기습"]], { a: C(["칼춤", "텍스처2", "도깨비불"]) }));

  // 특성 교환·복사 제한
  const R = [["싸리용", "사령탑"], ["모르페코", "꼬르륵스위치"]];
  const abilitiesAfter = (st, move, b = "칼춤") => { const o = turn(st, move, b); return [lead(o.nextState.sideA).effectiveAbilityId, lead(o.nextState.sideB).effectiveAbilityId]; };
  guard("23 사령탑·꼬르륵스위치: 스킬스왑·동료만들기 원본 불가, 위액은 가능", [["먹보", "사령탑"], ["먹보", "꼬르륵스위치"], ["사령탑", "먹보"], ["먹보", null]], () => [
    ...R.map(([id, ab]) => abilitiesAfter(fight([Z(["스킬스왑"])], [m(id, ab)]), "스킬스왑")),
    abilitiesAfter(fight([m("싸리용", "사령탑", ["동료만들기"])], [Z()]), "동료만들기"),
    abilitiesAfter(fight([Z(["위액"])], [m("싸리용", "사령탑")]), "위액"),
  ]);
  guard("24 꼬르륵스위치·기분파: 역할·트레이스로 복사 불가", [["먹보", "꼬르륵스위치"], ["먹보", "기분파"], ["트레이스", "꼬르륵스위치"]], () => [
    abilitiesAfter(fight([Z(["역할"])], [m("모르페코", "꼬르륵스위치")]), "역할"),
    abilitiesAfter(fight([Z(["역할"])], [m("캐스퐁", "기분파")]), "역할"),
    abilitiesAfter(fight([m("가디안", "트레이스")], [m("모르페코", "꼬르륵스위치")]), "칼춤"),
  ]);
  guard("25 떠도는영혼: 사령탑·꼬르륵스위치와는 바꾸지 않는다", [["사령탑", "떠도는영혼"], ["꼬르륵스위치", "떠도는영혼"]], () =>
    R.map(([id, ab]) => abilitiesAfter(fight([m(id, ab, ["누르기"])], [m("마릴리", "떠도는영혼")]), "누르기")));
}
