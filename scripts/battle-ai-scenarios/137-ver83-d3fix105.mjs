// 8.3 D3-fix-105 — 매직미러로 반사한 막말내뱉기는 반사한 쪽이 교체한다.
// 설계 `8.3-D3-fix105-반사막말교체설계.md` §2. a = 막말내뱉기 쪽, b = 매직미러 쪽(에브이 빠름 / 브리무음 느림). 예비는 잠만보.
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const run = (p = {}) => {
    const A = mon(p.a?.[0] ?? "오롱털", ["막말내뱉기"], p.a?.[1] ?? "통찰", null, pts());
    const B = mon(p.slow ? "브리무음" : "에브이", ["명상"], p.bAbility ?? "매직미러", null, pts());
    const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
    const st = battle([A, spare()], p.solo ? [B] : [B, spare()]);
    Object.assign(st.a.stages, p.aStages ?? {});
    st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
    let o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
    const asked = [];
    for (let i = 0; "awaitingSelfSwitch" in o && i < 4; i++) {
      asked.push(o.awaitingSelfSwitch.side);
      o = rt.resumeTurn(o._ctx, 1);
    }
    return { asked, st: o.nextState, actions: o.result.actions };
  };
  const stages = (f) => [f.stages.atk, f.stages.spa];
  const MIRROR = ["아머까오", "미러아머"];

  const base = run();
  eq("D3-fix105 1: 반사한 쪽이 교체, 사용자 랭크 하락", [base.asked, stages(base.st.a)], [["b"], [-1, -1]]);
  const slow = run({ slow: true });
  eq("D3-fix105 2: 행동 전이면 새 포켓몬은 행동하지 않는다", [slow.asked, slow.actions.filter((x) => x.actor === "b").length, stages(slow.st.b)], [["b"], 0, [0, 0]]);
  eq("D3-fix105 3: 사용자 −6이면 교체 없음", run({ aStages: { atk: -6, spa: -6 } }).asked, []);
  eq("D3-fix105 4: 반사한 쪽 예비가 없으면 교체 없음", run({ solo: true }).asked, []);
  const mirror = run({ a: MIRROR });
  eq("D3-fix105 5: 사용자 미러아머 — 반사한 쪽 하락·교체", [mirror.asked, mirror.actions.find((x) => x.actor === "a").reflectedStatDrops.length], [["b"], 2]);
  const mirrorSlow = run({ a: MIRROR, slow: true });
  eq("D3-fix105 6: 미러아머 + 느린 쪽 — 새 포켓몬 행동 없음", [mirrorSlow.asked, mirrorSlow.actions.filter((x) => x.actor === "b").length, stages(mirrorSlow.st.b)], [["b"], 0, [0, 0]]);
  eq("D3-fix105 7: 공격만 −6이면 특공이 떨어지고 교체", run({ aStages: { atk: -6 } }).asked, ["b"]);
  eq("D3-fix105 8: 사용자 방음이면 교체 없음", run({ a: ["오롱털", "방음"] }).asked, []);
  eq("D3-fix105 대조: 반사 없으면 사용자가 교체", run({ bAbility: "싱크로" }).asked, ["a"]);
}
