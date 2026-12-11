// 8.3 D3-fix-115 — 부자유친이 대타를 깬 뒤 본체에 닿은 둘째 타에는 부가 효과·도구 효과·강제 교체가 붙는다(Showdown 타마다 spreadMoveHit).
// 설계 `8.3-D3-fix115-부자유친대타부가효과설계.md` §2, 장면은 검수 Q1~Q9(Showdown 965a535 실측). a = 캥카(부자유친), b = 잠만보(느림, 먹다남은음식).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const hasVol = (f, k) => !!f.volatile?.active?.[k];

  // sub: 대타 HP(없으면 대타 없음). r: 난수(0.01이면 확률 부가 효과 발동)
  const run = (move, p = {}) => {
    const A = p.attacker ?? mon("캥카", [move], "부자유친", null, pts());
    const B = mon("잠만보", [p.bMove ?? "명상"], "두꺼운지방", "먹다남은음식", pts());
    const st = battle([A, mon("잠만보", ["칼춤"], "두꺼운지방", null, pts())], [B, mon("에브이", ["칼춤"], "싱크로", null, pts())]);
    if (p.sub) st.b.substituteHp = p.sub;
    st.a.accuracyStages.accuracy = 6;
    let o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => p.r ?? 0.5);
    for (let i = 0; !o.nextState && i < 4; i++) o = rt.resumeTurn(o._ctx, 1);
    return o.nextState;
  };

  eq("D3-fix115 1(Q1): 볼부비부비, 대타 1 — 둘째 타가 마비", run("볼부비부비", { sub: 1 }).b.status?.condition ?? null, "paralysis");
  eq("D3-fix115 2(Q1b·Q1c): 대타 999 — 효과 없음 / 대타 없음 — 마비",
    [run("볼부비부비", { sub: 999 }).b.status?.condition ?? null, run("볼부비부비").b.status?.condition ?? null], [null, "paralysis"]);
  const single = mon("캥카", ["볼부비부비"], "배짱", null, pts());
  eq("D3-fix115 2(Q1d): 부자유친 아님, 대타 1 — 효과 없음(회귀)", run("볼부비부비", { sub: 1, attacker: single }).b.status?.condition ?? null, null);
  eq("D3-fix115 3(Q2·Q2b): 탁쳐서떨구기, 대타 1 — 도구 제거 / 대타 999 — 남음",
    [run("탁쳐서떨구기", { sub: 1 }).b.currentItemId ?? null, run("탁쳐서떨구기", { sub: 999 }).b.currentItemId ?? null], [null, "먹다남은음식"]);
  eq("D3-fix115 4(Q3): 도둑질, 대타 1 — 공격측이 도구 획득", run("도둑질", { sub: 1 }).a.currentItemId ?? null, "먹다남은음식");
  eq("D3-fix115 5(Q4): 속이기, 대타 1 — 풀죽어 칼춤 못 씀", run("속이기", { sub: 1, bMove: "칼춤" }).b.stages.atk, 0);
  eq("D3-fix115 6(Q6): 암석봉인, 대타 1 — 스피드 −1", run("암석봉인", { sub: 1 }).b.stages.spe, -1);
  eq("D3-fix115 7(Q7): 바다회오리, 대타 1 — 속박", hasVol(run("바다회오리", { sub: 1 }).b, "bound"), true);
  eq("D3-fix115 8(Q8·Q8b): 배대뒤치기, 대타 1 / 대타 없음 — 둘 다 강제 교체",
    [run("배대뒤치기", { sub: 1 }).b.slot.pokemonId, run("배대뒤치기").b.slot.pokemonId], ["에브이", "에브이"]);
  const dh = run("더블어택", { sub: 1, attacker: mon("에브이", ["더블어택"], "싱크로", null, pts()) });
  // 연속기는 상대 방향 부가 효과가 없어 이 fix로 바뀌지 않는다 — 구현 전 값(포인트 0 에브이, 먹다남은음식 회복 후 234) 고정. 검수 Q9의 216은 다른 능력치 설정
  eq("D3-fix115 9(Q9): 더블어택(부자유친 아님), 대타 1 — 대타 깬 뒤 본체 타, 결과 불변(fix-84 회귀)", [dh.b.currentHp, dh.b.maxHp, dh.b.substituteHp ?? 0], [234, 235, 0]);
}
