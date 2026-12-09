// 8.3 D3-fix-108 — 막말내뱉기의 교체 조건: 대상 랭크가 "바뀌었으면"(방향 무관) 또는 대상이 미러아머면(틀깨기와 무관) 교체.
// 설계 `8.3-D3-fix108-막말교체조건설계.md` §2, 장면은 검수 §1(Showdown 965a535 실측). a = 막말내뱉기 사용자.
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const m6 = { atk: -6, spa: -6 }, p6 = { atk: 6, spa: 6 };
  const USER = ["오롱털", "통찰"], PANGORO = ["부란다", "틀깨기"], MIR = ["아머까오", "미러아머"], LAX = (ab = "두꺼운지방") => ["잠만보", ab];
  const FAST = ["에브이", "매직미러"], SLOW = ["브리무음", "매직미러"], MALAMAR = ["칼라마네로", "심술꾸러기"];

  // [종, 특성, 기술, 도구]
  const run = (a, b, p = {}) => {
    const A = mon(a[0], ["막말내뱉기"], a[1], a[2] ?? null, pts());
    const B = mon(b[0], [p.bMove ?? "HP회복"], b[1], b[2] ?? null, pts());
    const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
    const st = battle([A, spare()], [B, spare()]);
    Object.assign(st.a.stages, p.aStages ?? {});
    Object.assign(st.b.stages, p.bStages ?? {});
    st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
    let o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
    const asked = [];
    for (let i = 0; "awaitingSelfSwitch" in o && i < 4; i++) {
      asked.push(o.awaitingSelfSwitch.side);
      o = rt.resumeTurn(o._ctx, 1);
    }
    return { asked, actions: o.result.actions, st: o.nextState };
  };
  const who = (r, k) => r.actions.filter((x) => x.actor === k).length;

  eq("D3-fix108 1: 대상 미러아머 + 사용자 −6 — 변화 없어도 교체", run(USER, MIR, { aStages: m6 }).asked, ["a"]);
  const herb = run(USER, LAX(), { }).asked;
  eq("D3-fix108 대조: 보통은 교체", herb, ["a"]);
  eq("D3-fix108 2: 대상 하양허브 — 허브가 되돌려도 교체", run(USER, [...LAX(), "하양허브"]).asked, ["a"]);
  eq("D3-fix108 3: 대상 승기 + 공격 −6 — 특공 하락이 상쇄돼도 교체", run(USER, LAX("승기"), { bStages: { atk: -6 } }).asked, ["a"]);
  eq("D3-fix108 5: 틀깨기 사용자 × 미러아머 대상(−6) — 교체", run(PANGORO, MIR, { bStages: m6 }).asked, ["a"]);
  const contrary = run(USER, MALAMAR);
  eq("D3-fix108 6: 대상 심술꾸러기 — 랭크가 올라도 교체", [contrary.asked, [contrary.st.b.stages.atk, contrary.st.b.stages.spa]], [["a"], [1, 1]]);

  // 반사 경로: 반사한 쪽(b)이 교체. 느린 쪽이면 새 포켓몬은 행동하지 않는다
  eq("D3-fix108 4a: 사용자 미러아머 + 반사한 쪽(느림) −6 — 반사한 쪽 교체, 행동 없음", (() => { const r = run(MIR, SLOW, { bStages: m6 }); return [r.asked, who(r, "b")]; })(), [["b"], 0]);
  eq("D3-fix108 4b: 사용자 하양허브 — 반사한 쪽 교체", run([...USER, "하양허브"], FAST, { bMove: "명상" }).asked, ["b"]);
  eq("D3-fix108 4c: 사용자 승기 + 공격 −6 — 반사한 쪽 교체", run(["오롱털", "승기"], FAST, { aStages: { atk: -6 } }).asked, ["b"]);
  eq("D3-fix108 7: 사용자 심술꾸러기(반사) — 반사한 쪽 교체", run(["칼라마네로", "심술꾸러기"], FAST).asked, ["b"]);

  eq("D3-fix108 대조: 대상 클리어바디 — 교체 없음", run(USER, LAX("클리어바디")).asked, []);
  eq("D3-fix108 대조: 대상 공격·특공 −6(미러아머 아님) — 교체 없음", run(USER, LAX(), { bStages: m6 }).asked, []);
  eq("D3-fix108 대조: 심술꾸러기 + 공격·특공 +6 — 교체 없음", run(USER, MALAMAR, { bStages: p6 }).asked, []);
  eq("D3-fix108 대조: 대상 미러아머 + 방어 — 교체 없음", run(USER, MIR, { bMove: "방어" }).asked, []);
}
