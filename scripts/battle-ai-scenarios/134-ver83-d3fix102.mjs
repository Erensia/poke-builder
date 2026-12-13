// 8.3 D3-fix-102 — 우격다짐 대상 판정, 해동 보존, 인분 × 물거품아리아, 조개껍질방울, 스핀, 맞았을 때만 설치.
// 설계 `8.3-D3-fix102-우격다짐대상설계.md` §2. 규칙은 Showdown 965a535 실측·소스 대조.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const SF = "우격다짐", NO = "두꺼운지방";

  // a = 잠만보, b = 후딘(빠름 — 먼저 움직인다). rnd 0.05 = 추가효과 성공, 0.999 = 최대 피해
  const run = (move, p = {}) => {
    const A = mon("잠만보", [move], p.ability ?? SF, p.item ?? null, pts()), B = mon("후딘", [p.bMove ?? "칼춤"], p.bAbility ?? "정신력", null, pts());
    let st = battle([A], [B]);
    if (p.status) st.b.status = { condition: p.status, turnsElapsed: 0 };
    if (p.ownRock) st.sideA.hazards.stealthRock = true;
    st.a.currentHp = 100;
    let a;
    for (let i = 0; i < (p.turns ?? 1); i++) {
      if (!p.mayMiss) st.a.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => p.rnd ?? 0.05);
      st = o.nextState;
      a = o.result.actions.find((x) => x.actor === "a");
    }
    return { st, a };
  };
  const both = (move, pick, p) => [pick(run(move, p)), pick(run(move, { ...p, ability: NO }))];
  const stronger = (move, p) => { const [s, n] = both(move, (r) => r.a.damage, { ...p, rnd: 0.999 }); return s > n; };
  const status = (r) => r.st.b.status.condition ?? null;
  const statused = (r) => status(r) !== null;

  eq("D3-fix102 1: 물거품아리아 — 화상을 안 고치고 위력 상승", [...both("물거품아리아", status, { status: "burn" }), stronger("물거품아리아")], ["burn", null, true]);
  eq("D3-fix102 2: 트라이어택", [...both("트라이어택", statused), stronger("트라이어택")], [false, true, true]);
  eq("D3-fix102 3: 페이탈클로", [...both("페이탈클로", statused), stronger("페이탈클로", { mayMiss: false })], [false, true, true]);
  eq("D3-fix102 4: 질투의불꽃(상대가 먼저 칼춤)", [...both("질투의불꽃", status), stronger("질투의불꽃")], [null, "burn", true]);
  const maxPp = data.getMove("칼춤").pp;
  eq("D3-fix102 5: 섬뜩한주문 — 상대 PP 3 감소 없음", [...both("섬뜩한주문", (r) => maxPp - r.st.b.remainingPp["칼춤"]), stronger("섬뜩한주문")], [1, 4, true]);
  eq("D3-fix102 6: 암석액스 — 스텔스록 없음", [...both("암석액스", (r) => r.st.sideB.hazards.stealthRock), stronger("암석액스")], [false, true, true]);
  eq("D3-fix102 7: 비검천중파 — 압정 없음", [...both("비검천중파", (r) => r.st.sideB.hazards.spikesLayers), stronger("비검천중파")], [0, 1, true]);
  const beam = run("일렉트로빔", { item: "생명의구슬", turns: 2, rnd: 0.999 });
  eq("D3-fix102 8: 일렉트로빔은 위력만 — 특공 +1·생명의구슬 반동 유지", [stronger("일렉트로빔", { turns: 2 }), beam.st.a.stages.spa, beam.st.a.currentHp < 100], [true, 1, true]);
  const scale = run("스케일샷", { rnd: 0.999 });
  eq("D3-fix102 9: 스케일샷은 대상 아님", [stronger("스케일샷"), scale.st.a.stages.spe, scale.st.a.stages.def], [false, 1, -1]);
  eq("D3-fix102 10: 암석액스 + 생명의구슬 반동 없음", run("암석액스", { item: "생명의구슬", rnd: 0.999 }).st.a.currentHp, 100);
  eq("D3-fix102 11: 우격다짐 열탕·열사의대지는 얼음을 녹인다", ["열탕", "열사의대지"].map((m) => status(run(m, { status: "freeze", rnd: 0.999 }))), [null, null]);
  const dust = { bAbility: "인분" };
  eq("D3-fix102 12: 인분 — 물거품아리아 화상 유지 / 틀깨기는 치료 / 열탕 해동은 남음", [
    status(run("물거품아리아", { ...dust, ability: NO, status: "burn" })),
    status(run("물거품아리아", { ...dust, ability: "틀깨기", status: "burn" })),
    status(run("열탕", { ...dust, ability: NO, status: "freeze", rnd: 0.999 })),
  ], ["burn", null, null]);
  const bell = { item: "조개껍질방울", rnd: 0.999 };
  eq("D3-fix102 13: 조개껍질방울 — 우격다짐 대상 기술은 회복 없음, 비대상·다른 특성은 회복", [
    run("불꽃펀치", bell).st.a.currentHp, run("불꽃펀치", { ...bell, ability: NO }).st.a.currentHp > 100, run("지진", bell).st.a.currentHp > 100,
  ], [100, true, true]);
  eq("D3-fix102 14: 우격다짐 고속스핀·킬러스핀은 설치물을 지우지 않는다", ["고속스핀", "킬러스핀"].map((m) => both(m, (r) => r.st.sideA.hazards.stealthRock, { ownRock: true })), [[true, false], [true, false]]);
  const laid = (move, p) => { const h = run(move, { ability: NO, rnd: 0.999, ...p }).st.sideB.hazards; return h.stealthRock || h.spikesLayers > 0; };
  eq("D3-fix102 15: 암석액스·비검천중파는 맞았을 때만 설치(방어·빗나감 없음, 대타 설치)", ["암석액스", "비검천중파"].map((m) => [
    laid(m, { bMove: "방어" }), laid(m, { mayMiss: true }), laid(m, { bMove: "대타출동" }),
  ]), [[false, false, true], [false, false, true]]);
  const rate = (ability) => {
    const st = battle([mon("잠만보", ["불꽃펀치"], ability, "조개껍질방울")], [mon("후딘", ["칼춤"], "정신력")]);
    return md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: true }, data.getMove("불꽃펀치")).selfHpRate;
  };
  eq("D3-fix102 AI: 우격다짐이면 조개껍질방울 회복을 세지 않는다", [rate(SF) === 0, rate(NO) < 0], [true, true]);
}
