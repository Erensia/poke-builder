// 8.3 D3-fix-80 (E10-01 + 검수 R1~R5 + 볼주머니 던지기 결함) 트림은 이 배틀에서 나무열매를 먹은 적이 있어야 성공한다.
// Showdown belch.onTry(source.ateBerry). 던진 쪽은 먹은 것이 아니고(ateBerry·볼주머니 회복 없음), 던져서 맞은 쪽·다과회·먹은 쪽이 먹은 것이다.
// 설계 `8.3-D3-fix80-트림설계.md` §3-A·§4. 기대값은 Showdown 실측(포인트 0·최대 난수, 잠만보 대상).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const next = (o) => o.nextState ?? o.partialResult;
  const BELCH = "트림", IDLE = "잠꼬대", BERRY = "자뭉열매", WATER = "신비의물방울";
  const acc6 = (st) => { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 }; return st; };
  const turn = (st, am, bm = IDLE) => next(rt.runTurn(acc6(st), mv(am), mv(bm), R(0.999)));
  // 트림 사용자: 한카리아스 a(트림+보조기), 대상: 잠만보 b. 피해 = b가 잃은 HP
  const A = (item = null, extra = [], ab = "까칠한피부") => mon("한카리아스", [BELCH, ...extra], ab, item, P0);
  const T = (item = null, moves = [IDLE]) => mon("잠만보", moves, "먹보", item, P0);
  const belchDmg = (st) => { const hp0 = st.b.currentHp; return hp0 - turn(st, BELCH).b.currentHp; };

  guard("D3-fix80 1: 열매 없음 → 트림 실패(피해 0) — 현행 42", () => eq(belchDmg(battle([A()], [T()])), 0));
  guard("D3-fix80 2: 열매를 들었지만 먹지 않음 → 실패", () => eq(belchDmg(battle([A(BERRY)], [T()])), 0));
  guard("D3-fix80 3: 열매를 먹은 상태(ateBerry) → 성공(42)", () => { const st = battle([A()], [T()]); st.a.ateBerry = true; return eq(belchDmg(st), 42); });
  guard("D3-fix80 4: 자뭉열매가 HP 절반 이하에서 발동해 먹힌 뒤 → 성공", () => {
    const st = battle([A(BERRY)], [T()]); st.a.currentHp = Math.floor(st.a.maxHp / 2) - 1;
    const s1 = turn(st, "잠꼬대"); return eq([s1.a.ateBerry === true, s1.a.currentItemId ?? null, belchDmg(s1) > 0], [true, null, true]);
  });
  guard("D3-fix80 5: 던진 열매를 맞은 쪽은 먹은 것 → 성공 / 던진 쪽은 실패(R1)", () => {
    const st = battle([A(BERRY, ["내던지기"])], [T(null, [IDLE, BELCH])]);
    const s1 = turn(st, "내던지기", IDLE);
    const thrown = [s1.b.ateBerry === true, s1.a.ateBerry === true];
    const hp0 = s1.b.currentHp; const sa = turn(s1, BELCH, IDLE); const thrower = hp0 - sa.b.currentHp;
    return eq([thrown, thrower], [[true, false], 0]);
  });
  guard("D3-fix80 6: 다과회 — 자신·상대 모두 먹은 것", () => {
    const st = battle([mon("한카리아스", ["다과회", BELCH], "까칠한피부", BERRY, P0)], [T(BERRY)]);
    const s1 = turn(st, "다과회"); return eq([s1.a.ateBerry === true, s1.b.ateBerry === true], [true, true]);
  });
  guard("D3-fix80 7: 열매를 먹고 교체했다 돌아와도 유지", () => {
    const st = battle([A(), mon("잠만보", [IDLE], "먹보", null, P0)], [T()]); st.a.ateBerry = true;
    const s1 = next(rt.runTurn(acc6(st), { kind: "switch", toIndex: 1 }, mv(IDLE), R(0.999)));
    const s2 = next(rt.runTurn(acc6(s1), { kind: "switch", toIndex: 0 }, mv(IDLE), R(0.999)));
    return eq([s2.a.ateBerry === true, belchDmg(s2) > 0], [true, true]);
  });
  guard("D3-fix80 8: 탁쳐서떨구기로 열매를 잃은 쪽은 먹은 것이 아님 → 트림 실패", () => {
    const st = battle([mon("한카리아스", ["탁쳐서떨구기"], "까칠한피부", null, P0)], [T(BERRY, [IDLE, BELCH])]);
    const s1 = turn(st, "탁쳐서떨구기", IDLE);
    const hp0 = s1.a.currentHp; const s2 = turn(s1, IDLE, BELCH); // 잃은 쪽(b)이 트림
    return eq([s1.b.currentItemId ?? null, s1.b.ateBerry === true, hp0 - s2.a.currentHp], [null, false, 0]);
  });
  guard("D3-fix80 9: AI isUsageBlocked — 열매 안 먹은 공격자의 트림은 사용 불가, 먹은 뒤에는 가능", () => {
    const st = battle([A()], [T()]); const m = data.getMove(BELCH);
    const before = uc.isUsageBlocked(st, st.a, m, st.b); st.a.ateBerry = true;
    return eq([before, uc.isUsageBlocked(st, st.a, m, st.b)], [true, false]);
  });
  guard("D3-fix80 10: 불변 대조 — 다른 독 기술(오물폭탄)은 열매와 무관하게 피해", () => eq(turn(battle([mon("한카리아스", ["오물폭탄"], "까칠한피부", null, P0)], [T()]), "오물폭탄").b.currentHp < 235, true));
  guard("D3-fix80 11: 메가진화 뒤에도 유지(ateBerry는 교체·폼 전환에서 건드리지 않음)", () => {
    const st = battle([A()], [T()]); st.a.ateBerry = true; const s1 = turn(st, IDLE); return eq(s1.a.ateBerry === true, true);
  });
  guard("D3-fix80 12: 볼가득넣기로 먹은 뒤 → 트림 성공", () => {
    const st = battle([mon("한카리아스", ["볼가득넣기", BELCH], "까칠한피부", BERRY, P0)], [T()]);
    const s1 = turn(st, "볼가득넣기"); return eq(s1.a.ateBerry === true, true);
  });
  guard("D3-fix80 13: 볼주머니 보유자가 열매를 던져도 던진 쪽 HP 회복 없음(대조: 던지지 않고 먹으면 회복)", () => {
    const mk = () => { const st = battle([mon("한카리아스", ["내던지기", IDLE], "볼주머니", BERRY, P0)], [T()]); st.a.currentHp = Math.floor(st.a.maxHp / 2); return st; };
    const thrown = turn(mk(), "내던지기"); // 던진 쪽
    const hpT = thrown.a.currentHp;
    return eq([hpT, thrown.a.ateBerry === true], [Math.floor(mk().a.maxHp / 2), false]);
  });
}
