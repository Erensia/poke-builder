// 8.5 N4 PR 2 — 약점보험·흉내허브·주눅구슬 + 주눅 특성 공격 -6. 규칙 원본은 설계서/8.5-N4-도구8종설계.md(Showdown bbd68c4f 실행 대조).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 N4b " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };

  const m = (id, ability, moves, item = null) => mon(id, moves, ability, item, pts());
  const Z = (moves = ["방어"], item = null, ability = "먹보") => m("잠만보", ability, moves, item);
  const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: data.getMove(v) });
  const turn = (st, a, b = "방어", r = 0.999) => rt.runTurn(st, act(a), act(b), () => r);
  const fight = (a, b) => { const st = battle(a, b); st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6; return st; };
  const A = (o) => o.nextState.a;
  const B = (o) => o.nextState.b;
  const pick = (f, ...keys) => keys.map((k) => f.stages[k]);

  // ── 약점보험 ──
  const wp = (foeMove, holder = Z(["도발"], "약점보험"), setup) => { const st = fight([m("잠만보", "먹보", [foeMove, "방어"])], [holder]); setup?.(st); return turn(st, foeMove, "도발"); };
  guard("1 약점보험: 굉장한 공격 → 공격·특공 +2, 소비", [2, 2, null], () => { const o = wp("인파이트"); return [...pick(B(o), "atk", "spa"), B(o).currentItemId]; });
  guard("2 약점보험: 보통·반감은 안 걸림", [0, "약점보험"], () => { const o = wp("지진"); return [B(o).stages.atk, B(o).currentItemId]; });
  guard("3 약점보험: 고정 피해(지구던지기·목숨걸기)는 제외", [0, 0], () => [B(wp("지구던지기")).stages.atk, B(wp("목숨걸기")).stages.atk]);
  guard("4 약점보험: 카운터로 되돌려 받은 피해도 제외", 0, () => {
    const st = fight([m("잠만보", "먹보", ["인파이트"], "약점보험")], [m("잠만보", "먹보", ["카운터"])]);
    return A(turn(st, "인파이트", "카운터")).stages.atk;
  });
  guard("5 약점보험: 대타가 맞으면 안 걸림, 쓰러지면 안 걸림", [0, 0], () => {
    const sub = (() => { const o = wp("인파이트", undefined, (s) => { s.b.substituteHp = 500; }); return B(o).stages.atk; })();
    const ko = (() => { const o = wp("인파이트", undefined, (s) => { s.b.currentHp = 1; }); return B(o).stages.atk; })();
    return [sub, ko];
  });
  guard("6 약점보험: 다단히트는 첫 굉장한 타에 소비, 1회만", [2, null], () => {
    const st = fight([m("왕큰부리", "스킬링크", ["씨기관총"])], [m("거북왕", "급류", ["도발"], "약점보험")]);
    const o = turn(st, "씨기관총", "도발"); return [B(o).stages.atk, B(o).currentItemId];
  });
  guard("7 약점보험: 심술꾸러기는 -2·-2", [-2, -2], () => pick(B(wp("인파이트", Z(["도발"], "약점보험", "심술꾸러기"))), "atk", "spa"));
  guard("8 약점보험: 이미 +6이어도 소비", [6, null], () => { const o = wp("인파이트", undefined, (s) => { s.b.stages.atk = 6; s.b.stages.spa = 6; }); return [B(o).stages.atk, B(o).currentItemId]; });
  guard("9 약점보험: 서투름·매직룸이면 안 걸림", [0, 0], () => [
    B(wp("인파이트", Z(["도발"], "약점보험", "서투름"))).stages.atk,
    B(wp("인파이트", undefined, (s) => { s.magicRoomTurnsRemaining = 5; })).stages.atk,
  ]);
  guard("10 약점보험: 버티기로 피해 0이어도 발동", [2], () => { const st = fight([m("잠만보", "먹보", ["인파이트"])], [Z(["버티기"], "약점보험")]); st.b.currentHp = 1; return [B(turn(st, "인파이트", "버티기")).stages.atk]; });
  guard("11 약점보험: 미래예지 지연 타격으로도 발동", 2, () => {
    const st = fight([m("잠만보", "먹보", ["미래예지", "방어"])], [m("아보크", "위협", ["방어"], "약점보험")]);
    let o = turn(st, "미래예지"); o = turn(o.nextState, "방어"); o = turn(o.nextState, "방어");
    return B(o).stages.atk;
  });

  // ── 흉내허브 ──
  const herb = (aMon, aMove, bMove = "방어", bMon = Z([bMove], "흉내허브"), setup) => { const st = fight([aMon], [bMon]); setup?.(st); return turn(st, aMove, bMove); };
  guard("12 흉내허브: 상대 칼춤 → 행동 뒤 복사·소비", [2, null], () => { const o = herb(Z(["칼춤"]), "칼춤"); return [B(o).stages.atk, B(o).currentItemId]; });
  guard("13 흉내허브: 상대 등장 다운로드 → 등장 뒤 복사(상대 방어 < 특방이라 공격 +1)", 1, () => {
    const st = fight([Z(["방어"]), m("폴리곤Z", "다운로드", ["방어"])], [Z(["방어"], "흉내허브")]);
    return B(turn(st, 1, "방어")).stages.atk;
  });
  guard("14 흉내허브: 상대 약점보험 발동도 복사", [2, 2], () => {
    const st = fight([Z(["도발"], "약점보험")], [m("잠만보", "먹보", ["인파이트"], "흉내허브")]);
    return pick(B(turn(st, "도발", "인파이트")), "atk", "spa");
  });
  guard("15 흉내허브: 상대 편승이 복사한 상승은 안 셈(소비 안 됨)", [2, "흉내허브"], () => {
    const st = fight([m("잠만보", "먹보", ["칼춤"], "흉내허브")], [m("잠만보", "편승", ["방어"])]);
    const o = turn(st, "칼춤", "방어"); return [A(o).stages.atk, A(o).currentItemId];
  });
  guard("16 흉내허브: 상대의 하락·이미 +6은 안 셈(소비 안 됨)", ["흉내허브", "흉내허브"], () => [
    A(turn(fight([Z(["도발"], "흉내허브")], [m("잠만보", "먹보", ["인파이트"])]), "도발", "인파이트")).currentItemId,
    B(herb(Z(["칼춤"]), "칼춤", "방어", Z(["방어"], "흉내허브"), (s) => { s.a.stages.atk = 6; })).currentItemId,
  ]);
  guard("17 흉내허브: 턴 종료 가속 상승도 복사", 1, () => B(herb(m("잠만보", "가속", ["방어"]), "방어")).stages.spe);
  guard("18 흉내허브: 서투름이면 안 씀·심술꾸러기면 반대 방향", [0, -2], () => [
    B(herb(Z(["칼춤"]), "칼춤", "방어", Z(["방어"], "흉내허브", "서투름"))).stages.atk,
    B(herb(Z(["칼춤"]), "칼춤", "방어", Z(["방어"], "흉내허브", "심술꾸러기"))).stages.atk,
  ]);
  guard("19 흉내허브: 흑안개로 되돌린 것은 안 셈", [2, "흉내허브"], () => {
    const o = herb(Z(["흑안개"]), "흑안개", "방어", Z(["방어"], "흉내허브"), (s) => { s.a.stages.atk = -2; });
    return [B(o).stages.atk + 2, B(o).currentItemId];
  });
  guard("20 흉내허브: 자기암시로 복사한 것은 안 셈", ["흉내허브", 2], () => {
    const st = fight([Z(["자기암시"])], [Z(["방어"], "흉내허브")]); st.b.stages.atk = 2;
    const o = turn(st, "자기암시", "방어"); return [B(o).currentItemId, B(o).stages.atk];
  });
  guard("21 흉내허브: 위협 → 상대 오기 +2를 복사(공격 +2)", 2, () => {
    const st = fight([Z(["방어"]), m("잠만보", "위협", ["방어"], "흉내허브")], [m("잠만보", "오기", ["방어"])]);
    return A(turn(st, 1, "방어")).stages.atk;
  });
  guard("22 흉내허브: 니트로차지 → 미끈미끈 스피드 +1 복사", 1, () => B(herb(Z(["니트로차지"]), "니트로차지", "도발", m("잠만보", "미끈미끈", ["도발"], "흉내허브"))).stages.spe);
  guard("23 흉내허브: 작아지기 회피 +2 복사", 2, () => B(herb(Z(["작아지기"]), "작아지기")).accuracyStages.evasion);
  guard("24 흉내허브: 껍질깨기 + 하양허브여도 복사(공격 +2)", 2, () => B(herb(Z(["껍질깨기"], "하양허브"), "껍질깨기")).stages.atk);

  // ── 주눅구슬 ──
  const orb = (bMon, setup) => { const st = fight([Z(["방어"]), m("잠만보", "위협", ["방어"])], [bMon]); setup?.(st); return turn(st, 1, "방어"); };
  const O = (ability = "먹보", item = "주눅구슬") => m("잠만보", ability, ["방어"], item);
  guard("25 주눅구슬: 위협 → 스피드 +1, 소비", [1, null], () => { const o = orb(O()); return [B(o).stages.spe, B(o).currentItemId]; });
  guard("26 주눅구슬: 공격 -6이면 안 됨(막는 특성이어도)", [0, 0], () => [B(orb(O(), (s) => { s.b.stages.atk = -6; })).stages.spe, B(orb(O("정신력"), (s) => { s.b.stages.atk = -6; })).stages.spe]);
  guard("27 주눅구슬: 스피드 +6이면 안 됨", "주눅구슬", () => B(orb(O(), (s) => { s.b.stages.spe = 6; })).currentItemId);
  guard("28 주눅구슬: 정신력·미러아머가 막거나 되받아도 발동", [1, 1], () => [B(orb(O("정신력"))).stages.spe, B(orb(O("미러아머"))).stages.spe]);
  guard("29 주눅구슬: 대타면 안 됨, 심술꾸러기 + 공격 +6이면 안 됨", [0, 0], () => [B(orb(O(), (s) => { s.b.substituteHp = 100; })).stages.spe, B(orb(O("심술꾸러기"), (s) => { s.b.stages.atk = 6; })).stages.spe]);
  guard("30 주눅 특성 + 구슬: 위협 한 번에 스피드 +2", 2, () => B(orb(O("주눅"))).stages.spe);
  guard("31 주눅 특성: 공격이 이미 -6이면 발동 안 함(Showdown rattled는 boost.atk가 있을 때만)", [0, 1], () => [B(orb(O("주눅", null), (s) => { s.b.stages.atk = -6; })).stages.spe, B(orb(O("주눅", null))).stages.spe]);
}
