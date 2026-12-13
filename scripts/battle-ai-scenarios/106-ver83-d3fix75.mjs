// 8.3 D3-fix-75 (E8-74·E8-75 + E8-76 큰뿌리, 검수 R1~R6) 힘흡수 — 해감액이면 회복 대신 사용자 피해, 상대 공격 −6이면 실패(랭크 변화도 없음), 큰뿌리는 회복만 ×1.3.
// Showdown strengthsap.onHit(−6이면 false)·liquidooze.onSourceTryHeal(strengthsap 포함)·bigroot.onTryHeal(strengthsap 포함). 설계 `8.3-D3-fix75-힘흡수설계.md` §4(시험 ①~⑭).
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
  // 한 턴: a 힘흡수 · b 가만히(또는 지정). hp0로 a의 시작 HP를, bAtk로 상대 공격 랭크를 정한다. → { gain(음수=손실), 상대 atk 랭크, 로그 }
  const play = (a, b, { hp, bAtk, bAct = IDLE } = {}) => {
    const st = battle([a], [b]); if (hp !== undefined) st.a.currentHp = hp; if (bAtk !== undefined) st.b.stages = { ...st.b.stages, atk: bAtk };
    const hp0 = st.a.currentHp, max = st.a.maxHp;
    const o = rt.runTurn(st, SAP, bAct, R(0.5)); const s = next(o);
    const act = (o.result.actions ?? []).find((x) => x.actor === "a");
    return { gain: s.a.currentHp - hp0, atk: s.b.stages.atk, hp: s.a.currentHp, max, act, o, s };
  };
  const MAX = battle([A()], [T()]).a.maxHp;

  guard("D3-fix75 1: HP 150 × 해감액 — 회복 대신 피해 130(생존), 상대 공격 −1, 해감액 이름", () => {
    const r = play(A(), T("해감액"), { hp: 150 });
    return eq([r.gain, r.atk, r.act?.liquidOozeDamage, r.act?.liquidOozeAbilityName], [-130, -1, 130, "해감액"]);
  });
  guard("D3-fix75 2: 반 HP(91) × 먹보 — 회복(최대 HP까지 +92)", () => eq(play(A(), T(), { hp: 91 }).gain, MAX - 91));
  guard("D3-fix75 3: 풀 HP × 해감액 — 피해 130", () => eq(play(A(), T("해감액")).gain, -130));
  guard("D3-fix75 4: 반 HP(91) × 해감액 — 피해 91로 기절(selfFainted)", () => {
    const r = play(A(), T("해감액"), { hp: 91 });
    return eq([r.hp, r.gain, r.o.result?.forcedSwitch?.a !== undefined || r.act?.selfFainted === true || r.s.a.currentHp === 0], [0, -91, true]);
  });
  guard("D3-fix75 5: 회복봉인 사용자 — 힘흡수 불발, HP·랭크 변화 없음(회귀)", () => {
    const st = battle([A()], [T("해감액")]); st.a.currentHp = 100; st.a.volatile = { ...st.a.volatile, active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 3 } } };
    const s = next(rt.runTurn(st, SAP, IDLE, R(0.5)));
    return eq([s.a.currentHp, s.b.stages.atk], [100, 0]);
  });
  guard("D3-fix75 6: 상대 공격 −5 — 변화 전 실능 기준 회복(+37), 상대 −6", () => {
    const r = play(A(), T(), { hp: 100, bAtk: -5 });
    return eq([r.gain, r.atk], [37, -6]);
  });
  guard("D3-fix75 7: 상대 공격 −6 — 회복 0, 랭크 −6 유지(현행 +32)", () => {
    const r = play(A(), T(), { hp: 100, bAtk: -6 });
    return eq([r.gain, r.atk], [0, -6]);
  });
  guard("D3-fix75 8: −6 + 해감액 — 피해도 회복도 없음", () => eq(play(A(), T("해감액"), { hp: 100, bAtk: -6 }).gain, 0));
  guard("D3-fix75 9: 기가드레인 × 해감액 — 힘흡수 변경과 무관하게 피해(불변)", () => {
    const st = battle([mon("한카리아스", ["기가드레인"], "까칠한피부", null, P0)], [T("해감액")]); st.a.currentHp = 150;
    const s = next(rt.runTurn(st, mv("기가드레인"), IDLE, R(0.5)));
    return s.a.currentHp < 150 ? true : `HP ${s.a.currentHp}`;
  });
  guard("D3-fix75 10: 방어 — 막히면 변화 없음", () => {
    const r = play(A(), T("먹보", ["방어"]), { hp: 100, bAct: mv("방어") });
    return eq([r.gain, r.atk], [0, 0]);
  });
  guard("D3-fix75 11: 칼라마네로(심술꾸러기) 공격 −6 — 회복 0, 랭크 −6 유지(−5로 뒤집히면 안 됨)", () => {
    const r = play(A(), mon("칼라마네로", ["잠꼬대"], "심술꾸러기", null, P0), { hp: 100, bAtk: -6 });
    return eq([r.gain, r.atk], [0, -6]);
  });
  guard("D3-fix75 12: HP 10 + 큰뿌리 — 회복 ×1.3(+169), 상대 −5면 +48 / 큰뿌리 없으면 +130", () => {
    const g = (item, bAtk) => play(A(item), T(), { hp: 10, bAtk }).gain;
    return eq([g("큰뿌리", 0), g("큰뿌리", -5), g(null, 0)], [169, 48, 130]);
  });
  guard("D3-fix75 13: 풀 HP + 큰뿌리 × 해감액 — 피해 130(1.3배 아님)", () => eq(play(A("큰뿌리"), T("해감액")).gain, -130));
  guard("D3-fix75 14: −6 실패 표시 — strengthSapFailed(−6일 때만)", () => {
    const f = (bAtk) => play(A(), T(), { hp: 100, bAtk }).act?.strengthSapFailed === true;
    return eq([f(-6), f(-5), f(0)], [true, false, false]);
  });
}
