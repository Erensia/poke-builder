// 8.3 D3-fix-93 (E10-16 + 검수 R1~R7) 드래곤테일·배대뒤치기는 대타를 맞히면(남든 깨지든) 상대를 끌어내지 못한다.
// 설계 `8.3-D3-fix93-강제교체대타설계.md` §4. 기대값은 Showdown 실측. 울부짖기·날려버리기(bypasssub)·틈새포착은 대타를 지나 본체에 닿아 교체한다.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const Z = "잠꼬대", SUB = "대타출동";
  const M = (sp, ab, moves, item = null) => mon(sp, [...new Set([...moves, Z])], ab, item, P0);
  const RES = () => M("잠만보", "먹보", []);
  // plan: [[a 기술, b 기술?], ...] → 마지막 턴의 교체 수·방어측 상태. 예비는 기본 1마리
  const play = (A, B, plan, reserve = true) => {
    let st = battle(reserve ? [A, M("한카리아스", "먹보", [])] : [A], reserve ? [B, RES()] : [B]);
    let last;
    for (const [a, b = Z] of plan) { last = rt.runTurn(st, mv(a), mv(b), () => 0.5); st = last.nextState; }
    return { st, switches: last.result.switches.length, sub: st.b.substituteHp ?? 0 };
  };
  const hit = (move, def, { ab = "먹보", reserve = true, aItem = null, bItem = null } = {}) =>
    play(M("한카리아스", ab, [move], aItem), M(def, "먹보", [SUB], bItem), [[Z, SUB], [move]], reserve);

  guard("D3-fix93 1: 대타가 남는 타(아머까오) — 드래곤테일·배대뒤치기 모두 교체 없음, 대타만 깎임", () => {
    const r = ["드래곤테일", "배대뒤치기"].map((m) => { const x = hit(m, "아머까오"); return [x.switches, x.sub > 0, x.st.b.currentHp === x.st.b.maxHp - Math.floor(x.st.b.maxHp / 4)]; });
    return eq(r, [[0, true, true], [0, true, true]]);
  });
  guard("D3-fix93 2: 대타가 깨지는 타(잠만보·라이츄) — 교체 없음, 대타 소멸, 본체 HP 그대로", () => {
    const r = ["잠만보", "라이츄"].map((d) => { const x = hit("드래곤테일", d); return [x.switches, x.sub, x.st.b.currentHp === x.st.b.maxHp - Math.floor(x.st.b.maxHp / 4)]; });
    return eq(r, [[0, 0, true], [0, 0, true]]);
  });
  guard("D3-fix93 2b: 대타가 깨진 다음 턴 다시 드래곤테일 → 교체됨", () => {
    const x = play(M("한카리아스", "먹보", ["드래곤테일"]), M("라이츄", "먹보", [SUB]), [[Z, SUB], ["드래곤테일"], ["드래곤테일"]]);
    return eq(x.switches, 1);
  });
  guard("D3-fix93 3: 울부짖기·날려버리기 → 대타 있어도 교체됨(불변)", () =>
    eq(["울부짖기", "날려버리기"].map((m) => hit(m, "아머까오").switches), [1, 1]));
  guard("D3-fix93 4: 대타 없음 → 교체됨 / 예비 없음 → 교체 없음 / 대타 있고 예비 없음 → 교체 없음(불변)", () => {
    const none = play(M("한카리아스", "먹보", ["드래곤테일"]), M("아머까오", "먹보", []), [["드래곤테일"]]);
    const noRes = play(M("한카리아스", "먹보", ["드래곤테일"]), M("아머까오", "먹보", []), [["드래곤테일"]], false);
    return eq([none.switches, noRes.switches, hit("드래곤테일", "아머까오", { reserve: false }).switches], [1, 0, 0]);
  });
  guard("D3-fix93 5: 틈새포착 사용자의 드래곤테일 → 대타를 지나 본체 적중·교체됨(불변)", () =>
    eq(hit("드래곤테일", "아머까오", { ab: "틈새포착" }).switches, 1));
  guard("D3-fix93 6: 대타 + 레드카드·탈출버튼 보유 방어측 → 아무도 교체하지 않고 도구도 그대로", () => {
    const r = ["레드카드", "탈출버튼"].map((it) => { const x = hit("드래곤테일", "아머까오", { bItem: it }); return [x.switches, x.st.b.currentItemId]; });
    return eq(r, [[0, "레드카드"], [0, "탈출버튼"]]);
  });
}
