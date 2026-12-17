// 8.5 N3 PR 1 — 특상·다운로드·꾸덕꾸덕굳기·슬로스타트(화면 토글)·유대변화. 규칙 원본은 설계서/8.5-N3-신규특성기술설계.md(Showdown bbd68c4f 실행 대조).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const to = await server.ssrLoadModule("/src/lib/battle/turnOrderInputs.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const calc = await server.ssrLoadModule("/src/components/defenseInferenceCalc.ts");
  const spInf = await server.ssrLoadModule("/src/lib/speedInference.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 N3a " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const ratio = (x, y) => Math.round((x / y) * 10) / 10;

  const m = (id, ability, moves = ["칼춤"], item = null) => mon(id, moves, ability, item, pts());
  const Z = (moves = ["칼춤"], ability = "먹보") => m("잠만보", ability, moves);
  const G = (moves = ["누르기"], ability = "슬로스타트") => m("레지기가스", ability, moves);
  const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: data.getMove(v) });
  const turn = (st, a, b = "칼춤", mega = false) => rt.runTurn(st, mega ? { ...act(a), mega } : act(a), act(b), () => 0.999);
  const lead = (side) => side.party[side.activeIndex];
  const has = (o, text) => JSON.stringify(o).includes(text);

  // 특상
  guard("1 특상: 배틀 시작", [1, true], () => { const st = battle([m("싸리용", "특상")], [Z()]); return [st.a.stages.spa, has(st.entryAnnouncements, "특상")]; });
  guard("2 특상: 교체 등장", [1, true], () => { const o = turn(battle([Z(), m("싸리용", "특상")], [Z()]), 1); return [lead(o.nextState.sideA).stages.spa, has(o.result.switches, "특상")]; });
  guard("3 특상: 스킬스왑으로 얻음", 1, () => lead(turn(battle([Z(["스킬스왑"])], [m("싸리용", "특상")]), "스킬스왑").nextState.sideA).stages.spa);
  guard("4 특상: 메가진화로 얻음", ["특상", 1], () => { const f = lead(turn(battle([m("싸리용", "사령탑", ["칼춤"], "싸리용나이트")], [Z()]), "칼춤", "칼춤", true).nextState.sideA); return [f.effectiveAbilityId, f.stages.spa]; });
  guard("5 특상: 이미 +6이면 더 올라가지 않는다 문구", true, () => {
    const st = battle([Z(), m("싸리용", "특상")], [Z()]); st.sideA.party[1].stages.spa = 6;
    return has(turn(st, 1).result.switches, "더 이상 올라가지 않는다");
  });

  // 다운로드 — 상대 방어 >= 특방이면 특공, 아니면 공격
  const download = (foe = {}, room = false) => {
    const st = battle([Z(), m("폴리곤Z", "다운로드")], [Z()]);
    Object.assign(st.b.realStats, { def: 100, spd: 100, ...foe.real });
    Object.assign(st.b.stages, foe.stages);
    if (foe.hp !== undefined) st.b.currentHp = foe.hp;
    if (foe.sub) st.b.substituteHp = 50;
    if (room) st.wonderRoomTurnsRemaining = 3;
    const f = lead(turn(st, 1).nextState.sideA);
    return [f.stages.atk, f.stages.spa];
  };
  guard("6 다운로드: 방>특 → 특공, 같으면 특공, 방<특 → 공격", [[0, 1], [0, 1], [1, 0]], () => [download({ real: { def: 120 } }), download(), download({ real: { spd: 120 } })]);
  guard("7 다운로드: 상대 랭크 반영", [[1, 0], [0, 1]], () => [download({ stages: { spd: 2 } }), download({ stages: { def: 2 } })]);
  guard("8 다운로드: 원더룸은 랭크만 서로 바꿔 곱한다", [[1, 0], [0, 1]], () => [download({ stages: { def: 2 } }, true), download({ stages: { spd: 2 } }, true)]);
  guard("9 다운로드: 대타가 있어도 오른다", [0, 1], () => download({ sub: true }));
  guard("10 다운로드: 배틀 시작·스킬스왑 획득", [1, 1], () => {
    const start = battle([m("폴리곤Z", "다운로드")], [m("갸라도스", "먹보")]).a.stages;
    const swap = lead(turn(battle([Z(["스킬스왑"])], [m("폴리곤Z", "다운로드")]), "스킬스왑").nextState.sideA).stages;
    return [start.atk, swap.atk + swap.spa];
  });

  // 꾸덕꾸덕굳기
  const H = () => m("히드런", "꾸덕꾸덕굳기");
  guard("11 꾸덕꾸덕굳기: 물 공격 방어 +2, 불꽃은 아님", [2, 0], () => [
    lead(turn(battle([Z(["파도타기"])], [H()]), "파도타기").nextState.sideB).stages.def,
    lead(turn(battle([Z(["화염방사"])], [H()]), "화염방사").nextState.sideB).stages.def]);
  guard("12 꾸덕꾸덕굳기: 다단히트는 타마다, +6에서 멈춤", 6, () => lead(turn(battle([m("왕큰부리", "스킬링크", ["물수리검"])], [H()]), "물수리검").nextState.sideB).stages.def);
  guard("13 꾸덕꾸덕굳기: 대타가 맞으면 미발동", 0, () => { const st = battle([Z(["파도타기"])], [H()]); st.b.substituteHp = 500; return lead(turn(st, "파도타기").nextState.sideB).stages.def; });

  // 슬로스타트 — 물리 공격·스피드 x0.5, 5턴
  const dmg = (move, over, extra = {}) => {
    const st = battle([G([move])], [Z()]); st.a.accuracyStages.accuracy = 6; Object.assign(st.a, extra);
    if (over) st.a.slowStartTurnsLeft = 0;
    const hp = st.b.currentHp;
    return hp - lead(turn(st, move).nextState.sideB).currentHp;
  };
  const halves = (move) => ratio(dmg(move, false), dmg(move, true));
  guard("14 슬로스타트: 물리·바디프레스·속임수 절반", [0.5, 0.5, 0.5], () => [halves("누르기"), halves("바디프레스"), halves("속임수")]);
  guard("15 슬로스타트: 특수·고정 피해는 그대로", [1, 1], () => [halves("파도타기"), halves("지구던지기")]);
  guard("16 슬로스타트: 스피드 절반, 끝나면 정상", 0.5, () => {
    const st = battle([G()], [Z()]);
    const half = to.computeTurnOrderSpeed(st, st.a);
    st.a.slowStartTurnsLeft = 0;
    return ratio(half, to.computeTurnOrderSpeed(st, st.a));
  });
  guard("17 슬로스타트: 선발은 5턴 뒤 해제, 시작·끝 문구", [true, [false, false, false, false, true], [4, 3, 2, 1, 0]], () => {
    let st = battle([G(["칼춤"])], [Z()]);
    const start = has(st.entryAnnouncements, "컨디션이 좋아지지 않는다");
    const ended = [], left = [];
    for (let i = 0; i < 5; i++) { const o = turn(st, "칼춤"); st = o.nextState; ended.push(o.result.endOfTurn.some((e) => e.slowStartEnded)); left.push(lead(st.sideA).slowStartTurnsLeft); }
    return [start, ended, left];
  });
  guard("18 슬로스타트: 턴 도중 교체한 턴은 세지 않고, 다시 나오면 5부터", [true, 5, 4, 5], () => {
    const o1 = turn(battle([Z(), G(["칼춤"])], [Z()]), 1);
    const o2 = turn(o1.nextState, "칼춤");
    const o3 = turn(o2.nextState, 0);
    const o4 = turn(o3.nextState, 1);
    const left = (o) => lead(o.nextState.sideA).slowStartTurnsLeft ?? 5;
    return [has(o1.result.switches, "컨디션이 좋아지지 않는다"), left(o1), left(o2), left(o4)];
  });
  guard("19 슬로스타트: 스킬스왑으로 얻으면 쓴 턴 끝부터, 잃으면 해제", [4, 1], () => {
    const o1 = turn(battle([Z(["스킬스왑"])], [G(["칼춤"])]), "스킬스왑");
    const gained = lead(o1.nextState.sideA);
    const lost = lead(o1.nextState.sideB);
    return [gained.slowStartTurnsLeft, ratio(to.computeTurnOrderSpeed(o1.nextState, lost), lost.realStats.spe)];
  });

  const slot = (over) => ({ ...G().slot, slowStartOverAssumed: over });
  const body = data.getMove("누르기");
  guard("20 화면: 결정력·매치업은 기본 절반, 토글을 켜면 정상", [0.5, 0.5], () => {
    const solo = (o) => me.computeSoloOffensePower(slot(o), body);
    const match = (o) => me.evaluateSlotMatchup(slot(o), body, Z().slot, {}).rawOffensePower;
    return [ratio(solo(false), solo(true)), ratio(match(false), match(true))];
  });
  guard("21 화면: 스피드 비교 양쪽 토글", [0.5, 0.5], () => {
    const speed = (a, d) => me.evaluateSpeedMatchup(slot(a), slot(d), {});
    return [ratio(speed(false, false).attackerSpeed, speed(true, false).attackerSpeed), ratio(speed(false, false).defenderSpeed, speed(false, true).defenderSpeed)];
  });

  const estimate = (left) => {
    const st = battle([G()], [Z()]); st.a.slowStartTurnsLeft = left;
    return md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, body).damageFraction;
  };
  guard("22 AI 예상 피해: 대기·5턴 전은 절반, 끝나면 정상(토글 값이 슬롯에 있어도 상태가 우선)", [0.5, 0.5], () => {
    const st = battle([G()], [Z()]); st.a.slot = { ...st.a.slot, slowStartOverAssumed: true };
    const toggled = md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, body).damageFraction;
    return [ratio(estimate(undefined), estimate(0)), ratio(toggled, estimate(0))];
  });

  // 유대변화
  const B = (moves = ["파도타기", "칼춤"]) => m("지우개굴닌자", "유대변화", moves);
  const bondRun = (st, a = "파도타기", b = "칼춤") => { const o = turn(st, a, b); return { o, f: lead(o.nextState.sideA) }; };
  const stages = (f) => [f.stages.atk, f.stages.spa, f.stages.spe];
  const ko = (a = [B()], b = [Z(), Z()]) => { const st = battle(a, b); st.b.currentHp = 1; st.a.accuracyStages.accuracy = 6; return st; };
  guard("23 유대변화: 쓰러뜨리면 공격·특공·스피드 +1, 로그", [[1, 1, 1], true], () => { const { o, f } = bondRun(ko()); return [stages(f), !!o.result.actions.find((x) => x.battleBond)]; });
  guard("24 유대변화: 마지막 상대면 미발동", [0, 0, 0], () => stages(bondRun(ko([B()], [Z()])).f));
  guard("25 유대변화: 배틀당 1회, 교체해도 유지", [[0, 0, 0], true], () => {
    const used = ko(); used.a.bondTriggered = true;
    const o1 = turn(ko([B(), Z()]), "파도타기");
    const st = o1.nextState; st.sideB.activeIndex = 1;
    const o2 = rt.runTurn(st, act(1), act("칼춤"), () => 0.999);
    return [stages(bondRun(used).f), o2.nextState.sideA.party[0].bondTriggered === true];
  });
  guard("26 유대변화: 반동으로 함께 기절하면 미발동", false, () => { const st = ko([B(["이판사판태클"]), Z()]); st.a.currentHp = 1; return !!bondRun(st, "이판사판태클").f.bondTriggered; });
  guard("27 유대변화: 변신으로 얻으면 미발동", ["유대변화", [0, 0, 0]], () => {
    const st = ko([m("메타몽", "괴짜", ["변신"])], [B(), Z()]);
    const { f } = bondRun(st);
    return [f.effectiveAbilityId, stages(f)];
  });
  guard("28 유대변화: 미래예지 지연 타격도 발동", [[1, 1, 1], true], () => {
    let o = turn(battle([B(["미래예지", "칼춤"])], [Z(), Z()]), "미래예지");
    o.nextState.sideB.party[0].currentHp = 1;
    o = turn(o.nextState, "칼춤");
    o.nextState.sideB.party[0].currentHp = 1;
    o = turn(o.nextState, "칼춤");
    return [stages(lead(o.nextState.sideA)).map((v, i) => (i === 0 ? v - 4 : v)), o.result.endOfTurn.some((e) => e.battleBond)];
  });

  guard("29 역산: 상대 공격 입력은 화면 값이 슬롯의 토글을 덮는다", [false, true], () => {
    const input = (oppSlowStartOver) => calc.buildAttackInput({ attacker: Z().slot, defender: { ...slot(!oppSlowStartOver), stages: {} }, completeReceived: [{ obs: {} }], anyMegaReceived: false, activeAtkAbilityId: "슬로스타트", atkItemId: "", atkStage: 0, spaStage: 0, oppBurned: false, oppSlowStartOver, weather: "", field: "", myScreen: "", viewMegaForms: [] }).attacker.slowStartOverAssumed;
    return [input(false), input(true)];
  });
  guard("30 역산: 상대 스피드 조건 — 5턴 경과를 켜면 같은 관측에 낮은 스피드 포인트가 맞는다", true, () => {
    const mine = { ...m("잠만보", "먹보").slot, points: pts({ spe: 32 }) };
    const min = (oppSlowStartOver) => spInf.inferSpeed({ attacker: slot(false), defender: mine, observations: [{ first: "opponent", conditions: { ...spInf.NEUTRAL_SPEED_CONDITIONS, oppAbilityId: "슬로스타트", oppSlowStartOver } }] }, false);
    const off = min(false), on = min(true);
    return JSON.stringify(off) !== JSON.stringify(on);
  });
}
