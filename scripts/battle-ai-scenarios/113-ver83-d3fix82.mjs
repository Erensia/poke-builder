// 8.3 D3-fix-82 (E10-03 + 검수 R1~R6) 힘흡수 — 해감액·큰뿌리·−6 실패는 fix-75에서 이미 구현. 남은 차이: 매직가드 사용자는 해감액 피해를 받지 않는다(Showdown magicguard.onDamage).
// 설계 `8.3-D3-fix82-힘흡수회복설계.md` §3-A·§4. 기대값은 Showdown 실측(포인트 0·최대 난수). fix-75와 겹치는 장면(106번)은 다시 쓰지 않는다.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const SAP = mv("힘흡수");
  const A = (item = null, ab = "까칠한피부") => mon("한카리아스", ["힘흡수", "잠꼬대"], ab, item, P0);
  const T = (ab = "먹보", moves = ["잠꼬대"]) => mon("잠만보", moves, ab, null, P0);
  const play = (a, b, { hp, setup } = {}) => {
    const st = battle([a], [b]); if (hp !== undefined) st.a.currentHp = hp; if (setup) setup(st);
    const hp0 = st.a.currentHp; const o = rt.runTurn(st, SAP, IDLE, R(0.5)); const s = next(o);
    const act = (o.result.actions ?? []).find((x) => x.actor === "a");
    return { gain: s.a.currentHp - hp0, atk: s.b.stages.atk, act, s };
  };

  guard("D3-fix82 1: 매직가드 사용자 × 해감액 풀피 — HP 변화 0·상대 공격 −1·해감액 피해 줄 없음 (현행 −130)", () => {
    const r = play(A(null, "매직가드"), T("해감액"));
    return eq([r.gain, r.atk, r.act?.liquidOozeDamage ?? 0], [0, -1, 0]);
  });
  guard("D3-fix82 2: 매직가드 사용자 × 일반 상대 HP 절반 — 회복(최대 HP까지 +92, 회귀)", () => {
    const max = battle([A()], [T()]).a.maxHp; const r = play(A(null, "매직가드"), T(), { hp: 91 });
    return eq(r.gain, max - 91);
  });
  guard("D3-fix82 3: 틀깨기 사용자 × 해감액 — 무시되지 않고 −130(회귀)", () => eq(play(A(null, "틀깨기"), T("해감액")).gain, -130));
  guard("D3-fix82 4: 상대 대타 뒤 힘흡수 — 일반·해감액 모두 HP 변화 0·상대 공격 0(회귀)", () => {
    const sub = (st) => { st.b.substituteHp = 50; };
    const n = play(A(), T(), { hp: 91, setup: sub }), o = play(A(), T("해감액"), { setup: sub });
    return eq([n.gain, n.atk, o.gain, o.atk], [0, 0, 0, 0]);
  });
  guard("D3-fix82 5: 해감액, 사용자 HP 80 — −80으로 기절(회귀)", () => { const r = play(A(), T("해감액"), { hp: 80 }); return eq([r.gain, r.s.a.currentHp], [-80, 0]); });
  guard("D3-fix82 6: HP 20% + 큰뿌리 — 회복 +147(회귀)", () => {
    const max = battle([A()], [T()]).a.maxHp; const hp = Math.floor(max * 0.2); const r = play(A("큰뿌리"), T(), { hp });
    return eq(r.gain, Math.min(max - hp, 147));
  });
}
