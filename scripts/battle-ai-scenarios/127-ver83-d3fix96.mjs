// 8.3 D3-fix-96 (L13 N1·N2 + 별건 S1·S3·S4·S9, 검수 R1~R11·D1) 왕의징표석·악취 풀죽음 정합, 탈피 33%, 충전, 픽업·수확 즉시 발동, 리사이클×풍선, 변신 몸무게.
// 설계 `8.3-D3-fix96-별건묶음설계.md` §6. 기대값은 Showdown 실측(검수서 §1). 난수 시험은 시드 난수 3000회·±2.5%p.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const stm = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const vol = await server.ssrLoadModule("/src/lib/volatileConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const near = (got, want, tol = 2.5) => Math.abs(got - want) <= tol ? true : `got ${got.toFixed(1)} want ${want}±${tol}`;
  const P0 = pts();
  const IDLE = mv("잠꼬대");
  const FILL = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const M = (sp, moves, ab = "먹보", item = null) => mon(sp, [...moves, "잠꼬대"], ab, item, P0);
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R = (v) => () => v;
  const turn = (A, B, ac, bc = IDLE, { prep, rnd = R(0.5) } = {}) => {
    const st0 = battle([A, FILL()], [B, FILL()]); prep?.(st0);
    const o = rt.runTurn(st0, mv(ac), typeof bc === "string" ? mv(bc) : bc, rnd);
    return { st0, st: o.nextState ?? o.partialResult, o, act: o.result.actions.find((x) => x.actor === "a"), eot: o.result.endOfTurn ?? [] };
  };
  const rate = (n, fn) => { let k = 0; for (let i = 0; i < n; i++) if (fn(mulberry(i + 1))) k++; return (100 * k) / n; };
  const N = 3000;
  const sure = (s) => { s.a.accuracyStages.accuracy = 6; };
  const flinched = (A, B, move, prep = sure) => rate(N, (rnd) => turn(A(), B(), move, IDLE, { prep, rnd }).o.result.actions.some((x) => x.actor === "b" && x.blockedReason === "flinch"));
  const DEF = () => M("잠만보", [], "두꺼운지방");
  const KR = "왕의징표석";

  // ── N1 풀죽음 중복·대타·연속기 ──
  guard("D3-fix96 1: 에어슬래시(풀죽음 30%) + 왕의징표석 — 추가 없이 30%(현행 37%)", () => near(flinched(() => M("한카리아스", ["에어슬래시"], "먹보", KR), DEF, "에어슬래시"), 30));
  guard("D3-fix96 2: 에어슬래시 + 악취 — 30%", () => near(flinched(() => M("한카리아스", ["에어슬래시"], "악취"), DEF, "에어슬래시"), 30));
  guard("D3-fix96 3: 지진(풀죽음 없음) + 악취 + 왕의징표석 — 10% 한 번(현행 19.6%)", () => near(flinched(() => M("한카리아스", ["지진"], "악취", KR), DEF, "지진"), 10));
  guard("D3-fix96 3a: 불꽃엄니(풀죽음 10%) + 왕의징표석 — 10%(현행 18%)", () => near(flinched(() => M("한카리아스", ["불꽃엄니"], "먹보", KR), DEF, "불꽃엄니"), 10));
  guard("D3-fix96 3b: 왕의징표석 지진 → 대타 — 풀죽음 0(현행 약 10%)", () => eq(flinched(() => M("한카리아스", ["지진"], "먹보", KR), DEF, "지진", (s) => { sure(s); s.b.substituteHp = 9999; }), 0));
  guard("D3-fix96 3c: 우격다짐 + 에어슬래시 + 왕의징표석 — 부가효과가 지워져 10%", () => near(flinched(() => M("한카리아스", ["에어슬래시"], "우격다짐", KR), DEF, "에어슬래시"), 10));
  guard("D3-fix96 3d: (D1) 스킬링크 스케일샷 5타 + 왕의징표석 — 타마다 굴려 41%(현행 10%)", () => near(flinched(() => M("한카리아스", ["스케일샷"], "스킬링크", KR), DEF, "스케일샷"), 40.95));
  guard("D3-fix96 3e: (D1) 스케일샷 2~5타 + 왕의징표석 — 약 27%", () => near(flinched(() => M("한카리아스", ["스케일샷"], "먹보", KR), DEF, "스케일샷"), 27.4));
  guard("D3-fix96 3f: (D1) 대타를 부수는 5연타 — 본체에 맞은 4타만 굴려 34%", () => near(flinched(() => M("한카리아스", ["씨기관총"], "스킬링크", KR), DEF, "씨기관총", (s) => { sure(s); s.b.substituteHp = 1; }), 34.4));
  guard("D3-fix96 4: 왕의징표석 + 변화기 — 풀죽음 0", () => eq(flinched(() => M("한카리아스", ["칼춤"], "먹보", KR), DEF, "칼춤"), 0));

  // ── N2 탈피 33% ──
  const shed = (r) => turn(M("잠만보", []), M("아보크", [], "탈피"), "잠꼬대", IDLE, { rnd: R(r), prep: (s) => { s.b.status = { condition: "burn", turnsElapsed: 1 }; } }).st.b.status.condition ?? null;
  guard("D3-fix96 5: 탈피 — 난수 0.3295 치료 / 0.3305 유지(33%)", () => eq([shed(0.3295), shed(0.3305)], [null, "burn"]));

  // ── S1 충전 ──
  const CH = () => M("라이츄", ["충전", "10만볼트", "전기자석파", "지진"], "먹보");
  const seq = (A, B, moves, prep) => {
    let st = battle([A, FILL()], [B, FILL()]); prep?.(st);
    let last, before = 0;
    for (const m of moves) { before = st.b.maxHp - st.b.currentHp; const o = rt.runTurn(st, mv(m), IDLE, R(0.5)); st = o.nextState ?? o.partialResult; last = o.result.actions.find((x) => x.actor === "a"); }
    return { st, last, dealt: st.b.maxHp - st.b.currentHp - before };
  };
  const base = () => seq(CH(), DEF(), ["10만볼트"]).dealt;
  guard("D3-fix96 6: 충전 → 10만볼트 — 충전 상태·특방 +1, 피해 약 2배", () => {
    const one = seq(CH(), DEF(), ["충전"]), two = seq(CH(), DEF(), ["충전", "10만볼트"]);
    const ratio = two.dealt / base();
    return eq([one.st.a.electroChargedForElectric === true, one.st.a.stages.spd, ratio > 1.8 && ratio < 2.2, two.st.a.electroChargedForElectric === false], [true, 1, true, true]);
  });
  guard("D3-fix96 6a: 충전 → 일렉트릭볼도 2배(위력 계산 기술)", () => {
    const f = (ms) => seq(M("라이츄", ["충전", "일렉트릭볼"]), DEF(), ms).dealt;
    const r = f(["충전", "일렉트릭볼"]) / f(["일렉트릭볼"]);
    return r > 1.8 && r < 2.2 ? true : `ratio ${r}`;
  });
  guard("D3-fix96 7: 충전 → 전기자석파(변화기) — 소모, 다음 10만볼트는 ×1", () => {
    const r = seq(CH(), DEF(), ["충전", "전기자석파", "10만볼트"]);
    return eq([r.st.a.electroChargedForElectric === false, r.dealt / base() < 1.2], [true, true]);
  });
  guard("D3-fix96 8: 충전 → 충전 유지, 충전 → 지진(비전기) 유지", () => {
    const a = seq(CH(), DEF(), ["충전", "충전"]), b = seq(CH(), DEF(), ["충전", "지진"]);
    return eq([a.st.a.electroChargedForElectric, b.st.a.electroChargedForElectric], [true, true]);
  });
  guard("D3-fix96 9a: (R3) 충전 상태에서 풀죽음으로 불발해도 소모", () => {
    const A = M("잠만보", ["10만볼트"]), B = M("한카리아스", ["에어슬래시"]);
    const r = turn(A, B, "10만볼트", "에어슬래시", { rnd: R(0.0), prep: (s) => { s.a.electroChargedForElectric = true; } });
    return eq([r.o.result.actions.some((x) => x.actor === "a" && x.blockedReason === "flinch"), r.st.a.electroChargedForElectric === true], [true, false]);
  });
  guard("D3-fix96 9b: (R3) 땅 타입에 10만볼트(무효)도 소모", () => {
    const r = turn(CH(), M("하마돈", []), "10만볼트", IDLE, { prep: (s) => { s.a.electroChargedForElectric = true; } });
    return eq(r.st.a.electroChargedForElectric === true, false);
  });
  guard("D3-fix96 9c: 전기로바꾸기로 켠 충전도 전기 변화기가 소모", () => {
    const r = turn(CH(), DEF(), "전기자석파", IDLE, { prep: (s) => { s.a.electroChargedForElectric = true; } });
    return eq(r.st.a.electroChargedForElectric === true, false);
  });
  guard("D3-fix96 9d: (R2) 충전 기술로 켠 ×2는 특성 이름 표시 없음 / 전기로바꾸기는 표시", () => {
    const viaMove = seq(CH(), DEF(), ["충전", "10만볼트"]).last;
    const viaAbility = turn(M("라이츄", ["10만볼트"], "전기로바꾸기"), DEF(), "10만볼트", IDLE, { prep: (s) => { s.a.electroChargedForElectric = true; } }).act;
    return eq([viaMove.electromorphosisEmpoweredAbilityName ?? null, viaAbility.electromorphosisEmpoweredAbilityName ?? null], [null, "전기로바꾸기"]);
  });

  // ── S3 픽업·수확 즉시 발동 ──
  const DEDE = (item = null) => M("데덴네", ["10만볼트"], "픽업", item);
  const foeUsed = (id) => (s) => { s.b.lastConsumedItemId = id; s.b.usedItemThisTurn = true; s.b.itemConsumed = true; };
  const burned = (s) => { s.a.status = { condition: "burn", turnsElapsed: 1 }; };
  const confuse = (s) => { s.a.volatile = vol.inflictVolatile(s.a.volatile, "confusion", () => 0.5); };
  const prepAll = (...fs) => (s) => fs.forEach((f) => f(s));
  const pick = (id, ...fs) => turn(DEDE(), FILL(), "잠꼬대", IDLE, { prep: prepAll(foeUsed(id), ...fs) });
  guard("D3-fix96 10: 화상 데덴네가 리샘열매를 줍는 턴 — 같은 턴 끝 치료·소모(현행 화상 유지·보유)", () => {
    const r = pick("리샘열매", burned);
    return eq([r.st.a.status.condition ?? null, r.st.a.currentItemId ?? null, r.st.a.itemConsumed], [null, null, true]);
  });
  guard("D3-fix96 11: 시몬열매 줍기 — 혼란 치료·소모", () => {
    const r = pick("시몬열매", confuse);
    return eq([vol.hasVolatile(r.st.a.volatile, "confusion"), r.st.a.currentItemId ?? null], [false, null]);
  });
  guard("D3-fix96 11a: (R6) 리샘열매 줍기 — 혼란만 있어도 / 화상 + 혼란이면 둘 다", () => {
    const c = pick("리샘열매", confuse), b = pick("리샘열매", burned, confuse);
    return eq([vol.hasVolatile(c.st.a.volatile, "confusion"), c.st.a.currentItemId ?? null, vol.hasVolatile(b.st.a.volatile, "confusion"), b.st.a.status.condition ?? null, b.st.a.currentItemId ?? null], [false, null, false, null, null]);
  });
  guard("D3-fix96 11b: 멘탈허브 줍기 — 도발 해제·소모", () => {
    const r = pick("멘탈허브", (s) => { s.a.volatile = vol.inflictVolatile(s.a.volatile, "taunt", () => 0.5); });
    return eq([vol.hasVolatile(r.st.a.volatile, "taunt"), r.st.a.currentItemId ?? null], [false, null]);
  });
  guard("D3-fix96 11c: (R4) 그래스시드 줍기(그래스필드) — 줍는 순간 방어 +1·소모", () => {
    const r = pick("그래스시드", (s) => { s.field = "그래스필드"; s.fieldTurnsRemaining = 5; });
    return eq([r.st.a.stages.def, r.st.a.currentItemId ?? null], [1, null]);
  });
  guard("D3-fix96 12: 상대 긴장감 — 열매는 못 먹고(보유·화상), 멘탈허브는 먹음", () => {
    const tense = (s) => { s.b.effectiveAbilityId = "긴장감"; };
    const lum = turn(DEDE(), M("잠만보", [], "긴장감"), "잠꼬대", IDLE, { prep: prepAll(foeUsed("리샘열매"), burned, tense) });
    const herb = turn(DEDE(), M("잠만보", [], "긴장감"), "잠꼬대", IDLE, { prep: prepAll(foeUsed("멘탈허브"), (s) => { s.a.volatile = vol.inflictVolatile(s.a.volatile, "taunt", () => 0.5); }, tense) });
    return eq([lum.st.a.status.condition, lum.st.a.currentItemId, vol.hasVolatile(herb.st.a.volatile, "taunt"), herb.st.a.currentItemId ?? null], ["burn", "리샘열매", false, null]);
  });
  guard("D3-fix96 12a: 서투름 보유자 — 리샘열매 미발동", () => {
    const r = turn(M("데덴네", ["10만볼트"], "서투름", "리샘열매"), FILL(), "잠꼬대", IDLE, { prep: burned });
    return eq([r.st.a.status.condition, r.st.a.currentItemId], ["burn", "리샘열매"]);
  });
  guard("D3-fix96 13: 수확 — 되살린 리샘열매로 같은 턴 화상 치료", () => {
    const A = M("올리르바", ["10만볼트"], "수확");
    const r = turn(A, FILL(), "잠꼬대", IDLE, { rnd: R(0.0), prep: (s) => { s.a.consumedBerryId = "리샘열매"; s.a.itemConsumed = true; s.a.status = { condition: "burn", turnsElapsed: 1 }; s.field = undefined; s.weather = "쾌청"; } });
    return eq([r.st.a.status.condition ?? null, r.st.a.currentItemId ?? null], [null, null]);
  });
  const EL = await server.ssrLoadModule("/src/components/turnLog/EndOfTurnLines.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  guard("D3-fix96 13a: (화면 대체) 턴 끝 도구 발동 한 줄이 로그에 렌더링된다", () => {
    const r = pick("리샘열매", burned);
    const e = r.eot.find((x) => x.heldItemEffectLine);
    if (!e) return "heldItemEffectLine 항목 없음";
    const html = renderToStaticMarkup(React.createElement(EL.EndOfTurnLine, { entry: e, turnName: () => "데덴네" }));
    return html.includes("리샘열매") && html.includes("나았다") ? true : html;
  });
  guard("D3-fix96 14: 불변 대조 — 자뭉열매 줍기는 같은 턴 HP 회복(기존)", () => {
    const r = turn(DEDE(), FILL(), "잠꼬대", IDLE, { prep: prepAll(foeUsed("자뭉열매"), (s) => { s.a.currentHp = Math.floor(s.a.maxHp * 0.3); }) });
    return eq([r.st.a.currentItemId ?? null, r.st.a.currentHp > Math.floor(r.st0.a.maxHp * 0.3)], [null, true]);
  });

  // ── S4 리사이클 × 풍선 ──
  guard("D3-fix96 15: 풍선이 터진 뒤 리사이클 — 실패(현행 풍선 복원)", () => {
    const A = M("잠만보", ["리사이클"], "두꺼운지방", "풍선"), B = M("한카리아스", ["드래곤클로"]);
    let st = battle([A, FILL()], [B, FILL()]);
    let o = rt.runTurn(st, IDLE, mv("드래곤클로"), R(0.5)); st = o.nextState ?? o.partialResult;
    o = rt.runTurn(st, mv("리사이클"), IDLE, R(0.5)); st = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "a");
    return eq([act.recycleFailed, st.a.currentItemId ?? null], [true, null]);
  });
  guard("D3-fix96 16: 불변 대조 — 먹은 열매는 리사이클로 복원", () => {
    const r = turn(M("잠만보", ["리사이클"]), FILL(), "리사이클", IDLE, { prep: (s) => { s.a.itemConsumed = true; s.a.lastConsumedItemId = "자뭉열매"; s.a.currentItemId = null; } });
    return eq([!r.act.recycleFailed, r.st.a.currentItemId], [true, "자뭉열매"]);
  });

  // ── S9 변신 몸무게 ──
  guard("D3-fix96 17: 메타몽이 잠만보로 변신 — 몸무게도 잠만보(현행 메타몽)", () => {
    const st0 = battle([M("잠만보", [], "먹보"), FILL()], [M("메타몽", ["변신"], "먹보"), FILL()]);
    const w0 = stm.fighterWeightKg(st0.b);
    const o = rt.runTurn(st0, IDLE, mv("변신"), R(0.5)); const st = o.nextState ?? o.partialResult;
    return eq([stm.fighterWeightKg(st.b) === stm.fighterWeightKg(st.a), stm.fighterWeightKg(st.b) !== w0], [true, true]);
  });
  guard("D3-fix96 18: 불변 대조 — 변신 안 한 메타몽은 원래 몸무게", () => {
    const st0 = battle([M("잠만보", [], "먹보"), FILL()], [M("메타몽", ["변신"], "먹보"), FILL()]);
    return eq(stm.fighterWeightKg(st0.b) < 20, true);
  });
  guard("D3-fix96 18a: (R8) 메타몽이 공격하는 쪽 — 변신 뒤 몸무게는 변신 대상 기준", () => {
    const st0 = battle([M("한카리아스", [], "먹보"), FILL()], [M("메타몽", ["변신", "헤비봄버"], "먹보"), FILL()]);
    const o = rt.runTurn(st0, IDLE, mv("변신"), R(0.5)); const st = o.nextState ?? o.partialResult;
    return eq(stm.fighterWeightKg(st.b), stm.fighterWeightKg(st.a));
  });
}
