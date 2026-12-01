// 8.3 D3-fix-72 (E8-72) 탁쳐서떨구기의 위력 ×1.5는 점착 보유자에게도 적용한다. 점착은 도구가 떨어지는 것만 막는다.
// Showdown 965a535: knockoff.onBasePower는 singleEvent('TakeItem', item …)이라 도구 자체의 onTakeItem만 본다(특성 점착은 안 걸림).
// 설계 `8.3-D3-fix72-탁쳐서점착설계.md` §4(시험 ①~⑨). 기대값은 Showdown 실측(Lv50·노력치 0·최대 난수, 검수 §5).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const KO = mv("탁쳐서떨구기"), WATER = "신비의물방울";
  const A = (move = "탁쳐서떨구기", item = null, ab = "까칠한피부", sp = "한카리아스") => mon(sp, [move], ab, item, P0);
  const T = (ab, item = WATER) => mon("잠만보", ["잠꼬대"], ab, item, P0);
  // A가 한 턴 때린다 → { 피해, 상대 도구, 공격측 잃은 HP }
  const hit = (a, t, ac = KO) => {
    const st = battle([a], [t]); const s = next(rt.runTurn(st, ac, IDLE, R(0.999)));
    return { dmg: st.b.currentHp - s.b.currentHp, item: s.b.currentItemId ?? null, recoil: st.a.currentHp - s.a.currentHp };
  };

  guard("D3-fix72 1: 점착 + 신비의물방울 — 탁쳐서떨구기 피해 77(먹보와 같다, 현행 52)", () => {
    const sticky = hit(A(), T("점착")).dmg, ctrl = hit(A(), T("먹보")).dmg;
    return eq([sticky, ctrl], [77, 77]);
  });
  guard("D3-fix72 2: 점착이면 도구는 떨어지지 않고, 먹보면 떨어진다", () => {
    const s = hit(A(), T("점착")).item, c = hit(A(), T("먹보")).item;
    return eq([s === null ? null : "유지", c], ["유지", null]);
  });
  guard("D3-fix72 3: 점착 + 도구 없음 — 52(배율 없음)", () => eq(hit(A(), T("점착", null)).dmg, 52));
  guard("D3-fix72 4: 제 종 메가스톤(한카리아스나이트)을 든 점착 아닌 상대 — 도구 없음과 같다(배율 없음)", () => {
    const t = (it) => mon("한카리아스", ["잠꼬대"], "모래의힘", it, P0);
    return eq(hit(A("탁쳐서떨구기", null, "까칠한피부", "한카리아스"), t("한카리아스나이트")).dmg, hit(A("탁쳐서떨구기", null, "까칠한피부", "한카리아스"), t(null)).dmg);
  });
  guard("D3-fix72 5: AI 예측(estimateMoveHits)은 점착 보유 상대에 패치 전후 같다 = 먹보와 같음(배율 없음 고정, AI 반영은 fix-79)", () => {
    const st = battle([A()], [T("점착")]), st2 = battle([A()], [T("먹보")]);
    const f = (s) => md.estimateMoveHits({ state: s, attacker: s.a, defender: s.b, defenderSide: s.sideB, attackerMovesSecond: false }, data.getMove("탁쳐서떨구기"))?.damageFraction;
    return f(st) === f(st2) ? true : `${f(st)} vs ${f(st2)}`;
  });
  guard("D3-fix72 6: 도둑질은 점착에게 도구를 못 뺏고, 트릭은 실패(양쪽 유지)", () => {
    const th = hit(A("도둑질"), T("점착"), mv("도둑질"));
    const st = battle([mon("한카리아스", ["트릭"], "까칠한피부", "생명의구슬", P0)], [T("점착")]);
    const s = next(rt.runTurn(st, mv("트릭"), IDLE, R(0.999)));
    return eq([th.item === null ? "없음" : "유지", s.a.currentItemId, s.b.currentItemId], ["유지", "생명의구슬", WATER]);
  });
  guard("D3-fix72 7: 먹보 + 신비의물방울 — 77이고 도구 제거(불변)", () => { const r = hit(A(), T("먹보")); return eq([r.dmg, r.item], [77, null]); });
  guard("D3-fix72 8: 공격측 생명의구슬 + 점착 — 피해 100, 반동 18", () => { const r = hit(A("탁쳐서떨구기", "생명의구슬"), T("점착")); return eq([r.dmg, r.recoil], [100, 18]); });
  guard("D3-fix72 9: 몰드류(틀깨기)가 점착을 뚫고 때리면 79이고 도구 제거(불변)", () => {
    const r = hit(mon("몰드류", ["탁쳐서떨구기"], "틀깨기", null, P0), T("점착"));
    return eq([r.dmg, r.item], [79, null]);
  });
}
