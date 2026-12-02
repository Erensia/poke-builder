// 8.3 D3-fix-83 (E10-04 + 검수 R1~R6 + 결정 1·2) 철제광선 자해는 반올림(홀수 최대 HP에서 +1), 탈에 막히면 자해 없음, 조개껍질방울은 쓰러진 사용자를 회복하지 않는다.
// Showdown steelbeam.mindBlownRecoil → Math.round(maxhp/2), totalDamage 0이면 반동 없음, heal()은 !hp면 실패. 설계 `8.3-D3-fix83-철제광선반올림설계.md` §3-A·§4.
// 기대값은 Showdown 실측(포인트 0·최대 난수, 상대 잠만보).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const next = (o) => o.nextState ?? o.partialResult;
  const BEAM = "철제광선", IDLE = "잠꼬대";
  const acc6 = (st) => { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; return st; };
  const A = (sp = "한카리아스", item = null, ab = "까칠한피부", moves = [BEAM]) => mon(sp, moves, ab, item, P0);
  const T = (sp = "잠만보", ab = "먹보", moves = [IDLE], item = null) => mon(sp, moves, ab, item, P0);
  // 한 턴: [사용자 HP 변화, 최대 HP, 사용자 행동 로그, 다음 상태]
  const play = (st, am = BEAM, bm = IDLE, rnd = 0.999, bare = false) => {
    if (!bare) acc6(st); const a0 = st.a.currentHp; const o = rt.runTurn(st, mv(am), mv(bm), R(rnd)); const s = next(o);
    return { d: s.a.currentHp - a0, max: st.a.maxHp, act: (o.result.actions ?? []).find((x) => x.actor === "a"), s, o };
  };
  const self = (sp, t = {}) => { const r = play(battle([A(sp)], [T(t.sp, t.ab, t.moves)])); return [r.max, -r.d - 0]; };

  guard("D3-fix83 1: 한카리아스(HP 183) 철제광선 자해 92·로그 selfDamageOnUse 92 (현행 91)", () => {
    const r = play(battle([A()], [T()])); return eq([r.max, r.s.a.currentHp - (r.max) === -92, r.act?.selfDamageOnUse], [183, true, 92]);
  });
  guard("D3-fix83 2: 짝수 최대 HP는 절반 그대로 — 두드리짱 160 → 80, 타부자고 162 → 81", () => eq([self("두드리짱"), self("타부자고")], [[160, 80], [162, 81]]));
  guard("D3-fix83 3: 홀수 최대 HP는 반올림 — 메타그로스 155 → 78, 입치트 125 → 63, 대도각참 175 → 88", () => eq([self("메타그로스"), self("입치트"), self("대도각참")], [[155, 78], [125, 63], [175, 88]]));
  guard("D3-fix83 4: 매직가드 0 / 돌머리 92", () => eq([play(battle([A("한카리아스", null, "매직가드")], [T()])).d, play(battle([A("한카리아스", null, "돌머리")], [T()])).d], [0, -92]));
  guard("D3-fix83 5: 상대 방어·빗나감(명중 보정 없이 난수 0.999)도 자해 92", () => {
    const g = play(battle([A()], [T("잠만보", "먹보", ["방어"])]), BEAM, "방어").d;
    const miss = play(battle([A()], [T()]), BEAM, IDLE, 0.999, true).d; return eq([g, miss], [-92, -92]);
  });
  guard("D3-fix83 6: 사용자 HP 36 → 자해 36·기절", () => { const st = battle([A()], [T()]); st.a.currentHp = 36; const r = play(st); return eq([r.d, r.s.a.currentHp], [-36, 0]); });
  guard("D3-fix83 7: 자뭉열매(홀수 최대 HP, 풀피) — 자해 92 → HP 91에서 열매 발동 +45, 최종 HP 136(현행 92·열매 남음)", () => {
    const r = play(battle([A("한카리아스", "자뭉열매")], [T()])); return eq([r.s.a.currentHp, r.s.a.currentItemId ?? null], [136, null]);
  });
  guard("D3-fix83 8: 짝수(두드리짱 160) + 자뭉열매 — 자해 80 → +40(현행과 같음)", () => { const r = play(battle([A("두드리짱", "자뭉열매")], [T()])); return eq(r.s.a.currentHp, 160 - 80 + 40); });
  guard("D3-fix83 9: 결정 1 — 따라큐(탈)에 막힌 철제광선은 자해 0·로그 자해 없음, 2턴째 92", () => {
    const st = battle([A()], [T("따라큐", "탈")]); const r1 = play(st); const r2 = play(r1.s);
    return eq([r1.d, r1.act?.selfDamageOnUse ?? 0, r2.d], [0, 0, -92]);
  });
  guard("D3-fix83 10: 결정 1 — 탈에 막혔을 때 사용자 HP 36이어도 생존(실제로 줄어든 HP 기준 복구)", () => {
    const st = battle([A()], [T("따라큐", "탈")]); st.a.currentHp = 36; const r = play(st); return eq([r.d, r.s.a.currentHp], [0, 36]);
  });
  guard("D3-fix83 11: 결정 2 — 조개껍질방울 + 사용자 HP 36(철제광선)·HP 10(이판사판태클): 둘 다 기절, 회복 0", () => {
    const beam = battle([A("한카리아스", "조개껍질방울")], [T()]); beam.a.currentHp = 36;
    const take = battle([A("한카리아스", "조개껍질방울", "까칠한피부", ["이판사판태클"])], [T()]); take.a.currentHp = 10;
    const r1 = play(beam), r2 = play(take, "이판사판태클"); return eq([r1.s.a.currentHp, r2.s.a.currentHp], [0, 0]);
  });
  guard("D3-fix83 12: 불변 — 조개껍질방울 생존 사용자의 회복은 그대로(드레인펀치류 아닌 일반 공격 HP 절반)", () => {
    const st = battle([A("한카리아스", "조개껍질방울", "까칠한피부", ["지진"])], [T()]); st.a.currentHp = 100; const r = play(st, "지진"); return eq(r.d > 0, true);
  });
}
