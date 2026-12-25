// 8.6 A8: 방어에 성공한 다음 턴의 열불내기·분함의발구르기는 2배가 아니다.
// 설계 `8.6-A8-방어다음턴위력설계.md` §6(데미지·실패 값은 검수 §4의 Showdown `bbd68c4f` 실측, 포인트 0·난수 0.5).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const AB = { 파라블레이즈: "타오르는불꽃", 잠만보: "두꺼운지방", 타부자고: "황금몸", 하랑우탄: "텔레파시" };
  const eq = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A8 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A8 ${name}`, false, `예외: ${e.message}`); }
  };
  // turns: [a, b, 난수] — b가 1이면 교체. 벤치는 아머까오(광합성).
  const run = (a, b, turns) => {
    const side = (n, i) => {
      const moves = [...new Set(turns.map((t) => t[i]).filter((x) => x !== 1))];
      return [mon(n, moves, AB[n], null, P0), mon("아머까오", ["광합성"], "프레셔", null, P0)];
    };
    let st = battle(side(a, 0), side(b, 1));
    return turns.map(([ma, mb, r = 0.5]) => {
      const act = (m) => (m === 1 ? { kind: "switch", toIndex: 1 } : { kind: "move", move: M(m) });
      const out = rt.runTurn(st, act(ma), act(mb), () => r);
      st = out.nextState;
      // 지휘로 두 번 움직이면 마지막 행동이 그 턴의 결과다
      const by = (k) => out.result.actions.findLast((e) => e.actor === k);
      return { st, a: by("a"), b: by("b") };
    });
  };
  const P = "파라블레이즈", Z = "잠만보", G = "타부자고";
  const H = "광합성", C = "흑안개", R = "열불내기", T = "분함의발구르기", D = "방어";
  const failed = (log, i) => !!log[i].st.a.lastTurnMoveFailed;
  const dmg = (a, b, turns) => run(a, b, turns).at(-1).a.damage;

  for (const m of [D, "판별", "버티기", "킹실드", "니들가드", "토치카", "패스트가드"]) eq(`01~07 ${m} → 상대 광합성은 실패 아님`, false, () => failed(run(P, Z, [[m, H]]), 0));

  eq("08 방어 → 흑안개 → 열불내기", 39, () => dmg(P, Z, [[D, C], [R, C]]));
  eq("09 방어 → 광합성 → 분함의발구르기", 53, () => dmg(P, Z, [[D, H], [T, C]]));
  eq("10 상대 교체(내가 마지막)는 실패", true, () => failed(run(P, Z, [[D, 1]]), 0));
  eq("11 방어 굴림 실패 → 열불내기는 2배", 79, () => dmg(P, Z, [[D, C], [D, C], [R, C]]));
  eq("12 뒤에 남은 행동이 없는 방어는 실패", true, () => failed(run(Z, P, [[D, D]]), 0));
  eq("13 길동무 연속은 실패", [false, true], () => {
    const log = run(P, Z, [["길동무", C], ["길동무", C]]);
    return [failed(log, 0), failed(log, 1)];
  });
  eq("14 방어 턴의 protectFailed(문구)는 그대로", true, () => run(P, Z, [[D, H]])[0].a.protectFailed);

  eq("15 타부자고 상대 방어 → 열불내기", 116, () => dmg(P, G, [[D, "누르기"], [R, C]]));
  eq("16 타부자고 상대 스텔스록 → 열불내기", 116, () => dmg(P, G, [["스텔스록", "누르기"], [R, C]]));
  eq("17 황금몸에 막힌 도깨비불은 실패(2배)", ["황금몸", 236], () => {
    const log = run(P, G, [["도깨비불", "누르기"], [R, C]]);
    return [log[0].a.goodAsGoldBlockedByAbilityName, log[1].a.damage];
  });
  eq("18 타부자고 앞 칼춤에 황금몸 표시 없음", undefined, () => run(P, G, [["칼춤", "누르기"]])[0].a.goodAsGoldBlockedByAbilityName);
  eq("19 지휘 패스트가드는 마지막 행동으로 판정", 80, () => dmg(Z, "하랑우탄", [["패스트가드", C], ["패스트가드", "지휘", 0.1], [T, C]]));
}
