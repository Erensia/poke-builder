// 8.3 D3-fix-110 — 메가스톤 보호는 "그 종(도감 번호로 묶음)의 스톤"만. 트릭은 지닌 쪽·받는 쪽, 도둑질·탐내기는 지닌 쪽·훔치는 쪽, 매지션·부식가스·탁쳐서떨구기는 지닌 쪽만 본다.
// 설계 `8.3-D3-fix110-메가스톤보호는종기준설계.md` §2, 장면은 S17·검수 X1~X13(Showdown 965a535 실측, 최대 난수). a = 기술 쓰는 쪽.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const sme = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const EEV = ["에브이", "싱크로"], LAX = ["잠만보", "두꺼운지방"], LUC = ["루카리오", "불굴의마음"], ARAI = ["알로라라이츄", "서핑테일"], GBRO = ["가라르야도란", "퀵드로"];
  const LUCA = "루카리오나이트", SCARF = "구애스카프";
  // [종, 특성, 도구] — a는 move, b는 명상
  const run = ([an, aa, ai], move, [bn, ba, bi], p = {}) => {
    const A = mon(an, [move], aa, ai ?? null, pts()), B = mon(bn, ["명상"], ba, bi ?? null, pts());
    const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
    let st = battle([A, spare()], [B, spare()]);
    const acts = [];
    for (let i = 0; i < (p.turns ?? 1); i++) {
      st.a.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0], ...(p.bMega && i === 0 && { mega: true }) }, () => 0.999);
      st = o.nextState;
      acts.push(o.result.actions.find((x) => x.actor === "a"));
    }
    return { st, act: acts[0], acts };
  };
  const items = (r) => [r.st.a.currentItemId ?? null, r.st.b.currentItemId ?? null];

  const s17a = run(EEV, "탁쳐서떨구기", [...LAX, LUCA]);
  eq("D3-fix110 1(S17a): 탁쳐서떨구기 → 잠만보@루카리오나이트 — 제거·×1.5(44)", [s17a.act.damage, items(s17a)[1]], [44, null]);
  const s17a2 = run(EEV, "탁쳐서떨구기", [...LUC, LUCA]);
  eq("D3-fix110 2(S17a2): → 루카리오@루카리오나이트 — 유지·14", [s17a2.act.damage, items(s17a2)[1]], [14, LUCA]);
  eq("D3-fix110 3(S17b): 도둑질 → 잠만보@루카리오나이트 — 훔침", items(run(EEV, "도둑질", [...LAX, LUCA])), [LUCA, null]);
  eq("D3-fix110 4(S17c): 트릭 에브이@루카리오나이트 ↔ 잠만보@스카프 — 교환", items(run([...EEV, LUCA], "트릭", [...LAX, SCARF])), [SCARF, LUCA]);
  eq("D3-fix110 4(S17d): 트릭 에브이@스카프 ↔ 잠만보@루카리오나이트 — 교환", items(run([...EEV, SCARF], "트릭", [...LAX, LUCA])), [LUCA, SCARF]);
  eq("D3-fix110 5(X5·X6): 부식가스 → 잠만보@루카리오나이트 제거 / 루카리오@루카리오나이트 유지",
    [items(run(EEV, "부식가스", [...LAX, LUCA]))[1], items(run(EEV, "부식가스", [...LUC, LUCA]))[1]], [null, LUCA]);
  eq("D3-fix110 6(X1): 트릭 에브이@루카리오나이트 → 루카리오@스카프(받는 쪽 제 종) — 실패", items(run([...EEV, LUCA], "트릭", [...LUC, SCARF])), [LUCA, SCARF]);
  eq("D3-fix110 6(X2): 트릭 루카리오@스카프 → 잠만보@루카리오나이트 — 실패", items(run([...LUC, SCARF], "트릭", [...LAX, LUCA])), [SCARF, LUCA]);
  const x3 = run(LUC, "도둑질", [...LAX, LUCA]);
  eq("D3-fix110 7(X3): 루카리오의 도둑질 → 잠만보@루카리오나이트 — 피해만, 도구 그대로", [x3.act.damage > 0, items(x3)], [true, [null, LUCA]]);
  eq("D3-fix110 8(X10b): 매지션 마폭시 → 잠만보@마폭시나이트 — 훔친다", items(run(["마폭시", "매지션"], "사이코키네시스", [...LAX, "마폭시나이트"])), ["마폭시나이트", null]);
  const x7 = run(EEV, "탁쳐서떨구기", [...ARAI, "라이츄나이트X"]), x8 = run(EEV, "탁쳐서떨구기", [...GBRO, "야도란나이트"]);
  const plain = (sp) => run(EEV, "탁쳐서떨구기", [...sp, null]).act.damage;
  eq("D3-fix110 9(X7·X8): 리전폼의 원종 스톤 — ×1.5 없음·유지", [x7.act.damage === plain(ARAI), items(x7)[1], x8.act.damage === plain(GBRO), items(x8)[1]], [true, "라이츄나이트X", true, "야도란나이트"]);
  eq("D3-fix110 10(X13): 트릭 에브이@스카프 → 알로라라이츄@라이츄나이트X — 실패", items(run([...EEV, SCARF], "트릭", [...ARAI, "라이츄나이트X"])), [SCARF, "라이츄나이트X"]);
  const x9 = run(EEV, "탁쳐서떨구기", [...LUC, LUCA], { turns: 2, bMega: true });
  eq("D3-fix110 11(X9): 메가루카리오 ← 탁쳐서떨구기 2턴 — 유지", [x9.acts[0].damage === x9.acts[1].damage, items(x9)[1]], [true, LUCA]);
  const x11 = run(EEV, "탁쳐서떨구기", ["꿀꺽몬", "점착", LUCA]);
  eq("D3-fix110 12(X11): 점착 꿀꺽몬@루카리오나이트 — ×1.5(37), 유지", [x11.act.damage, items(x11)[1]], [37, LUCA]);

  // AI·평가기: 엔진과 같은 판정
  const slot = (sp, ab, item, moves = ["탁쳐서떨구기"]) => ({ pokemonId: sp, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: pts() });
  const power = (def) => { const p = ev.evaluateSlotMatchup(slot("한카리아스", "까칠한피부", null), data.getMove("탁쳐서떨구기"), def, {})?.damageParts; return p && p.hitPowers[0] * p.baseMultiplier; };
  eq("D3-fix110 AI: 평가기 — 잠만보@한카리아스나이트 97.5 / 한카리아스@한카리아스나이트 65", [power(slot("잠만보", "먹보", "한카리아스나이트")), power(slot("한카리아스", "까칠한피부", "한카리아스나이트"))], [97.5, 65]);
  const swapFails = (a, b) => { const st = battle([mon(a[0], ["트릭"], a[1], a[2], pts())], [mon(b[0], ["명상"], b[1], b[2], pts())]); return sme.effectMoveFails(st, "a", data.getMove("트릭")); };
  eq("D3-fix110 AI: 트릭 실패 판정 — X1(받는 쪽 제 종) 실패 / S17c 성공", [swapFails([...EEV, LUCA], [...LUC, SCARF]), swapFails([...EEV, LUCA], [...LAX, SCARF])], [true, false]);
}
