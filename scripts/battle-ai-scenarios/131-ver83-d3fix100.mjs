// 8.3 D3-fix-100 (S28·S30·S32·S33 + 검수 R1·R3~R5·R8·R9) 위력 배율 단계(탁쳐서떨구기·솔라블레이드·우격다짐·애널라이즈), 매지션 조건, 분화 내림, 숨은 상태 × 필드.
// 설계 `8.3-D3-fix100-별건4건설계.md` §3. 기대값은 Showdown 965a535 실측(최대 난수·급소 없음).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const P0 = pts();
  const mk = ([sp, ab, moves, item, points]) => mon(sp, moves, ab, item ?? null, points ?? P0);
  // 반환: { st, dmg = 마지막 턴 a의 피해 }
  const run = (a, b, p = {}, turns = 1) => {
    const A = mk(a), B = mk(b);
    let st = battle([A], [B]);
    if (p.hpA) st.a.currentHp = p.hpA;
    if (p.field) { st.field = p.field; st.fieldTurnsRemaining = 5; }
    if (p.weather) { st.weather = p.weather; st.weatherTurnsRemaining = 5; }
    if (p.drowsy) st.a.volatile = { active: { ...st.a.volatile.active, drowsy: { turnsRemaining: 1 } } };
    let dmg = 0;
    for (let i = 0; i < turns; i++) {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
      st = o.nextState;
      dmg = o.result.actions.find((x) => x.actor === "a")?.damage ?? 0;
    }
    return { st, dmg };
  };
  const slot = ([sp, ab, moves, item, points]) => ({ pokemonId: sp, ability: ab, item: item ?? null, nature: null, points: points ?? P0, moves: [moves[0], null, null, null] });
  const evaluate = (a, b, opt = {}) => ev.evaluateSlotMatchup(slot(a), data.getMove(a[2][0]), slot(b), opt);
  const evalMax = (r) => Math.max(...df.damageRollTotals(r.damageParts, r.defenseStat));

  const PERR = (item) => ["나이킹", "단단한발톱", ["탁쳐서떨구기"], item];
  const LAX = (item) => ["잠만보", "두꺼운지방", ["칼춤"], item];
  eq("D3-fix100 1: 탁쳐서떨구기 ×1.5는 위력 체인 끝(87 / 검은안경 104)", [run(PERR(), LAX("먹다남은음식")).dmg, run(PERR("검은안경"), LAX("먹다남은음식")).dmg], [87, 104]);
  eq("D3-fix100 2: 평가기 최대 피해도 같다", [evalMax(evaluate(PERR(), LAX("먹다남은음식"))), evalMax(evaluate(PERR("검은안경"), LAX("먹다남은음식")))], [87, 104]);
  const power = (item) => evaluate(PERR(), LAX(item), { skipVerdict: true }).offensePower;
  eq("D3-fix100 3: 결정력에도 ×1.5가 남는다(R1)", Math.round((power("먹다남은음식") / power(null)) * 1000) / 1000, 1.5);

  const FOX = (moves = ["화염방사"], item, points) => ["마폭시", "매지션", moves, item, points];
  const PTERA = (move, item = "먹다남은음식") => ["프테라", "프레셔", [move], item];
  const items = (r) => [r.st.a.currentItemId ?? null, r.st.b.currentItemId ?? null];
  const STOLEN = ["먹다남은음식", null];
  eq("D3-fix100 4: 매지션은 대타 뒤의 도구도 빼앗는다(본체 대조)", [items(run(FOX(), PTERA("대타출동"))), items(run(FOX(), PTERA("칼춤")))], [STOLEN, STOLEN]);
  eq("D3-fix100 5: 내던지기로는 빼앗지 않는다", items(run(FOX(["내던지기"], "검은안경"), PTERA("칼춤"))), [null, "먹다남은음식"]);
  eq("D3-fix100 6: 메가스톤은 빼앗지 않는다", items(run(FOX(), ["리자몽", "맹화", ["칼춤"], "리자몽나이트Y"])), [null, "리자몽나이트Y"]);
  eq("D3-fix100 7: 탈이 막아도 빼앗는다", items(run(FOX(), ["따라큐", "탈", ["칼춤"], "먹다남은음식"])), STOLEN);
  eq("D3-fix100 8: 매지션 쪽이 까칠한피부로 쓰러지면 못 빼앗는다", items(run(FOX(["불꽃펀치"]), ["한카리아스", "까칠한피부", ["칼춤"], "먹다남은음식"], { hpA: 1 })), [null, "먹다남은음식"]);

  const BLASTOISE = ["거북왕", "급류", ["해수스파우팅"], null, pts({ hp: 11 })];
  eq("D3-fix100 9: 해수스파우팅 121/165 — 곱 먼저 내림(엔진·평가기 61)", [
    run(BLASTOISE, LAX(), { hpA: 121 }).dmg, evalMax(evaluate(BLASTOISE, LAX(), { attackerHpFraction: 121 / 165 })),
  ], [61, 61]);

  const CHOMP = (move) => ["한카리아스", "까칠한피부", [move]];
  const grassy = (move) => run(CHOMP(move), LAX(), { hpA: 50, field: "그래스필드" }).st.a.currentHp;
  eq("D3-fix100 10: 숨은 턴에는 그래스필드 회복 없음(대기는 61)", [grassy("구멍파기"), grassy("다이빙"), grassy("고스트다이브"), grassy("칼춤")], [50, 50, 50, 61]);

  const BLADE = ["파라블레이즈", "타오르는불꽃", ["솔라블레이드"], "기적의씨"];
  eq("D3-fix100 11: 솔라블레이드 비 — 절반도 위력 체인(엔진·평가기 58)", [run(BLADE, LAX(), { weather: "비" }, 2).dmg, evalMax(evaluate(BLADE, LAX(), { weather: "비" }))], [58, 58]);
  const ESPEON = (move = "칼춤") => ["에브이", "매직미러", [move]];
  eq("D3-fix100 12: 우격다짐은 특성 배율(82)", run(["장크로다일", "우격다짐", ["냉동펀치"], "녹지않는얼음"], ESPEON()).dmg, 82);
  eq("D3-fix100 13: 애널라이즈는 가변 위력(자이로볼)에도 걸린다(19)", run(["아쿠스타", "애널라이즈", ["자이로볼"], "신비의물방울"], ESPEON("전광석화")).dmg, 19);

  const yawn = (field, move) => run(CHOMP(move), LAX(), { drowsy: true, field }).st.a.status.condition ?? null;
  eq("D3-fix100 14: 숨은 턴 끝의 졸음은 필드가 못 막는다(대기면 막는다)", [
    yawn("일렉트릭필드", "구멍파기"), yawn("미스트필드", "구멍파기"), yawn("일렉트릭필드", "칼춤"), yawn("미스트필드", "칼춤"),
  ], ["sleep", "sleep", null, null]);
}
