// 8.5 B4 굳건한신념: 쓰는 모든 기술이 상대의 대타출동을 지나간다(스크린·신비의부적은 그대로).
// 기대값은 Showdown bbd68c4f(gen9championsbssregmd) 실측: 능력 포인트 0, 최대 난수, 급소·확률 부가효과 없음.
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const tr = await server.ssrLoadModule("/src/lib/battle/ai/turnRates.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const P0 = pts({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const A = (ability, move) => ["브리두라스", ability, [move, "잠꼬대"]];
  const FOE = (...moves) => ["잠만보", "먹보", ["대타출동", "칼춤", ...moves]];
  const team = ([sp, ab, moves, item]) => [mon(sp, moves, ab, item ?? null, P0), mon("나무킹", ["칼춤"], "먹보", null, P0)];
  // plan: [a 기술, b 기술] 번호, "m0" = 메가진화 + 기술 0. 반환 = [b 본체 HP, b 대타 HP, b 상태이상]
  const run = (a, b, plan) => {
    const As = team(a), Bs = team(b);
    let st = battle(As, Bs);
    for (const [ac, bc] of plan) {
      st.a.accuracyStages.accuracy = 6;
      const act = (c, list) => ({ kind: "move", move: list[0].moves[typeof c === "string" ? +c.slice(1) : c], ...(typeof c === "string" ? { mega: true } : {}) });
      st = rt.runTurn(st, act(ac, As), act(bc, Bs), () => 0.999).nextState;
    }
    return [st.b.currentHp, st.b.substituteHp ?? null, st.b.status.condition ?? null];
  };
  const HIT = [[1, 0], [0, 1]];
  eq("8.5 B4 1: 지진이 대타를 지나 본체에 닿고 대타는 그대로", run(A("굳건한신념", "지진"), FOE(), HIT), [111, 58, null]);
  eq("8.5 B4 2: 전기자석파가 대타 뒤 본체에 걸린다", run(A("굳건한신념", "전기자석파"), FOE(), HIT), [177, 58, "paralysis"]);
  eq("8.5 B4 3: 리플렉터는 그대로 적용된다", run(A("굳건한신념", "지진"), FOE("리플렉터"), [[1, 0], [1, 2], [0, 1]]), [144, 58, null]);
  eq("8.5 B4 4: 지구력은 대타에 막힌다", run(A("지구력", "지진"), FOE(), HIT), [177, null, null]);
  const SK = ["무장조", "옹골참", ["아이언헤드", "잠꼬대"], "무장조나이트"];
  eq("8.5 B4 6: 무장조는 메가진화한 턴부터 대타를 지난다 / 진화 안 하면 대타가 맞음",
    [run(SK, FOE(), [[1, 0], ["m0", 1]]), run(SK, FOE(), [[1, 0], [0, 1]])], [[75, 58, null], [177, null, null]]);
  eq("8.5 B4 7: 신비의부적은 지나가지 못한다", run(A("굳건한신념", "전기자석파"), FOE("신비의부적"), [[1, 0], [1, 2], [0, 1]]), [177, 58, null]);
  const turns = (ability) => {
    const st = battle(team(A(ability, "지진")), team(FOE()));
    const before = tr.turnsToKo(0.3, st.a, st.b, st.b.currentHp);
    st.b.substituteHp = 58;
    return tr.turnsToKo(0.3, st.a, st.b, st.b.currentHp) > before;
  };
  eq("8.5 B4 8: 대타를 깨는 턴은 굳건한신념이면 세지 않고 지구력이면 센다", [turns("굳건한신념"), turns("지구력")], [false, true]);
}
