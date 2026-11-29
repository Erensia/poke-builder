// 8.3 D3-fix-62 (E8-54 + 검수 R1~R4) 같은 턴에 건 트집은 상대의 이번 행동을 막지 않는다. Showdown 트집은 선택 단계(onDisableMove)에서만 직전 기술을 막고 onBeforeMove가 없다.
// 턴 시작에 이미 걸려 있던 트집만 그 턴에 막는다(tormentedAtTurnStart 스냅샷). 도발·사슬묶기 등은 BeforeMove라 같은 턴에도 막는다(회귀).
// 설계 `8.3-D3-fix62-트집타이밍설계.md` §4, 검수 `…-검수.md`(Showdown S1·S2).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const SW = (i) => ({ kind: "switch", toIndex: i });
  const rnd = () => 0.5;
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const PP = "누르기";
  // a(빠름 드래펄트)가 am, b(잠만보)가 bm. 한 턴 실행 후 b의 PP 사용량·사유를 돌려준다. 다음 턴을 이어 가려면 st를 넘긴다.
  const fresh = ({ aMoves = ["트집", "잠꼬대"], bMoves = [PP, "방어"] } = {}) => battle([mon("드래펄트", aMoves), mon("잠만보", ["잠꼬대"])], [mon("잠만보", bMoves), mon("잠만보", ["잠꼬대"])]);
  const play = (st, ac, bc) => {
    const before = st.b.remainingPp[bc.kind === "move" ? bc.move.id : "누르기"];
    const o = rt.runTurn(st, ac, bc, rnd);
    const ns = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "b");
    return { st: ns, reason: act?.blockedReason ?? null, kind: act?.moveRestrictionKind ?? null, used: before - ns.b.remainingPp[bc.kind === "move" ? bc.move.id : "누르기"] };
  };
  const withLast = (st) => { st.b.lastMoveId = PP; return st; };

  // ① 같은 턴 트집 + b가 직전 기술 반복 → 사용됨(PP −1), torment 휘발 생김, lastMoveId 그대로
  guard("D3-fix62 1: 같은 턴 트집 — 이미 고른 직전 기술은 그대로 나간다(PP −1)·torment 걸림", () => {
    const r = play(withLast(fresh()), mv("트집"), mv(PP));
    return eq([r.reason, r.used, !!r.st.b.volatile.active.torment, r.st.b.lastMoveId], [null, 1, true, PP]);
  });
  // ② 다음 턴 같은 기술 → 막힘·PP 불변 / ③ 다른 기술 → 사용
  guard("D3-fix62 2: 다음 턴 같은 기술 — moveRestricted/torment·PP 불변", () => {
    const t1 = play(withLast(fresh()), mv("트집"), mv(PP));
    const t2 = play(t1.st, mv("잠꼬대"), mv(PP));
    return eq([t2.reason, t2.kind, t2.used], ["moveRestricted", "torment", 0]);
  });
  guard("D3-fix62 3: 다음 턴 다른 기술 — 사용(PP −1)", () => {
    const t1 = play(withLast(fresh()), mv("트집"), mv(PP));
    const t2 = play(t1.st, mv("잠꼬대"), mv("방어"));
    return eq([t2.reason, t2.used], [null, 1]);
  });
  // ④ 트집이 걸린 채 시작한 턴 → 막힘(회귀)
  guard("D3-fix62 4: (회귀) 트집이 걸린 채 시작한 턴 — 같은 기술은 막힌다", () => {
    const st = withLast(fresh()); st.b.volatile = { active: { torment: {} } };
    const r = play(st, mv("잠꼬대"), mv(PP));
    return eq([r.reason, r.kind, r.used], ["moveRestricted", "torment", 0]);
  });
  // ⑤ 도발·사슬묶기는 같은 턴에도 막는다(Showdown도 BeforeMove)
  guard("D3-fix62 5a: (회귀) 같은 턴 도발 — b의 변화기(칼춤)가 막힌다", () => {
    const r = play(fresh({ aMoves: ["도발", "잠꼬대"], bMoves: [PP, "칼춤"] }), mv("도발"), mv("칼춤"));
    return eq([r.reason, r.kind], ["moveRestricted", "taunt"]);
  });
  guard("D3-fix62 5b: (회귀) 같은 턴 사슬묶기 — b가 직전에 쓴 기술이 막힌다", () => {
    const r = play(withLast(fresh({ aMoves: ["사슬묶기", "잠꼬대"] })), mv("사슬묶기"), mv(PP));
    return eq([r.reason, r.kind], ["moveRestricted", "disable"]);
  });
  // ⑦ 트집이 걸린 포켓몬이 교체로 물러났다가 돌아오면 같은 기술을 쓸 수 있다(휘발·lastMoveId 초기화)
  guard("D3-fix62 7: 교체로 물러났다 돌아오면 — 같은 기술 사용 가능", () => {
    let st = play(withLast(fresh()), mv("트집"), mv(PP)).st;
    st = rt.runTurn(st, mv("잠꼬대"), SW(1), rnd).nextState;
    st = rt.runTurn(st, mv("잠꼬대"), SW(0), rnd).nextState;
    const r = play(st, mv("잠꼬대"), mv(PP));
    return eq([r.reason, r.used], [null, 1]);
  });
  // ⑧ 느린 쪽이 건 트집: 그 턴에 먼저 쓴 기술도 다음 턴에는 막힌다(스냅샷은 "턴 시작에 걸려 있었는지")
  guard("D3-fix62 8: 느린 쪽이 건 트집 — 그 턴은 사용, 다음 턴 같은 기술은 막힘", () => {
    const st = battle([mon("잠만보", ["트집", "잠꼬대"]), mon("잠만보", ["잠꼬대"])], [mon("드래펄트", ["아이언헤드", "방어"]), mon("잠만보", ["잠꼬대"])]);
    const pp0 = st.b.remainingPp["아이언헤드"];
    const o1 = rt.runTurn(st, mv("트집"), mv("아이언헤드"), rnd);
    const act1 = o1.result.actions.find((x) => x.actor === "b");
    const o2 = rt.runTurn(o1.nextState, mv("잠꼬대"), mv("아이언헤드"), rnd);
    const act2 = o2.result.actions.find((x) => x.actor === "b");
    return eq([act1?.blockedReason ?? null, pp0 - o1.nextState.b.remainingPp["아이언헤드"], act2?.blockedReason ?? null, act2?.moveRestrictionKind ?? null], [null, 1, "moveRestricted", "torment"]);
  });
}
