// 8.3 D3-fix-104 — 흉내쟁이가 충전·사용 조건 기술을 부른다, 직전 기술 기록, 구애·질풍날개 × 충전.
// 설계 `8.3-D3-fix104-흉내쟁이충전기설계.md`, 장면은 검수 §1·§7(Showdown 965a535 실측). a = 상대, b = 흉내쟁이 쪽.
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const GHOST = ["팬텀", "부유"], LIE = ["레파르다스", "유연"], PRANK = ["레파르다스", "짓궂은마음"], BIG = ["잠만보", "두꺼운지방"], ARMOR = ["키키링", "테일아머"];
  const run = ([an, aa], aMoves, [bn, ba], bMoves, plan, p = {}) => {
    const A = mon(an, aMoves, aa, p.aItem ?? null, pts()), B = mon(bn, bMoves, ba, p.bItem ?? null, pts());
    let st = battle([A], [B]);
    if (p.last) st.lastMoveUsedId = p.last;
    if (p.sun) { st.weather = "쾌청"; st.weatherTurnsRemaining = 5; }
    if (p.snow) { st.weather = "눈"; st.weatherTurnsRemaining = 5; }
    if (p.psy) { st.field = "사이코필드"; st.fieldTurnsRemaining = 5; }
    if (p.gravity) st.gravityTurnsRemaining = 5;
    if (p.bActed) st.b.hasActedSinceSwitchIn = true;
    if (p.bLock) st.b.choiceLockedMoveId = p.bLock;
    const turns = plan.map(([i, j]) => {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[i] }, { kind: "move", move: B.moves[j] }, () => 0.999);
      st = o.nextState;
      const by = (k) => o.result.actions.find((x) => x.actor === k);
      return { a: by("a"), b: by("b"), charging: st.b.chargingMoveId ?? null, pp: st.b.remainingPp["흉내쟁이"] };
    });
    return { st, turns };
  };
  const max = data.getMove("흉내쟁이").pp;
  const copy = ["흉내쟁이", "칼춤"];
  const dmg = (x) => x.damage > 0;

  const zero = run(GHOST, ["솔라빔", "칼춤"], LIE, copy, [[0, 0], [1, 0]]);
  eq("D3-fix104 1·12: 상대가 준비한 솔라빔을 같은 턴에 준비(로그에 흉내쟁이)", [zero.turns[0].charging, zero.turns[0].b.copycatCalledMoveName, max - zero.turns[0].pp], ["솔라빔", "솔라빔", 1]);
  eq("D3-fix104 2: 2턴째 발사, PP 추가 소모 없음", [zero.turns[1].b.move.id, dmg(zero.turns[1].b), max - zero.turns[1].pp], ["솔라빔", true, 1]);
  const sunny = run(BIG, ["칼춤"], LIE, copy, [[0, 0]], { last: "솔라빔", sun: true });
  eq("D3-fix104 3: 맑음이면 바로 발사", [sunny.turns[0].charging, dmg(sunny.turns[0].b)], [null, true]);
  const meteor = run(BIG, ["칼춤"], LIE, copy, [[0, 0]], { last: "메테오빔" });
  eq("D3-fix104 4: 메테오빔 — 특공 +1 후 준비", [meteor.st.b.stages.spa, meteor.turns[0].charging], [1, "메테오빔"]);
  const fly = run(GHOST, ["공중날기"], LIE, copy, [[0, 0], [0, 0]]);
  eq("D3-fix104 5: 공중날기 — 2턴째 상대 공격 빗나감, 내 공중날기 명중", [fly.turns[1].a.hit, dmg(fly.turns[1].b)], [false, true]);
  const grav = run(BIG, ["칼춤"], LIE, copy, [[0, 0]], { last: "공중날기", gravity: true });
  eq("D3-fix104 6: 중력 중에는 막히고 준비하지 않는다", [grav.turns[0].b.moveRestrictionKind, grav.turns[0].charging], ["gravity", null]);
  const prank = (p, def = ARMOR) => {
    const r = run(def, ["칼춤"], PRANK, copy, [[0, 0], [0, 1]], { last: "솔라빔", ...p });
    return [r.turns[0].charging, r.turns[0].b.blockedReason ?? null, dmg(r.turns[1].b)];
  };
  eq("D3-fix104 8: 짓궂은마음 흉내쟁이 → 테일아머: 준비·발사", prank(), ["솔라빔", null, true]);
  eq("D3-fix104 9: 사이코필드도 같다", prank({ psy: true }, ["키키링", "두꺼운지방"]), ["솔라빔", null, true]);
  eq("D3-fix104 10: 맑음(준비 생략)은 테일아머에 막힘", prank({ sun: true }).slice(0, 2), [null, "queenlyMajesty"]);
  const press = run(["잠만보", "프레셔"], ["칼춤"], LIE, copy, [[0, 0], [0, 1]], { last: "솔라빔" });
  eq("D3-fix104 11: 프레셔 — 흉내쟁이 PP −2, 2턴째 변화 없음", [max - press.turns[0].pp, max - press.turns[1].pp, "솔라빔" in press.st.b.remainingPp], [2, 2, false]);
  const disable = run(BIG, ["사슬묶기", "칼춤"], LIE, copy, [[0, 0], [1, 0]], { last: "솔라빔" });
  eq("D3-fix104 13: 준비 뒤 사슬묶기는 흉내쟁이를 묶고 2턴째는 발사", [disable.turns[0].a.setDisabledMoveName, dmg(disable.turns[1].b)], ["흉내쟁이", true]);
  const slow = run(BIG, ["흉내쟁이"], LIE, ["솔라빔"], [[0, 0]]);
  eq("D3-fix104 14: 직접 준비한 솔라빔도 상대 흉내쟁이가 따라 한다", slow.st.a.chargingMoveId ?? null, "솔라빔");

  const choice = run(GHOST, ["칼춤"], LIE, copy, [[0, 0], [0, 0]], { last: "솔라빔", bItem: "구애스카프" });
  eq("D3-fix104 R3: 구애 + 흉내쟁이 → 2턴째 실패", [choice.turns[1].b.blockedReason, choice.turns[1].b.damage, choice.turns[1].charging, max - choice.turns[1].pp], ["usageCondition", 0, null, 1]);
  const direct = run(GHOST, ["칼춤"], LIE, ["솔라빔"], [[0, 0], [0, 0]], { bItem: "구애스카프", bLock: "칼춤" });
  eq("D3-fix104 R3 대조: 부르는 기술이 아닌 고정에는 걸지 않는다", [direct.turns[1].b.blockedReason ?? null, dmg(direct.turns[1].b)], [null, true]);
  const gale = run(ARMOR, ["칼춤"], ["파이어로", "질풍날개"], ["공중날기"], [[0, 0], [0, 0]]);
  eq("D3-fix104 S-a: 질풍날개 공중날기 — 1턴째 준비, 2턴째 테일아머", [gale.turns[0].charging, gale.turns[1].b.blockedReason], ["공중날기", "queenlyMajesty"]);
  const future = run(GHOST, ["미래예지"], LIE, copy, [[0, 0]], { last: "칼춤" });
  eq("D3-fix104 S-b: 미래예지 직후 흉내쟁이는 미래예지", future.turns[0].b.copycatCalledMoveName, "미래예지");
  eq("D3-fix104 S-b: 부른 미래예지도 즉시 피해 없이 예약", [future.turns[0].b.damage, future.turns[0].b.futureSightSet, !!future.st.sideA.futureSight], [0, true, true]);
  const failed = run(BIG, ["흉내쟁이"], LIE, copy, [[0, 0]]);
  eq("D3-fix104 S-b: 실패한 흉내쟁이도 직전 기술 — 뒤의 흉내쟁이는 실패", [failed.turns[0].a.blockedReason, failed.st.lastMoveUsedId], ["usageCondition", "흉내쟁이"]);

  const used = (move, p = {}, def = BIG) => run(def, ["칼춤"], LIE, copy, [[0, 0]], { last: move, ...p });
  const reason = (r) => r.turns[0].b.blockedReason ?? null;
  eq("D3-fix104 S-c: 속이기 — 첫 행동이면 성공, 아니면 실패", [reason(used("속이기")), dmg(used("속이기").turns[0].b), reason(used("속이기", { bActed: true }))], [null, true, "usageCondition"]);
  eq("D3-fix104 S-c: 폴터가이스트 — 상대 도구에 달림", [reason(used("폴터가이스트", { aItem: "먹다남은음식" })), reason(used("폴터가이스트"))], [null, "usageCondition"]);
  eq("D3-fix104 S-c: 오로라베일 — 눈일 때만", [used("오로라베일", { snow: true }).st.sideB.screens.auroraVeil !== undefined, reason(used("오로라베일"))], [true, "usageCondition"]);
  eq("D3-fix104 로그: 부른 내던지기가 실패해도 흉내쟁이 표시가 남는다", [reason(used("내던지기")), used("내던지기").turns[0].b.copycatCalledMoveName], ["usageCondition", "내던지기"]);
  const resort = used("비장의무기");
  eq("D3-fix104 S-c: 비장의무기는 배우지 않았으면 실패", [reason(resort), resort.turns[0].b.copycatCalledMoveName], ["usageCondition", "비장의무기"]);
  resort.st.b.usedMoveIds = { 흉내쟁이: true, 칼춤: true };
  eq("D3-fix104 AI: 배우지 않은 비장의무기는 쓸 수 없는 것으로 본다", uc.isUsageBlocked(resort.st, resort.st.b, data.getMove("비장의무기"), resort.st.a), true);
}
