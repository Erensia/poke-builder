// 8.3 D3-fix-109 — 잠꼬대 후보는 Showdown처럼 nosleeptalk·charge만 빼고(사용 조건 기술은 후보), 부른 기술도 사용 조건을 판정한다. S6은 시험만.
// 설계 `8.3-D3-fix109-잠꼬대후보와부른기술게이트설계.md` §2, 장면은 검수 G1·S6·X1~X6(Showdown 965a535 실측). a = 잠든 쪽.
export default async function ({ server, mon, battle, pts, check, ev, opt }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const LAX = ["잠만보", "두꺼운지방"], EEV = ["에브이", "싱크로"], SLOW = ["브리무음", "매직미러"];
  // a의 기술 0번(잠꼬대 등)과 b의 기술 0번을 turns번 쓴다
  const run = (a, aMoves, b, bMoves, p = {}) => {
    const A = mon(a[0], aMoves, a[1], null, pts()), B = mon(b[0], bMoves, b[1], null, pts());
    const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
    let st = battle([A, spare()], [B, spare()]);
    if (p.awake !== true) st.a.status = { condition: "sleep", turnsElapsed: 0, sleepTurns: 3 };
    if (p.hp) st.a.currentHp = Math.floor(st.a.maxHp * p.hp);
    const turns = [];
    for (let i = 0; i < (p.turns ?? 1); i++) {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
      st = o.nextState;
      const by = (k) => o.result.actions.find((x) => x.actor === k);
      turns.push({ a: by("a"), b: by("b") });
    }
    return { st, turns };
  };
  // [부른 기술, 피해 여부, 막힘 사유]
  const sum = (x) => [x.sleepTalkCalledMoveName ?? null, (x.damage ?? 0) > 0, x.blockedReason ?? null];
  const talk = (moves, p) => sum(run(LAX, ["잠꼬대", ...moves], LAX, ["명상"], p).turns[0].a);

  eq("D3-fix109 1: [잠꼬대, 속이기] — 속이기 명중", talk(["속이기"]).slice(0, 2), ["속이기", true]);
  eq("D3-fix109 2: [잠꼬대, 비장의무기] — 잠꼬대 슬롯이 사용으로 쳐져 성공", talk(["비장의무기"]).slice(0, 2), ["비장의무기", true]);
  eq("D3-fix109 3: [잠꼬대, 토해내기] 비축 없음 — 실패, 피해 0", talk(["토해내기"]), ["토해내기", false, "usageCondition"]);
  eq("D3-fix109 4: [잠꼬대, 전광쌍격] 전기 타입 아님 — 실패, 피해 0", talk(["전광쌍격"]), ["전광쌍격", false, "usageCondition"]);
  const sucker = run(LAX, ["잠꼬대", "기습"], EEV, ["명상"]).turns[0].a;
  eq("D3-fix109 5: [잠꼬대, 기습] 상대가 먼저 변화기 — 기습 호출 후 실패", sum(sucker).slice(0, 2), ["기습", false]);
  const fake = run(LAX, ["잠꼬대", "속이기"], LAX, ["명상"], { turns: 2 }).turns;
  eq("D3-fix109 6: [잠꼬대, 속이기] 2턴 연속 — 1턴 명중, 2턴 실패", [sum(fake[0].a).slice(0, 2), sum(fake[1].a).slice(0, 2)], [["속이기", true], ["속이기", false]]);
  for (const m of ["힘껏펀치", "소란피기", "부리캐논"]) eq(`D3-fix109 7: [잠꼬대, ${m}] — 후보 없음, 실패`, talk([m]), [null, false, "usageCondition"]);

  const copyAwake = run(LAX, ["잠꼬대"], SLOW, ["흉내쟁이"], { awake: true }).turns[0];
  eq("D3-fix109 8a(S6): 깨어 있는 잠꼬대 → 상대 흉내쟁이 — 둘 다 실패", [copyAwake.a.blockedReason ?? null, copyAwake.b.blockedReason ?? null, (copyAwake.b.damage ?? 0) > 0], ["usageCondition", "usageCondition", false]);
  const copyDance = run(LAX, ["잠꼬대", "칼춤"], SLOW, ["흉내쟁이"]);
  eq("D3-fix109 8b(S6): 잠꼬대→칼춤 → 상대 흉내쟁이는 칼춤", [copyDance.turns[0].b.copycatCalledMoveName, copyDance.st.b.stages.atk], ["칼춤", 2]);

  eq("D3-fix109 9: [잠꼬대, 코골기] — 코골기 명중", talk(["코골기"]).slice(0, 2), ["코골기", true]);
  eq("D3-fix109 10: [잠꼬대, 기습] 빠른 쪽·상대 공격기 — 기습 명중", sum(run(EEV, ["잠꼬대", "기습"], LAX, ["누르기"]).turns[0].a).slice(0, 2), ["기습", true]);
  // 힘껏펀치는 후보가 아니라 비장의무기만 나오고, 힘껏펀치를 안 써서 실패
  eq("D3-fix109 11: [잠꼬대, 비장의무기, 힘껏펀치] — 비장의무기 실패", talk(["비장의무기", "힘껏펀치"]), ["비장의무기", false, "usageCondition"]);
  const rest = run(LAX, ["잠꼬대", "잠자기"], LAX, ["명상"], { hp: 0.5 });
  eq("D3-fix109 12: [잠꼬대, 잠자기] HP 절반 — 잠자기 실패·회복 없음·수면 턴 유지",
    [rest.turns[0].a.sleepTalkCalledMoveName, rest.st.a.currentHp === Math.floor(rest.st.a.maxHp * 0.5), rest.st.a.status.condition, rest.st.a.status.sleepTurns],
    ["잠자기", true, "sleep", 3]);
  const uproar = run(LAX, ["잠꼬대", "소란피기"], LAX, ["명상"]);
  eq("D3-fix109 13: [잠꼬대, 소란피기] — 실패, 깨지 않음", [uproar.turns[0].a.blockedReason, uproar.st.a.status.condition], ["usageCondition", "sleep"]);

  // AI: 사용 조건 기술(토해내기, 비축 없음)은 후보지만 성공률 0 — 변화기(칼춤)가 낀 후보와 처치 턴이 같다(전에는 토해내기가 후보에서 빠져 더 짧았다)
  const killTurns = (moves) => {
    const st = battle([mon("잠만보", ["잠꼬대", ...moves], null, null, pts({ hp: 32, atk: 32 }))], [mon("한카리아스", ["역린"], null, null, pts())]);
    st.a.status = { condition: "sleep", turnsElapsed: 1, sleepTurns: 3 };
    return opt(ev.evaluateOptions(st, "a"), "잠꼬대")?.hitsToKill.expected;
  };
  const spit = killTurns(["누르기", "토해내기"]), dance = killTurns(["누르기", "칼춤"]);
  check("D3-fix109 AI: 토해내기(사용 불가)는 성공률 0인 후보", Number.isFinite(spit) && spit === dance, `토해내기 ${spit} 칼춤 ${dance}`);
}
