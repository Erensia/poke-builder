// 8.3 D3-fix-116 — 괴짜가 복사한 특성의 시작 효과(S34), 의태 타입은 필드가 바뀌는 그 자리에서 맞추고 턴 시작에 다시 덮지 않는다(S35).
// 설계 `8.3-D3-fix116-변신복사특성과의태타입시점설계.md` §3, 장면은 검수 A1~A6b·B1~B9(Showdown 965a535 실측, 최대 난수).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sm = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const eq = (name, got, want) => {
    let v; try { v = typeof got === "function" ? got() : got; } catch (e) { v = `오류 ${e.message}`; }
    check(name, JSON.stringify(v) === JSON.stringify(want), `got ${JSON.stringify(v)} want ${JSON.stringify(want)}`);
  };

  const LAX = (moves, item = null) => mon("잠만보", moves, "두꺼운지방", item, pts());
  const STU = (moves) => mon("가라르메더", moves, "의태", null, pts());
  const DIT = (moves, item = null) => mon("메타몽", moves, "괴짜", item, pts());
  const GYA = () => mon("갸라도스", ["칼춤"], "위협", null, pts());
  // aTeam·bTeam: [선두, 예비]. plan: 턴마다 [a 행동, b 행동] — 숫자는 기술 번호, "s1"은 1번 예비로 교체
  const run = (aTeam, bTeam, plan, p = {}) => {
    let st = battle(aTeam, bTeam);
    if (p.terrain) {
      st.field = "일렉트릭필드"; st.fieldTurnsRemaining = p.terrain;
      (sm.refreshMimicryTypes ?? ((s) => { sm.applyMimicryForm(s.a, s.field); sm.applyMimicryForm(s.b, s.field); }))(st, []);
    }
    const acts = [];
    for (const [i, j] of plan) {
      const act = (team, k) => (typeof k === "string" ? { kind: "switch", toIndex: Number(k.slice(1)) } : { kind: "move", move: team[0].moves[k] });
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      let o = rt.runTurn(st, act(aTeam, i), act(bTeam, j), () => 0.999);
      for (let n = 0; o.awaitingSelfSwitch && n < 4; n++) o = rt.resumeTurn(o._ctx, 1); // 유턴 등 자기 교체는 1번 예비로
      const turn = o.result.actions;
      st = o.nextState;
      acts.push({ a: turn.find((x) => x.actor === "a"), b: turn.find((x) => x.actor === "b") });
    }
    return { st, acts, last: acts[acts.length - 1] };
  };
  const filler = () => LAX(["칼춤"]);

  // S34: 괴짜가 복사한 위협 — 시작(느림·스카프)·교체 등장
  const a1 = run([DIT(["칼춤"]), filler()], [GYA(), filler()], [[0, 0]]).st;
  eq("D3-fix116 1(A1): 시작 괴짜(느림) vs 위협 — 메타몽 +2, 갸라도스 +1", () => [a1.a.stages.atk, a1.b.stages.atk], [2, 1]);
  const a2 = run([DIT(["칼춤"], "구애스카프"), filler()], [GYA(), filler()], [[0, 0]]).st;
  eq("D3-fix116 1(A2): 시작 괴짜(스카프) vs 위협 — 메타몽 +1, 갸라도스 +1", () => [a2.a.stages.atk, a2.b.stages.atk], [1, 1]);
  const a4 = run([filler(), DIT(["칼춤"])], [GYA(), filler()], [["s1", 0]]).st;
  eq("D3-fix116 2(A4): 교체 등장 괴짜 vs 위협 — 갸라도스 +1", () => a4.b.stages.atk, 1);

  // 변신한 의태도 필드를 따른다(필드 없으면 원래 종 = 노말)
  const a5 = run([DIT(["10만볼트"]), filler()], [STU(["10만볼트"]), filler()], [[0, 0]]);
  eq("D3-fix116 4(A5): 괴짜 vs 의태(필드 없음) — 메타몽 노말, 10만볼트 34", () => [a5.st.a.types, a5.last.b.damage], [["노말"], 34]);
  const a6 = run([DIT(["일렉트릭필드", "10만볼트"], "구애스카프"), filler()], [STU(["일렉트릭필드", "10만볼트"]), filler()], [[0, 1]]);
  eq("D3-fix116 4(A6b): 스카프 메타몽이 일렉트릭필드 — 둘 다 전기, 10만볼트 33", () => [a6.st.a.types, a6.st.b.types, a6.last.b.damage], [["전기"], ["전기"], 33]);

  // S35: 필드가 바뀌는 그 자리에서
  eq("D3-fix116 5(B1): 가라르메더가 일렉트릭필드 → 잠만보 파도타기 34", () => run([STU(["일렉트릭필드"]), filler()], [LAX(["파도타기"]), filler()], [[0, 0]]).last.b.damage, 34);
  eq("D3-fix116 6(B2): 스카프 잠만보 일렉트릭필드 → 가라르메더 대지의힘 28(자속 없음)", () => run([STU(["대지의힘"]), filler()], [LAX(["일렉트릭필드"], "구애스카프"), filler()], [[0, 0]]).last.a.damage, 28);
  const b3b = run([STU(["대지의힘"]), filler()], [LAX(["유턴"], "구애스카프"), mon("찌르성게", ["칼춤"], "일렉트릭메이커", null, pts())], [[0, 0]]);
  eq("D3-fix116 7(B3b): 유턴 → 일렉트릭메이커 등장 → 대지의힘 68", () => b3b.last.a.damage, 68);
  eq("D3-fix116 8(B4): 아이언롤러로 필드 제거 → 파도타기 68", () => run([STU(["아이언롤러"]), filler()], [LAX(["파도타기"]), filler()], [[0, 0]], { terrain: 5 }).last.b.damage, 68);
  const b5 = run([STU(["칼춤"]), filler()], [LAX(["칼춤", "파도타기"]), filler()], [[0, 0]], { terrain: 1 });
  eq("D3-fix116 9(B5): 필드 만료 턴 끝 — 땅/강철로 복귀", () => b5.st.a.types, ["땅", "강철"]);
  eq("D3-fix116 10(B6): 필드 없음, 물붓기 → 다음 턴 10만볼트 68", () => run([STU(["칼춤"]), filler()], [LAX(["물붓기", "10만볼트"]), filler()], [[0, 0], [0, 1]]).last.b.damage, 68);
  eq("D3-fix116 10(B7): 필드 중 물붓기 → 다음 턴 10만볼트 88", () => run([STU(["칼춤"]), filler()], [LAX(["물붓기", "10만볼트"]), filler()], [[0, 0], [0, 1]], { terrain: 5 }).last.b.damage, 88);
  eq("D3-fix116 10(B8): 미러타입(→ 노말) → 다음 턴 대지의힘 28", () => run([STU(["미러타입", "대지의힘"]), filler()], [LAX(["칼춤"]), filler()], [[0, 0], [1, 0]]).last.a.damage, 28);
  const swap = run([STU(["스킬스왑"]), filler()], [LAX(["칼춤"]), filler()], [[0, 0]], { terrain: 5 });
  eq("D3-fix116 11: 스킬스왑으로 상대가 의태를 얻음(일렉트릭필드 중) — 그 자리에서 전기", () => swap.st.b.types, ["전기"]);
  eq("D3-fix116 12(B9): 필드 없음, 파도타기 68(불변)", () => run([STU(["칼춤"]), filler()], [LAX(["파도타기"]), filler()], [[0, 0]]).last.b.damage, 68);
}
