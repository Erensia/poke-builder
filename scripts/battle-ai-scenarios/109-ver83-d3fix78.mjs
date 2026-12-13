// 8.3 D3-fix-78 (E9-03·04·05 + 검수 R1~R7) 도구 효과 정합 — 멘탈허브×회복봉인·훔친 생명의구슬 반동·던진 과사열매 PP·나쁜손버릇이 가져간 구슬은 반동 없음.
// 설계 `8.3-D3-fix78-도구효과정합설계.md` §3-A·§4. 기대값은 Showdown 실측(포인트 0·최대 난수·명중 +6).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const WATER = "신비의물방울", HERB = "멘탈허브", ORB = "생명의구슬", LEPPA = "과사열매";
  const acc6 = (st) => { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; return st; };
  const run = (st, am, bm = "잠꼬대") => next(rt.runTurn(acc6(st), mv(am), mv(bm), R(0.999)));
  const hb = (side) => { side.volatile = { active: { ...side.volatile.active, healBlock: { turnsRemaining: 2 } } }; };
  const hasHb = (side) => side.volatile.active.healBlock !== undefined;
  const A = (m, item = null, ab = "까칠한피부", sp = "한카리아스") => mon(sp, [m], ab, item, P0);
  const T = (item = null, moves = ["잠꼬대"], ab = "먹보") => mon("잠만보", moves, ab, item, P0);

  // E9-03 멘탈허브 × 회복봉인
  guard("D3-fix78 1: 사이코노이즈 → 허브 보유자 — 허브 소모·회복봉인 해제 (중립 도구는 회복봉인 유지)", () => {
    const f = (item) => { const s = run(battle([A("사이코노이즈")], [T(item)]), "사이코노이즈"); return [hasHb(s.b), s.b.currentItemId ?? null]; };
    return eq([f(HERB), f(WATER)], [[false, null], [true, WATER]]);
  });
  guard("D3-fix78 2: 던진 멘탈허브 — 회복봉인 걸린 상대의 회복봉인 해제 (던진 중립 도구는 유지)", () => {
    const f = (item) => { const st = battle([A("내던지기", item)], [T()]); hb(st.b); return hasHb(run(st, "내던지기").b); };
    return eq([f(HERB), f(WATER)], [false, true]);
  });

  // E9-04 훔친 생명의구슬 반동
  const lost = (st, am) => { const hp0 = st.a.currentHp; const s = run(st, am); return [hp0 - s.a.currentHp, s.a.currentItemId ?? null]; };
  guard("D3-fix78 3: 도둑질 → 구슬 보유 잠만보 — 구슬 획득 + 최대 HP 1/10(18) 반동", () => eq(lost(battle([A("도둑질")], [T(ORB)]), "도둑질"), [18, ORB]));
  guard("D3-fix78 4: 탐내기 → 같은 장면 — 18", () => eq(lost(battle([A("탐내기")], [T(ORB)]), "탐내기"), [18, ORB]));
  guard("D3-fix78 5: 반동으로 공격자 기절 — 같은 턴(HP 1 → 0, 파티 1이면 상대 승리)", () => {
    const st = battle([A("도둑질")], [T(ORB)]); st.a.currentHp = 1;
    const r = rt.runTurn(acc6(st), mv("도둑질"), IDLE, R(0.999)); return eq([next(r).a.currentHp, r.result.winner ?? null], [0, "b"]);
  });
  guard("D3-fix78 6: 매직가드 공격자 — 반동 0(구슬은 획득)", () => eq(lost(battle([A("도둑질", null, "매직가드")], [T(ORB)]), "도둑질"), [0, ORB]));
  guard("D3-fix78 7: 상대 도구가 다른 것·없음 — 반동 0", () => eq([lost(battle([A("도둑질")], [T(WATER)]), "도둑질")[0], lost(battle([A("도둑질")], [T()]), "도둑질")[0]], [0, 0]));
  guard("D3-fix78 8: 대타 뒤의 구슬 보유자 — 훔치지 못해 반동 0", () => {
    const st = battle([A("도둑질")], [T(ORB)]); st.b.substituteHp = 100;
    return eq(lost(st, "도둑질"), [0, null]);
  });
  guard("D3-fix78 9: 불변 — 자기 구슬(hit 단계) 반동은 그대로(한카리아스 지진 → 18)", () => eq(lost(battle([A("지진", ORB)], [T()]), "지진"), [18, ORB]));
  // R7 나쁜손버릇이 가져간 구슬은 반동 없음
  guard("D3-fix78 10: R7 — 나쁜손버릇 상대에게 드래곤클로로 구슬을 뺏기면 반동 0 (대조: 특성 없음은 18)", () => {
    const f = (ab) => lost(battle([A("드래곤클로", ORB)], [mon("포푸니라", ["잠꼬대"], ab, null, P0)]), "드래곤클로")[0];
    return eq([f("나쁜손버릇"), f("먹보")], [0, 18]);
  });

  // E9-05 던진 과사열매 PP
  const pp = (before, am = "내던지기", item = LEPPA) => {
    const st = battle([A(am, item)], [T(null, ["잠꼬대", "누르기"])]); st.b.remainingPp = { ...st.b.remainingPp, ...before };
    const s = run(st, am); return [s.b.remainingPp["잠꼬대"], s.b.remainingPp["누르기"]];
  };
  guard("D3-fix78 11: 던진 과사열매 — PP [5,0] → [4,10] (0인 기술 우선)", () => eq(pp({ 잠꼬대: 5, 누르기: 0 }), [4, 10]));
  guard("D3-fix78 12: PP [5,3] → [11,3] (0 없음 → 첫 기술 +10, 최대 12 한도, 사용 후 11)", () => eq(pp({ 잠꼬대: 5, 누르기: 3 }), [11, 3]));
  guard("D3-fix78 13: PP [12,3] → [11,13] (첫 기술 최대면 둘째)", () => eq(pp({ 잠꼬대: 12, 누르기: 3 }), [11, 13]));
  guard("D3-fix78 14: 모두 최대 — PP 불변·restoredPp 키 없음", () => {
    const st = battle([A("내던지기", LEPPA)], [T(null, ["잠꼬대", "누르기"])]);
    const r = rt.runTurn(acc6(st), mv("내던지기"), IDLE, R(0.999));
    const berry = JSON.stringify(r.log ?? r).includes("restoredPp");
    return eq([pp({ 잠꼬대: 12, 누르기: 16 }), berry], [[11, 16], false]);
  });
  guard("D3-fix78 15: 변신 상태에서 맞으면 최대 PP 5 한도 (잠꼬대 3 → 5, 사용 후 4)", () => {
    const st = battle([A("내던지기", LEPPA)], [mon("메타몽", ["변신"], "유연", null, P0)]);
    const s1 = next(rt.runTurn(acc6(st), IDLE, mv("변신"), R(0.999)));
    const k = Object.keys(s1.b.remainingPp)[0]; s1.b.remainingPp = { ...s1.b.remainingPp, [k]: 3 };
    const s2 = next(rt.runTurn(acc6(s1), mv("내던지기"), IDLE, R(0.999)));
    return eq([k, s2.b.remainingPp[k]], [k, 5]);
  });
  guard("D3-fix78 16: 불변 — 던진 자뭉열매는 PP 변화 없음", () => eq(pp({ 잠꼬대: 5, 누르기: 0 }, "내던지기", "자뭉열매"), [4, 0]));
}
