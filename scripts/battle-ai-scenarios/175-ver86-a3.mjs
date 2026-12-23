// 8.6 A3 숨은 상대: 공중날기 등의 준비 턴에 닿는 기술(Showdown Invulnerability 이벤트). 설계 `8.6-A3-숨은상대판정설계.md` §4.
export default async function ({ server, data, state, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const KO = { sky: "공중날기", dig: "구멍파기", dive: "다이빙", ghost: "고스트다이브", solar: "솔라빔" };
  // a: 내 특성·도구·종, b: 상대 특성·도구·종, turns: [내 행동, 상대 행동, opt{ r, first: 내가 선공 }] — 행동은 기술 이름 또는 { sw: n }
  const play = (turns, { a = "두꺼운지방", b = "까칠한피부", ai = null, bi = null, as = "잠만보", bs = "한카리아스" } = {}) => {
    const moves = (i) => [...new Set(turns.map((t) => t[i]).filter((m) => typeof m === "string"))];
    let st = battle(
      [mon(as, moves(0), a, ai, P0), mon("타부자고", ["칼춤"], "황금몸", null, P0)],
      [mon(bs, moves(1), b, bi, P0), mon("타부자고", ["칼춤"], "황금몸", null, P0)],
    );
    const act = (x) => (typeof x === "string" ? { kind: "move", move: M(x) } : { kind: "switch", toIndex: x.sw });
    const logs = [];
    for (const [x, y, o = {}] of turns) {
      st.b.stages.spe = o.first ? -6 : 6;
      const out = rt.runTurn(st, act(x), act(y), () => o.r ?? 0.5);
      st = out.nextState ?? out.partialResult;
      logs.push(out.result);
    }
    const last = logs.at(-1);
    return { st, logs, mine: last.actions.find((z) => z.actor === "a") };
  };
  const guard = (name, want, fn) => {
    try { const got = fn(); check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(name, false, `예외: ${e.message}`); }
  };
  const N = "8.6 A3 ";

  // ① 상대를 겨냥하는 변화기는 빗나간다
  guard(N + "1: 미러타입·역할", [false, "노말", false, "두꺼운지방"], () => {
    const x = play([["미러타입", KO.sky]]), y = play([["역할", KO.sky]]);
    return [x.mine.hit, x.st.a.types.join(), y.mine.hit, y.st.a.effectiveAbilityId];
  });
  guard(N + "2: 울부짖기·날려버리기는 교체시키지 못함", ["한카리아스", "한카리아스"], () =>
    ["울부짖기", "날려버리기"].map((m) => play([[m, KO.sky]]).st.b.slot.pokemonId));
  guard(N + "3: 자기암시·가드스왑 랭크 불변", [0, 0], () => {
    const x = play([["칼춤", "칼춤"], ["자기암시", KO.dig]]), y = play([["철벽", "칼춤"], ["가드스왑", KO.dig]]);
    return [x.st.a.stages.atk - 2, y.st.b.stages.def];
  });
  guard(N + "4: 고스트 저주는 HP를 쓰지 않음", [false, true], () => {
    const { st, mine } = play([["저주", KO.dive]], { as: "팬텀" });
    return [mine.hit, st.a.currentHp === st.a.maxHp];
  });
  guard(N + "5: 록온이 걸리지 않음", [false, false], () => {
    const { st, mine } = play([["록온", KO.ghost]]);
    return [mine.hit, !!st.a.volatile.active.lockOn];
  });
  // ②④ 전체 대상 기술은 숨은 상대만 뺀다
  const berry = { ai: "자뭉열매", bi: "자뭉열매" };
  guard(N + "6: 다과회 — 숨은 상대는 못 먹음", [true, false], () => {
    const { st } = play([["다과회", KO.sky]], berry);
    return [!!st.a.itemConsumed, !!st.b.itemConsumed];
  });
  guard(N + "7: 다과회 — 솔라빔 모으기는 먹음", [true, true], () => {
    const { st } = play([["다과회", KO.solar]], berry);
    return [!!st.a.itemConsumed, !!st.b.itemConsumed];
  });
  const perish = (turns, opts) => {
    const { st } = play(turns, opts);
    return [st.a.perishCount !== undefined, st.b.perishCount !== undefined];
  };
  guard(N + "8: 멸망의노래 — 솔라빔 모으는 상대도 적용", [true, true], () => perish([["멸망의노래", KO.solar]]));
  guard(N + "9: 멸망의노래 — 공중날기 상대 제외", [true, false], () => perish([["멸망의노래", KO.sky]]));
  // ③ 노가드·록온
  guard(N + "10: 노가드 사용자 누르기", true, () => play([["누르기", KO.sky]], { a: "노가드" }).mine.damage > 0);
  guard(N + "11: 노가드 상대에게 누르기", true, () => play([["누르기", KO.sky]], { b: "노가드" }).mine.damage > 0);
  guard(N + "12: 틀깨기도 노가드는 무시하지 않음", true, () => play([["누르기", KO.sky]], { a: "틀깨기", b: "노가드" }).mine.damage > 0);
  guard(N + "13: 록온 다음 턴 누르기", true, () => play([["록온", "칼춤"], ["누르기", KO.sky]]).mine.damage > 0);
  guard(N + "14: 노가드 멸망의노래", [true, true], () => perish([["멸망의노래", KO.sky]], { a: "노가드" }));
  guard(N + "15: 노가드 미러타입", true, () => play([["미러타입", KO.sky]], { a: "노가드" }).mine.hit);
  guard(N + "16: 자기 대상 기술은 그대로", [true, true], () => ["칼춤", "방어"].map((m) => play([[m, KO.sky]]).mine.hit));
  // R1 2배는 짝이 맞는 숨기에만
  const quake = (hide) => play([["지진", hide]], { a: "노가드" }).mine.damage / play([["지진", "칼춤"]], { a: "노가드" }).mine.damage;
  guard(N + "17: 노가드 지진 — 고스트다이브 1배·구멍파기 2배", [1, 2], () => [Math.round(quake(KO.ghost)), Math.round(quake(KO.dig))]);
  guard(N + "18: 노가드 떨어뜨리기 — 구멍파기는 취소 안 됨", [true, true], () => {
    const { st, mine } = play([["떨어뜨리기", KO.dig]], { a: "노가드" });
    return [mine.damage > 0, !!st.b.chargingMoveId];
  });
  guard(N + "19: 떨어뜨리기는 솔라빔 모으기를 끊지 않음", true, () => {
    const { logs } = play([["떨어뜨리기", KO.solar], ["칼춤", KO.solar]]);
    return logs[1].actions.find((z) => z.actor === "b").damage > 0;
  });
  guard(N + "20: 떨어뜨리기는 공중날기를 취소(회귀)", false, () => !!play([["떨어뜨리기", KO.sky]]).st.b.chargingMoveId);
  // R2 록온은 다음 턴 끝까지, 상대 교체 시 해제
  guard(N + "21: 록온 → 마비 → 숨은 상대", 0, () => {
    let st = play([["록온", "칼춤"]]).st;
    st.a.status = { condition: "paralysis", turnsElapsed: 0 };
    st = rt.runTurn(st, { kind: "move", move: M("록온") }, { kind: "move", move: M("칼춤") }, () => 0).nextState;
    st.a.status = { condition: null, turnsElapsed: 0 };
    st.a.remainingPp["누르기"] = 10;
    st.b.stages.spe = 6;
    const out = rt.runTurn(st, { kind: "move", move: M("누르기") }, { kind: "move", move: M(KO.sky) }, () => 0.5);
    return out.result.actions.find((z) => z.actor === "a").damage;
  });
  guard(N + "22: 록온 → 상대 교체 → 스톤에지(빗나갈 난수)", false, () =>
    play([["록온", "칼춤"], ["스톤에지", { sw: 1 }, { r: 0.95 }]]).mine.hit);
  guard(N + "23: 록온 멸망의노래·다과회", [[true, true], [true, true]], () => {
    const p = perish([["록온", "칼춤"], ["멸망의노래", KO.sky]]);
    const { st } = play([["록온", "칼춤"], ["다과회", KO.sky]], berry);
    return [p, [!!st.a.itemConsumed, !!st.b.itemConsumed]];
  });
  // R3 숨은 매직미러
  const bounce = { bs: "에브이", b: "매직미러" };
  guard(N + "24: 노가드 전기자석파 → 숨은 매직미러", [null, "paralysis"], () => {
    const { st } = play([["전기자석파", KO.dig]], { ...bounce, a: "노가드" });
    return [st.a.status.condition, st.b.status.condition];
  });
  guard(N + "25: 스텔스록 → 숨은 매직미러", [false, true], () => {
    const { st } = play([["스텔스록", KO.dig]], bounce);
    return [!!state.sideOf(st, "a").hazards.stealthRock, !!state.sideOf(st, "b").hazards.stealthRock];
  });
  // R4 자폭류
  guard(N + "26: 자폭 — 사용자 노가드는 빗나감·상대 노가드는 적중", [false, true], () =>
    [{ a: "노가드" }, { b: "노가드" }].map((o) => play([["자폭", KO.sky]], o).mine.damage > 0));
  // R5 미래예지 도착 턴
  guard(N + "27: 미래예지 도착 턴에 노가드 상대가 숨음", [true, false], () => {
    const { logs } = play([["미래예지", "칼춤"], ["칼춤", "칼춤"], ["칼춤", KO.sky]], { b: "노가드" });
    const entry = logs.flatMap((l) => l.endOfTurn).find((e) => e.futureSightMoveName);
    return [entry?.damage > 0, !!entry?.futureSightMiss];
  });
}
