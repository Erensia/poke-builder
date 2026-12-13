// 8.3 D3-fix-118 — 부자유친의 상대 방향 부가 효과는 본체에 닿은 타마다 굴린다(Showdown 타마다 secondaries).
// 설계 `8.3-D3-fix118-부자유친부가효과두타굴림설계.md` §5. a = 캥카(부자유친), b = 잠만보(느림).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  // pass: 성공시킬 부가 효과 굴림 번호(1부터). 나머지 난수는 0.999(급소·확률 발동 없음)
  const run = (move, p = {}) => {
    const A = p.attacker ?? mon("캥카", [move], "부자유친", null, pts());
    const B = p.defender ?? mon("잠만보", ["명상"], "두꺼운지방", p.item ?? null, pts());
    const st = battle([A, mon("잠만보", ["칼춤"], "두꺼운지방", null, pts())], [B, mon("잠만보", ["칼춤"], "두꺼운지방", null, pts())]);
    if (p.sub) st.b.substituteHp = p.sub;
    st.a.accuracyStages.accuracy = 6;
    let rolls = 0;
    const random = () => {
      const stack = new Error().stack;
      if (!/applyStatChanges|inflictStatuses|statusCureAndVolatile/.test(stack) || /at inflictVolatile /.test(stack)) return 0.999;
      return (p.pass ?? []).includes(++rolls) ? 0 : 0.999;
    };
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(move) }, { kind: "move", move: B.moves[0] }, random);
    return { a: o.nextState.a, b: o.nextState.b, rolls, act: o.result.actions.find((x) => x.actor === "a" && x.move.id === move) };
  };
  const status = (r) => r.b.status?.condition ?? null;
  const confused = (r) => !!r.b.volatile.active.confusion;

  eq("D3-fix118 1: 누르기 — 1타만 / 2타만 / 둘 다 실패", [[1], [2], []].map((pass) => status(run("누르기", { pass }))), ["paralysis", "paralysis", null]);
  eq("D3-fix118 2(K2): 암석봉인 — 스피드 −2", run("암석봉인").b.stages.spe, -2);
  eq("D3-fix118 3(K3d): 깨물어부수기 두 타 발동 — 방어 −2", run("깨물어부수기", { pass: [1, 2] }).b.stages.def, -2);
  eq("D3-fix118 4: 물기 2타 발동 — 풀죽어 명상 못 씀", run("물기", { pass: [2] }).b.stages.spa, 0);
  eq("D3-fix118 5: 대타 1에 누르기 — 굴림 1회", run("누르기", { sub: 1 }).rolls, 1);
  eq("D3-fix118 6: 부자유친 아닌 캥카 — 굴림 1회", run("누르기", { attacker: mon("캥카", ["누르기"], "배짱", null, pts()) }).rolls, 1);
  eq("D3-fix118 7: 암해머 — 자기 스피드 −1 그대로", run("암해머").a.stages.spe, -1);
  const herb = run("암석봉인", { item: "하양허브" });
  eq("D3-fix118 8(K5): 암석봉인 vs 하양허브 — 스피드 0, 허브 소모", [herb.b.stages.spe, !!herb.b.itemConsumed], [0, true]);
  const mirror = run("암석봉인", { defender: mon("아머까오", ["명상"], "미러아머", null, pts()) });
  eq("D3-fix118 9(R3): 암석봉인 vs 미러아머 — 공격측 −2, 방어측 0", [mirror.a.stages.spe, mirror.b.stages.spe], [-2, 0]);
  const ditto = run("암석봉인", { attacker: mon("메타몽", ["변신"], "괴짜", null, pts()), defender: mon("캥카", ["명상", "암석봉인"], "부자유친", null, pts()) });
  eq("D3-fix118 10(R6): 변신 메타몽의 암석봉인 — 대상 스피드 −2", ditto.b.stages.spe, -2);
  const persim = run("폭발펀치", { item: "시몬열매", pass: [1, 2] });
  eq("D3-fix118 11(D4·R2): 폭발펀치 vs 시몬열매, 두 굴림 — 열매 소모, 혼란 남음", [!!persim.b.itemConsumed, confused(persim), persim.act.reinflictedAfterBerry], [true, true, "confusion"]);
  // 폭발펀치 혼란은 100%라 통과 1회는 대타가 첫 타를 흡수할 때만 나온다
  const once = run("폭발펀치", { item: "시몬열매", sub: 1 });
  eq("D3-fix118 12(D4): 대타 1(본체 1타) — 열매 소모, 혼란 없음", [!!once.b.itemConsumed, confused(once), once.act.reinflictedAfterBerry ?? null], [true, false, null]);
  const lum = run("누르기", { item: "리샘열매", pass: [1, 2] });
  eq("D3-fix118 13(D4·K6): 누르기 두 굴림 vs 리샘열매 — 마비 남음", [!!lum.b.itemConsumed, status(lum), lum.act.reinflictedAfterBerry], [true, "paralysis", "paralysis"]);
}
