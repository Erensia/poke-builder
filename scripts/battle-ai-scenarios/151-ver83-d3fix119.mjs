// 8.3 D3-fix-119 — 변신(괴짜·변신 기술)의 실패 조건, 일루전 위장 시점·대상, 물러날 때 변신 원복.
// 설계 `8.3-D3-fix119-변신실패조건과일루전시점설계.md` §3, 장면은 설계 X1~X7·검수 R1~R8(Showdown 965a535).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sme = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const eq = (name, got, want) => {
    let v; try { v = typeof got === "function" ? got() : got; } catch (e) { v = `오류 ${e.message}`; }
    check(name, JSON.stringify(v) === JSON.stringify(want), `got ${JSON.stringify(v)} want ${JSON.stringify(want)}`);
  };

  const DIT = (ability = "유연", moves = ["변신"], item = null) => mon("메타몽", moves, ability, item, pts());
  const IMP = (item = null) => DIT("괴짜", ["변신"], item);
  const ZOR = (item = null) => mon("조로아크", ["칼춤", "대타출동"], "일루전", item, pts());
  const GYA = (moves = ["칼춤"]) => mon("갸라도스", moves, "위협", null, pts());
  const LAX = (moves = ["칼춤"], item = null) => mon("잠만보", moves, "두꺼운지방", item, pts());

  // plan: 턴마다 [a 행동, b 행동] — 문자열 "sN"은 N번 파티로 교체, 그 외는 기술 이름. 자기 교체 대기는 1번으로 이어간다
  const run = (aTeam, bTeam, plan = [], setup) => {
    let st = battle(aTeam, bTeam);
    setup?.(st);
    const turns = [];
    for (const pair of plan) {
      const [a, b] = pair.map((k) => (/^s\d$/.test(k) ? { kind: "switch", toIndex: Number(k.slice(1)) } : { kind: "move", move: data.getMove(k) }));
      let o = rt.runTurn(st, a, b, () => 0.999);
      for (let n = 0; o.awaitingSelfSwitch && n < 4; n++) o = rt.resumeTurn(o._ctx, 1);
      turns.push(o.result);
      st = o.nextState;
    }
    return { st, turns, last: turns[turns.length - 1] };
  };
  const act = (r, side) => r.last.actions.find((x) => x.actor === side);
  const inIds = (r, side) => (r.last.switches ?? []).filter((s) => s.side === side).map((s) => s.inPokemonId);

  const x1 = run([IMP()], [ZOR(), GYA()]);
  eq("D3-fix119 1(X1): 시작 괴짜 vs 일루전 — 변신·복사 위장·문구 없음", () => [!!x1.st.a.transformed, x1.st.a.illusionAs ?? null, x1.st.b.illusionAs, x1.st.entryAnnouncements.some((m) => m.includes("변신"))], [false, null, "갸라도스", false]);
  eq("D3-fix119 2(X2): 교체 등장 괴짜 vs 일루전 — 변신 없음", () => !!run([LAX(), IMP()], [ZOR(), GYA()], [["s1", "칼춤"]]).st.a.transformed, false);
  const limb = () => DIT("유연", ["변신", "누르기"]);
  eq("D3-fix119 3(X3·X4): 변신 기술 vs 일루전 실패 / 위장이 깨진 뒤 성공", () => [act(run([limb()], [ZOR(), GYA()], [["변신", "칼춤"]]), "a").transformFailed ?? false, !!run([limb()], [ZOR(), GYA()], [["누르기", "칼춤"], ["변신", "칼춤"]]).st.a.transformed], [true, true]);
  const x5 = run([IMP("구애스카프")], [IMP()]);
  eq("D3-fix119 4(X5): 괴짜 vs 괴짜 — 빠른 쪽만 변신", () => [!!x5.st.a.transformed, !!x5.st.b.transformed], [true, false]);
  eq("D3-fix119 5(X6): 변신 기술 vs 이미 변신한 메타몽 — 실패", () => act(run([DIT()], [IMP()], [["변신", "변신"]]), "a").transformFailed ?? false, true);
  eq("D3-fix119 6(X7): 교체 등장 괴짜 vs 대타 — 변신 없음", () => !!run([LAX(), IMP()], [GYA(["대타출동", "칼춤"]), LAX()], [["칼춤", "대타출동"], ["s1", "칼춤"]]).st.a.transformed, false);
  const r6 = run([GYA(["유턴"]), IMP("구애스카프")], [LAX(["칼춤"], "탈출버튼"), ZOR("검은철구"), GYA()], [["유턴", "칼춤"]]);
  eq("D3-fix119 7(R6): 동시 교체 — 메타몽이 위장한 조로아크로 변신하지 않음", () => [r6.st.a.slot.pokemonId, !!r6.st.a.transformed, r6.st.b.slot.pokemonId], ["메타몽", false, "조로아크"]);
  eq("D3-fix119 8: 시간 지연 등장의 교체 기록 — 위장 이름", () => inIds(r6, "b"), ["갸라도스"]);
  const sub = battle([DIT()], [GYA()]);
  sub.b.substituteHp = 10;
  eq("D3-fix119 9: AI 변신 — 일루전·이미 변신·대타 상대는 실패", () => [battle([DIT()], [ZOR(), GYA()]), battle([DIT()], [IMP()]), sub].map((st) => sme.effectMoveFails(st, "a", data.getMove("변신"))), [true, true, true]);
  const r8 = run([LAX(["스텔스록", "칼춤"])], [GYA(), ZOR(), LAX()], [["스텔스록", "칼춤"], ["칼춤", "s1"]], (st) => { st.sideB.party[1].currentHp = 1; });
  eq("D3-fix119 10(R8): 위장 중 설치물에 기절 — 교체 기록 위장 이름", () => [r8.st.b.currentHp, inIds(r8, "b")[0]], [0, "잠만보"]);
  const r7 = run([limb(), LAX()], [ZOR(), GYA()], [["누르기", "칼춤"], ["변신", "칼춤"], ["s1", "칼춤"], ["s0", "칼춤"]]);
  eq("D3-fix119 11(R7): 일루전 복사 → 교체 → 복귀 — 변신·위장 없음", () => [r7.st.a.slot.pokemonId, !!r7.st.a.transformed, r7.st.a.illusionAs ?? null], ["메타몽", false, null]);
  eq("D3-fix119 12(R5): 턴 시작 양쪽 교체(메타몽 먼저) — 원래 상대로 변신", () => run([GYA(), IMP()], [LAX(), ZOR()], [["s1", "s1"]]).st.a.transformedIntoPokemonId, "잠만보");
  const lead = [LAX(), GYA()];
  eq("D3-fix119 13(R1·R1c·R1b): 위장 대상은 교체로 바뀐 파티 순서의 끝", () => [
    run(lead, [LAX(), GYA(), ZOR()], [["칼춤", "s2"]]).st.b.illusionAs,
    run(lead, [LAX(), ZOR(), GYA()], [["칼춤", "s2"], ["칼춤", "s1"]]).st.b.illusionAs,
    run(lead, [ZOR(), LAX(), GYA()], [["칼춤", "s1"], ["칼춤", "s0"]]).st.b.illusionAs,
  ], ["잠만보", "잠만보", "갸라도스"]);
  const fresh = battle([DIT("괴짜")], [DIT("괴짜")]).b; // 이미 변신한 상대라 변신하지 않은 b
  const r2 = run([IMP(), LAX()], [GYA(), LAX()], [["s1", "s1"]]);
  const off = r2.st.sideA.party[0];
  eq("D3-fix119 14(R2): 물러나면 실능·PP·타입·특성 원복", () => [!!off.transformed, off.realStats, off.remainingPp, off.types, off.effectiveAbilityId], [false, fresh.realStats, fresh.remainingPp, ["노말"], "괴짜"]);
  eq("D3-fix119 14(R2): 다시 나오면 지금 상대로 재변신", () => run([IMP(), LAX()], [GYA(), LAX()], [["s1", "s1"], ["s0", "칼춤"]]).st.a.transformedIntoPokemonId, "잠만보");
  const r3 = run([LAX(), DIT()], [DIT(), GYA()], [["칼춤", "변신"], ["s1", "s1"], ["변신", "s0"]]);
  eq("D3-fix119 15(R3): 원복된 상대에게 변신 성공", () => [act(r3, "a").transformFailed ?? false, !!r3.st.a.transformed], [false, true]);
}
