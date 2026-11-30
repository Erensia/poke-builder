// 8.3 D3-fix-66 (E8-62·63 + R5) 뿌리박기는 접지로 치고 교체를 막으며, 잠꼬대·흉내쟁이가 부른 기술은 부른 쪽 우선도를 이어받는다.
// Showdown 965a535: isGrounded = 중력 → 뿌리박기 → 떨어뜨리기 → … ; ingrain.onTrapPokemon(교체 불가); useMoveInner가 부른 기술에 activeMove.priority(짓궂은마음 +1 포함)를 넣는다.
// 설계 `8.3-D3-fix66-접지우선도설계.md` §4(시험 ①~⑬), 검수 `…-검수.md`.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sw = await server.ssrLoadModule("/src/lib/battle/switching.ts");
  const vc = await server.ssrLoadModule("/src/lib/volatileConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const ST = mv("잠꼬대");
  const FILL = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const M = (id, moves, ab, item = null) => mon(id, moves, ab, item, P0);
  const ingrain = (s) => { s.volatile = vc.inflictVolatile(s.volatile, "ingrain", R(0.5)); };
  const slp = (s) => { s.a.status = { condition: "sleep", turnsElapsed: 1 }; };
  // a가 ac, b가 bc를 한 턴 — a 행동 로그·b 피해. prep(st)로 상태를 만든다.
  const turn = (A, B, ac, bc = ST, { prep, rnd = R(0.5) } = {}) => {
    const st0 = battle([A, FILL()], [B, FILL()]); prep?.(st0);
    const pp0 = st0.a.remainingPp?.[ac.move.id], bhp0 = st0.b.currentHp, ahp0 = st0.a.currentHp;
    const o = rt.runTurn(st0, ac, bc, rnd);
    const st = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "a");
    return { st, act, o, reason: act?.blockedReason ?? null, pp: pp0 !== undefined ? pp0 - st.a.remainingPp[ac.move.id] : null, bdmg: bhp0 - st.b.currentHp, bheal: st.b.currentHp - bhp0, ahp: st.a.currentHp - ahp0 };
  };
  const EQK = mv("지진");

  // ① ~ ④ E8-62 뿌리박기 접지 — 땅 기술 면역 해제
  guard("D3-fix66 1: 부유 로토무 뿌리박기 → 지진 맞는다(현행 0)", () => eq(turn(M("한카리아스", ["지진"], "까칠한피부"), M("히트로토무", ["잠꼬대"], "부유"), EQK, ST, { prep: (s) => ingrain(s.b) }).bdmg > 0, true));
  guard("D3-fix66 2: 풍선 잠만보 뿌리박기 → 지진 맞는다·풍선이 터진다", () => {
    const r = turn(M("한카리아스", ["지진"], "까칠한피부"), M("잠만보", ["잠꼬대"], "두꺼운지방", "풍선"), EQK, ST, { prep: (s) => ingrain(s.b) });
    return eq([r.bdmg > 0, r.st.b.currentItemId], [true, null]);
  });
  guard("D3-fix66 3: 파이어로(비행) 뿌리박기 → 지진 맞는다", () => eq(turn(M("한카리아스", ["지진"], "까칠한피부"), M("파이어로", ["잠꼬대"], "불꽃몸"), EQK, ST, { prep: (s) => ingrain(s.b) }).bdmg > 0, true));
  for (const [id, ab, item] of [["히트로토무", "부유", null], ["잠만보", "두꺼운지방", "풍선"], ["파이어로", "불꽃몸", null]]) {
    guard(`D3-fix66 4: ${id} 뿌리박기 없음 → 지진 면역(회귀)`, () => eq(turn(M("한카리아스", ["지진"], "까칠한피부"), M(id, ["잠꼬대"], ab, item), EQK).bdmg, 0));
  }
  // ⑤ 접지가 되면 필드 효과를 받는다
  guard("D3-fix66 5a: 뿌리박기 부유 로토무 vs 사이코필드 마하펀치 — psychicFieldPriority(현행 맞음)", () => {
    const r = turn(M("핫삼", ["마하펀치"], "벌레의알림"), M("히트로토무", ["잠꼬대"], "부유"), mv("마하펀치"), ST, { prep: (s) => { s.field = "사이코필드"; s.fieldTurnsRemaining = 5; ingrain(s.b); } });
    return eq([r.reason, r.bdmg], ["psychicFieldPriority", 0]);
  });
  guard("D3-fix66 5a': 뿌리박기 없는 부유 로토무는 사이코필드 마하펀치를 맞는다(회귀)", () => {
    const r = turn(M("핫삼", ["마하펀치"], "벌레의알림"), M("히트로토무", ["잠꼬대"], "부유"), mv("마하펀치"), ST, { prep: (s) => { s.field = "사이코필드"; s.fieldTurnsRemaining = 5; } });
    return eq([r.reason, r.bdmg > 0], [null, true]);
  });
  guard("D3-fix66 5b: 뿌리박기 로토무 일렉트릭필드 10만볼트가 더 강하다(대조: 뿌리박기 없음)", () => {
    const f = (ing) => turn(M("히트로토무", ["10만볼트"], "부유"), FILL(), mv("10만볼트"), ST, { prep: (s) => { s.field = "일렉트릭필드"; s.fieldTurnsRemaining = 5; if (ing) ingrain(s.a); } }).bdmg;
    const on = f(true), off = f(false);
    return on > off ? true : `뿌리박기 ${on} / 없음 ${off}`;
  });
  guard("D3-fix66 5c: 뿌리박기 로토무 그래스필드 — 턴 종료 회복이 뿌리박기만일 때의 2배", () => {
    const heal = (field) => turn(M("한카리아스", ["잠꼬대"], "까칠한피부"), M("히트로토무", ["잠꼬대"], "부유"), ST, ST, { prep: (s) => { ingrain(s.b); s.b.currentHp = Math.floor(s.b.maxHp / 2); if (field) { s.field = "그래스필드"; s.fieldTurnsRemaining = 5; } } }).bheal;
    const g = heal(true), n = heal(false);
    return n > 0 && g === 2 * n ? true : `그래스 ${g} / 없음 ${n}`;
  });
  // ⑥ R5 뿌리박기 교체 봉쇄
  guard("D3-fix66 6a: 뿌리박기 로토무는 교체 불가 · 대로트(고스트)·아름다운허물은 교체 가능 · 뿌리박기 없음은 가능", () => {
    const f = (id, ab, item, ing) => { const st = battle([FILL()], [M(id, ["잠꼬대"], ab, item), FILL()]); if (ing) ingrain(st.b); return sw.isTrappedFromSwitching(st.b, st); };
    return eq([f("히트로토무", "부유", null, true), f("대로트", "저주받은바디", null, true), f("히트로토무", "부유", "아름다운허물", true), f("히트로토무", "부유", null, false)], [true, false, false, false]);
  });
  guard("D3-fix66 6b: runTurn — 뿌리박기 로토무가 교체를 고르면 교체되지 않는다", () => {
    const st0 = battle([M("한카리아스", ["잠꼬대"], "까칠한피부")], [M("히트로토무", ["잠꼬대"], "부유"), FILL()]); ingrain(st0.b);
    const o = rt.runTurn(st0, ST, { kind: "switch", toIndex: 1 }, R(0.5));
    const st = o.nextState ?? o.partialResult;
    return eq(st.sideB.activeIndex, 0);
  });
  guard("D3-fix66 6c: 뿌리박기 → 탈출버튼으로 나갔다 돌아오면 풀려 땅 기술 면역(회귀)", () => {
    const st0 = battle([M("한카리아스", ["진흙뿌리기"], "까칠한피부")], [M("히트로토무", ["잠꼬대"], "부유", "탈출버튼"), FILL()]);
    st0.sideB.party[0].currentHp = st0.sideB.party[0].maxHp; ingrain(st0.b);
    // 땅 기술이 맞아야 탈출버튼이 발동한다(뿌리박기로 접지)
    const MUD = mv("진흙뿌리기"), o1 = rt.runTurn(st0, MUD, ST, R(0.5));
    const sw1 = o1.awaitingSelfSwitch ? rt.resumeTurn(o1._ctx, 1) : null;
    if (!sw1) return "탈출버튼 교체창 없음";
    const s1 = sw1.nextState;
    const o2 = rt.runTurn(s1, ST, { kind: "switch", toIndex: 0 }, R(0.5)); const s2 = o2.nextState ?? o2.partialResult;
    if (s2.sideB.activeIndex !== 0 || sw.isTrappedFromSwitching(s2.b, s2)) return `복귀 실패 활성 ${s2.sideB.activeIndex}`;
    const hp = s2.b.currentHp;
    const o3 = rt.runTurn(s2, MUD, ST, R(0.5)); const s3 = o3.nextState ?? o3.partialResult;
    return eq(hp - s3.b.currentHp, 0);
  });

  // ⑦ ~ ⑬ E8-63 호출 기술의 우선도 이어받기
  const W = (moves, ab = "짓궂은마음") => M("엘풍", moves, ab);
  const claw = (A, B, opts = {}) => turn(A, B, ST, ST, { prep: slp, ...opts });
  guard("D3-fix66 7: 짓궂은마음 잠꼬대 → 드래곤클로 vs 테일아머 — queenlyMajesty·잠꼬대 PP만 −1·잠꼬대 표기", () => {
    const r = claw(W(["잠꼬대", "드래곤클로"]), M("키키링", ["잠꼬대"], "테일아머"));
    return eq([r.reason, r.bdmg, r.pp, r.act.sleepTalkCalledMoveName], ["queenlyMajesty", 0, 1, "드래곤클로"]);
  });
  guard("D3-fix66 7': 짓궂은마음 흉내쟁이(직전 드래곤클로) vs 테일아머 / 여왕의위엄 — 막힘", () => {
    const prep = (s) => { s.lastMoveUsedId = data.getMove("드래곤클로").id; };
    const x = turn(M("레파르다스", ["흉내쟁이"], "짓궂은마음"), M("키키링", ["잠꼬대"], "테일아머"), mv("흉내쟁이"), ST, { prep });
    const y = turn(M("레파르다스", ["흉내쟁이"], "짓궂은마음"), M("달코퀸", ["잠꼬대"], "여왕의위엄"), mv("흉내쟁이"), ST, { prep });
    return eq([x.reason, x.bdmg, y.reason, y.bdmg], ["queenlyMajesty", 0, "queenlyMajesty", 0]);
  });
  guard("D3-fix66 7'b: 짓궂은마음 흉내쟁이 vs 사이코필드 접지 상대 — psychicFieldPriority", () => {
    const prep = (s) => { s.lastMoveUsedId = data.getMove("드래곤클로").id; s.field = "사이코필드"; s.fieldTurnsRemaining = 5; };
    const r = turn(M("레파르다스", ["흉내쟁이"], "짓궂은마음"), FILL(), mv("흉내쟁이"), ST, { prep });
    return eq([r.reason, r.bdmg], ["psychicFieldPriority", 0]);
  });
  const psy = (s) => { slp(s); s.field = "사이코필드"; s.fieldTurnsRemaining = 5; };
  guard("D3-fix66 8: 짓궂은마음 잠꼬대 → 드래곤클로 vs 사이코필드 접지 상대 — psychicFieldPriority", () => {
    const r = claw(W(["잠꼬대", "드래곤클로"]), FILL(), { prep: psy }); return eq([r.reason, r.bdmg], ["psychicFieldPriority", 0]);
  });
  guard("D3-fix66 8': 같은 장면, 상대가 악 타입(블래키) — psychicFieldPriority(짓궂은마음 면역보다 앞)", () => {
    const r = claw(W(["잠꼬대", "드래곤클로"]), M("블래키", ["잠꼬대"], "싱크로"), { prep: psy }); return eq([r.reason, r.bdmg], ["psychicFieldPriority", 0]);
  });
  guard("D3-fix66 9: 사이코필드 비접지 상대(부유 로토무) / 엽록소 잠꼬대 — 맞는다(대조)", () => {
    const x = claw(W(["잠꼬대", "드래곤클로"]), M("히트로토무", ["잠꼬대"], "부유"), { prep: psy });
    const y = claw(W(["잠꼬대", "드래곤클로"], "엽록소"), FILL(), { prep: psy });
    return eq([x.reason, x.bdmg > 0, y.reason, y.bdmg > 0], [null, true, null, true]);
  });
  guard("D3-fix66 9': 엽록소 잠꼬대 → 드래곤클로 vs 달코퀸 — 맞는다(대조)", () => {
    const r = claw(W(["잠꼬대", "드래곤클로"], "엽록소"), M("달코퀸", ["잠꼬대"], "여왕의위엄")); return eq([r.reason, r.bdmg > 0], [null, true]);
  });
  guard("D3-fix66 10: 우선도 0 잠꼬대 → 마하펀치 vs 테일아머 — 맞는다(회귀)", () => {
    const r = claw(W(["잠꼬대", "마하펀치"], "엽록소"), M("키키링", ["잠꼬대"], "테일아머")); return eq([r.reason, r.bdmg > 0], [null, true]);
  });
  guard("D3-fix66 11: 짓궂은마음 잠꼬대 → 순풍·대타출동 vs 테일아머 — 통과(대타 HP 지불)", () => {
    const x = claw(W(["잠꼬대", "순풍"]), M("키키링", ["잠꼬대"], "테일아머"));
    const y = claw(W(["잠꼬대", "대타출동"]), M("키키링", ["잠꼬대"], "테일아머"));
    return eq([x.reason, y.reason, y.ahp < 0], [null, null, true]);
  });
  guard("D3-fix66 11': 짓궂은마음 잠꼬대 → 도발 vs 테일아머 — 막힘(부른 변화기도)", () => {
    const r = claw(W(["잠꼬대", "도발"]), M("키키링", ["잠꼬대"], "테일아머")); return eq(r.reason, "queenlyMajesty");
  });
  guard("D3-fix66 12: 짓궂은마음 잠꼬대 → 드래곤클로 vs 달코퀸(여왕의위엄) — 막힘", () => {
    const r = claw(W(["잠꼬대", "드래곤클로"]), M("달코퀸", ["잠꼬대"], "여왕의위엄")); return eq([r.reason, r.bdmg], ["queenlyMajesty", 0]);
  });
  guard("D3-fix66 13: 막힌 다음 턴 분함의발구르기 — 막히지 않은 경우의 약 2배", () => {
    const next = (ab) => {
      const st0 = battle([W(["잠꼬대", "분함의발구르기", "드래곤클로"]), FILL()], [M("키키링", ["잠꼬대"], ab), FILL()]);
      st0.a.status = { condition: "sleep", turnsElapsed: 2 };
      const o1 = rt.runTurn(st0, ST, ST, R(0.999)); const s1 = o1.nextState ?? o1.partialResult;
      const o2 = rt.runTurn(s1, mv("분함의발구르기"), ST, R(0.999)); const s2 = o2.nextState ?? o2.partialResult;
      return s1.b.currentHp - s2.b.currentHp;
    };
    const blocked = next("테일아머"), ok = next("유연");
    return ok > 0 && blocked >= ok * 1.9 ? true : `막힌 뒤 ${blocked} / 아닌 뒤 ${ok}`;
  });
}
