// 8.6 A7 불사르기: 쓰면 불꽃 타입이 없어진다.
// 설계 `8.6-A7-불사르기설계.md` §5(13장면은 Showdown `bbd68c4f`와 같은 값, 14~22는 검수 §4).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sm = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const AB = { 윈디: "위협", 블레이범: "맹화", 파라블레이즈: "타오르는불꽃", 빠르모트: "축전", 잠만보: "두꺼운지방", 타오름: "타오르는불꽃", 염무왕: "맹화", 팬텀: "저주받은바디", 부스터: "근성", 루카리오: "정신력", 라우드본: "맹화" };
  const eq = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A7 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A7 ${name}`, false, `예외: ${e.message}`); }
  };
  const SH = { freeze: "frz" };
  const line = ({ st }) => `${st.a.types.join("/") || "-"} ${SH[st.a.status.condition] ?? st.a.status.condition ?? "-"} ${SH[st.b.status.condition] ?? st.b.status.condition ?? "-"}`;
  // turns: [a, b, 난수] — a가 1이면 교체. 벤치는 아머까오(광합성).
  const run = (a, b, turns, { st: ast, bst, at } = {}) => {
    const side = (n, i) => {
      const moves = [...new Set(turns.map((t) => t[i]).filter((x) => x !== 1))];
      return [mon(n === "타오름" ? "잠만보" : n, moves.length ? moves : ["광합성"], AB[n], null, P0), mon("아머까오", ["광합성"], "프레셔", null, P0)];
    };
    let st = battle(side(a, 0), side(b, 1));
    if (ast) st.a.status = { condition: ast, turnsElapsed: 0 };
    if (bst) st.b.status = { condition: bst, turnsElapsed: 0 };
    const log = [];
    turns.forEach(([ma, mb, r = 0.5], i) => {
      if (at && at[0] === i) st.a.status = { condition: at[1], turnsElapsed: 0 };
      const first = st.a.slot.pokemonId === data.getPokemon(a).id;
      const act = ma === 1 ? { kind: "switch", toIndex: first ? 1 : 0 } : { kind: "move", move: M(ma) };
      const out = rt.runTurn(st, act, { kind: "move", move: M(mb) }, () => r);
      st = out.nextState;
      const by = (k) => out.result.actions.find((e) => e.actor === k);
      log.push({ st, a: by("a"), b: by("b"), line: line({ st }) });
    });
    return log;
  };
  const U = "불사르기", H = "광합성", C = "흑안개";

  const rows = [
    ["01 윈디 2회", "윈디", "잠만보", [[U, H], [U, H]], {}, ["- - -", "- - -"]],
    ["02 순수 불꽃은 무타입", "블레이범", "잠만보", [[U, H]], {}, ["- - -"]],
    ["03 방어에 막히면 유지", "윈디", "잠만보", [[U, "방어"]], {}, ["불꽃 - -"]],
    ["04 대타를 때려도 잃음", "윈디", "잠만보", [[H, "대타출동"], [U, H]], {}, ["불꽃 - -", "- - -"]],
    ["05 타오르는불꽃 흡수면 유지", "윈디", "타오름", [[U, H]], {}, ["불꽃 - -"]],
    ["06 숲의저주 뒤", "윈디", "잠만보", [[H, "숲의저주"], [U, H]], {}, ["불꽃/풀 - -", "- - -"]],
    ["07 핼러윈 뒤", "블레이범", "잠만보", [[H, "핼러윈"], [U, H]], {}, ["불꽃/고스트 - -", "- - -"]],
    ["08 복합 타입은 남음", "파라블레이즈", "잠만보", [[U, H]], {}, ["고스트 - -"]],
    ["09 교체하면 복원", "윈디", "잠만보", [[U, H], [1, H], [1, H], [U, H]], {}, ["- - -", "비행/강철 - -", "불꽃 - -", "- - -"]],
    ["10 언 불꽃 타입은 녹음", "윈디", "잠만보", [[U, H]], { st: "freeze" }, ["- - -"]],
    ["11 타입 잃은 뒤 얼면 안 녹음", "윈디", "잠만보", [[U, H], [U, H]], { at: [1, "freeze"] }, ["- - -", "- frz -"]],
    ["12 맞은 쪽 얼음 해동", "윈디", "잠만보", [[U, H]], { bst: "freeze" }, ["- - -"]],
    ["13 전광쌍격 + 숲의저주", "빠르모트", "잠만보", [[H, "숲의저주"], ["전광쌍격", H]], {}, ["전기/격투/풀 - -", "격투 - -"]],
  ];
  for (const [name, a, b, turns, opt, want] of rows) eq(name, want, () => run(a, b, turns, opt).map((t) => t.line));

  // 14~17: 다음 턴 2배 (검수 R1)
  eq("14 윈디 실패 다음 열불내기", 25, () => run("윈디", "잠만보", [[U, C], [U, C], ["열불내기", C]])[2].a.damage);
  eq("15 염무왕 실패 다음 분함의발구르기", 53, () => run("염무왕", "잠만보", [[U, C], [U, C], ["분함의발구르기", C]])[2].a.damage);
  eq("16 흉내쟁이 불사르기 실패 다음 열불내기는 2배 아님", [true, true], () => {
    const fail = run("부스터", "라우드본", [["흉내쟁이", U], ["흉내쟁이", U], ["열불내기", C]]);
    const ok = run("부스터", "라우드본", [["흉내쟁이", U], [H, U], ["열불내기", C]]);
    return [fail[1].a.blockedReason === "usageCondition", fail[2].a.damage > 0 && fail[2].a.damage === ok[2].a.damage];
  });
  eq("17 빗나감 다음 열불내기는 2배 유지", 72, () => run("윈디", "잠만보", [["도깨비불", C, 0.99], ["열불내기", C]])[1].a.damage);

  // 18~20: 미러타입 (검수 R2)
  eq("18 무타입 상대 미러타입은 실패", [["고스트", "독"], true], () => {
    const r = run("윈디", "팬텀", [[U, H], [C, "미러타입"]])[1];
    return [r.st.b.types, !!r.b.typeChangeFailed];
  });
  eq("19 고스트만 남은 상대는 복사", [["고스트"], false], () => {
    const r = run("파라블레이즈", "팬텀", [[U, H], [C, "미러타입"]])[1];
    return [r.st.b.types, !!r.b.typeChangeFailed];
  });
  eq("20 AI: 무타입 상대 미러타입은 실패", true, () => sm.effectMoveFails(run("윈디", "팬텀", [[U, H]])[0].st, "b", M("미러타입")));

  eq("21 루카리오 흉내쟁이 불사르기는 실패", ["usageCondition", ["격투", "강철"]], () => {
    const r = run("루카리오", "라우드본", [["방어", U], ["흉내쟁이", C]])[1];
    return [r.a.blockedReason, r.st.a.types];
  });
  eq("22 타입 잃은 윈디는 화상", "burn", () => run("윈디", "잠만보", [[U, H], [H, "도깨비불"]])[1].st.a.status.condition);

  eq("둘째 사용: 실패·PP 소모·소실 기록", ["불꽃", "usageCondition", 2], () => {
    const log = run("윈디", "잠만보", [[U, H], [U, H]]);
    return [log[0].a.lostTypeAfterUse, log[1].a.blockedReason, data.getMove(U).pp - log[1].st.a.remainingPp[U]];
  });
  eq("AI: 타입 잃은 뒤 불사르기는 사용 불가", true, () => {
    const { st } = run("윈디", "잠만보", [[U, H]])[0];
    return uc.isUsageBlocked(st, st.a, M(U), st.b);
  });
  eq("무타입 상대의 상성은 등배", 1, () => run("블레이범", "잠만보", [[U, H], [H, "파도타기"]])[1].b.typeEffectiveness);
}
