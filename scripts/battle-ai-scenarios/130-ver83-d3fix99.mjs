// 8.3 D3-fix-99 (검수 R1~R5) 회복봉인·지옥찌르기·중력은 부른 기술·매직미러 반사에도 걸린다, 치유파동은 봉인·방어·대타·황금몸에 막힌다.
// 설계 `8.3-D3-fix99-회복봉인누락설계.md` §2. 기대값은 Showdown 965a535 실측(자료/fix99-검수/fix99-review-run.mjs, 전 능력 포인트 0·최대 난수).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const P0 = pts();
  const mk = ([sp, ab, moves]) => mon(sp, moves, ab, null, P0);
  const GARCHOMP = ["한카리아스", "까칠한피부", ["칼춤"]];
  const vol = (f, k, turnsRemaining) => { f.volatile = { active: { ...f.volatile.active, [k]: { turnsRemaining } } }; };
  // plan: [[a 기술 번호, b 기술 번호]]. 반환 = 마지막 턴의 { st, a: a의 행동 로그, dmg: a가 준 피해 }
  const run = (a, b, p = {}, plan = [[0, 0]]) => {
    const A = [a, GARCHOMP].map(mk), B = [b, GARCHOMP].map(mk);
    let st = battle(A, B);
    if (p.hpA) st.a.currentHp = p.hpA;
    if (p.hpB) st.b.currentHp = p.hpB;
    if (p.slp) st.a.status = { condition: "sleep", turnsElapsed: 1, isRestSleep: true };
    if (p.hbA) vol(st.a, "healBlock", 5);
    if (p.hbB) vol(st.b, "healBlock", 5);
    if (p.tcA) vol(st.a, "throatChop", 2);
    if (p.tcB) vol(st.b, "throatChop", 2);
    if (p.gravity) st.gravityTurnsRemaining = 5;
    if (p.faintReserveA) st.sideA.party[1].currentHp = 0;
    let log;
    for (const [ac, bc] of plan) {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A[0].moves[ac] }, { kind: "move", move: B[0].moves[bc] }, () => 0.999);
      st = o.nextState;
      log = o.result.actions.find((x) => x.actor === "a");
    }
    return { st, a: log, dmg: log?.damage ?? 0 };
  };
  const why = (r) => [r.a.blockedReason ?? null, r.a.moveRestrictionKind ?? null];

  const SLOWBRO = ["야도란", "마이페이스", ["치유파동"]];
  const SNORLAX = (called) => ["잠만보", "두꺼운지방", ["잠꼬대", called]];
  const VILE = (called) => ["라플레시아", "엽록소", ["잠꼬대", called]];
  const COPY = ["루카리오", "정신력", ["흉내쟁이", "분함의발구르기"]];
  const PTERA = (move) => ["프테라", "프레셔", [move]];
  const ESPEON = ["에브이", "매직미러", ["칼춤"]];
  const hbSleep = { slp: true, hbA: true, hpA: 50 };

  eq("D3-fix99 1: 치유파동은 봉인 걸린 상대를 못 고친다 / 봉인 없으면 142", [run(SLOWBRO, GARCHOMP, { hbB: true, hpB: 50 }).st.b.currentHp, run(SLOWBRO, GARCHOMP, { hpB: 50 }).st.b.currentHp], [50, 142]);
  const talkRecover = run(SNORLAX("HP회복"), GARCHOMP, hbSleep);
  eq("D3-fix99 2: 봉인 잠꼬대 → HP회복 실패 / 하이퍼보이스는 나간다",
    [talkRecover.st.a.currentHp, why(talkRecover), run(SNORLAX("하이퍼보이스"), GARCHOMP, { slp: true, hbA: true }).dmg], [50, ["moveRestricted", "healBlock"], 51]);
  eq("D3-fix99 3: 봉인 흉내쟁이 → HP회복 실패", run(COPY, PTERA("HP회복"), { hbA: true, hpA: 50, hpB: 50 }).st.a.currentHp, 50);
  const revive = run(["빠르모트", "축전", ["회생의기도"]], GARCHOMP, { hbA: true, faintReserveA: true });
  eq("D3-fix99 4: 봉인 중 회생의기도 사용 불가", [why(revive), revive.st.sideA.party[1].currentHp], [["moveRestricted", "healBlock"], 0]);
  const sap = run(VILE("힘흡수"), GARCHOMP, hbSleep);
  eq("D3-fix99 5: 봉인 잠꼬대 → 힘흡수는 회복도 랭크 하락도 없다", [sap.st.a.currentHp, sap.st.b.stages.atk], [50, 2]);
  eq("D3-fix99 6: 봉인 잠꼬대 → 기가드레인 피해 0", run(VILE("기가드레인"), GARCHOMP, hbSleep).dmg, 0);
  eq("D3-fix99 7: 상대가 쓰러진 뒤에도 사유는 대상 없음이 아니라 회복봉인", why(run(VILE("기가드레인"), PTERA("추억의선물"), hbSleep)), ["moveRestricted", "healBlock"]);
  const TANTRUM = ["한카리아스", "까칠한피부", ["HP회복", "칼춤"]];
  eq("D3-fix99 8: 막힌 부른 기술은 실패 — 다음 턴 분함의발구르기 2배(대조 39)",
    [{ hbA: true }, {}].map((p) => run(COPY, TANTRUM, { ...p, hpA: 50, hpB: 100 }, [[0, 0], [1, 1]]).dmg), [76, 39]);
  const tcTalk = run(SNORLAX("하이퍼보이스"), GARCHOMP, { slp: true, tcA: true });
  const tcCopy = run(COPY, PTERA("하이퍼보이스"), { tcA: true });
  eq("D3-fix99 9: 지옥찌르기 — 잠꼬대·흉내쟁이로 부른 소리 기술 실패", [tcTalk.dmg, why(tcTalk), tcCopy.dmg, why(tcCopy)], [0, ["moveRestricted", "throatChop"], 0, ["moveRestricted", "throatChop"]]);
  const grav = run(SNORLAX("무릎차기"), GARCHOMP, { slp: true, gravity: true });
  eq("D3-fix99 10: 중력 — 잠꼬대로 부른 무릎차기 실패(중력 없으면 맞는다)", [grav.dmg, why(grav), run(SNORLAX("무릎차기"), GARCHOMP, { slp: true }).dmg > 0], [0, ["moveRestricted", "gravity"], true]);

  const pulse = run(SLOWBRO, ESPEON, { hbB: true, hpA: 50, hpB: 50 });
  const screech = run(["잠만보", "두꺼운지방", ["싫은소리"]], ESPEON, { tcB: true });
  const sing = run(["잠만보", "두꺼운지방", ["노래하기"]], ESPEON, { tcB: true });
  eq("D3-fix99 11: 매직미러 반사한 쪽이 봉인·지옥찌르기면 효과 없음(대조: 반사 치유파동 135·방어 −2)",
    [pulse.st.a.currentHp, screech.st.a.stages.def, sing.st.a.status.condition ?? null, run(SLOWBRO, ESPEON, { hpA: 50, hpB: 50 }).st.a.currentHp, run(["잠만보", "두꺼운지방", ["싫은소리"]], ESPEON).st.a.stages.def],
    [50, 0, null, 135, -2]);
  eq("D3-fix99 11b(R4): 반사한 쪽이 못 쓴 사유가 로그에 남는다", [pulse.a.bouncerRestrictionKind, screech.a.bouncerRestrictionKind, sing.a.bouncerRestrictionKind], ["healBlock", "throatChop", "throatChop"]);

  eq("D3-fix99 12: 치유파동은 방어·대타출동·황금몸에 막힌다", [
    run(SLOWBRO, PTERA("방어"), { hpB: 50 }).st.b.currentHp,
    run(SLOWBRO, PTERA("대타출동"), { hpB: 100 }).st.b.currentHp,
    run(SLOWBRO, ["타부자고", "황금몸", ["칼춤"]], { hpB: 50 }).st.b.currentHp,
  ], [50, 62, 50]);
}
