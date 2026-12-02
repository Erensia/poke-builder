// 8.3 D3-fix-84 (E10-05 + 검수 R1~R7 + 소비처 6곳) 연속기가 대타를 깨뜨려도 남은 타는 본체를 친다. 대타를 깬 타에는 반응이 없고, 이후 본체 타마다 반응한다.
// Showdown substitute.onTryPrimaryHit(타마다 판정)·multihit 루프(HIT_SUBSTITUTE는 실패가 아님). 설계 `8.3-D3-fix84-연속기대타설계.md` §3-A·§4.
// 기대값은 Showdown 실측(포인트 0·양측 최대 타수·명중 +6). 1턴: 상대 대타출동 / 2턴: 공격측 연속기.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const next = (o) => o.nextState ?? o.partialResult;
  const IDLE = "잠꼬대", SUB = "대타출동";
  const M = (sp, moves, ab = "먹보", item = null) => mon(sp, moves, ab, item, P0);
  // sub=false면 1턴에 상대도 가만히. 반환: 2턴 결과(본체 손실·공격측 손실·행동 로그·상태)
  const play = (a, b, { move, sub = true, rnd = 0.999, dhp, ahp, setup, bMove = IDLE } = {}) => {
    const bench = (x) => [x, M("잠만보", [IDLE])];
    let st = battle(bench(a), bench(b));
    st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; st.b.accuracyStages = { ...st.b.accuracyStages, accuracy: 6 };
    if (dhp) st.b.currentHp = Math.floor(st.b.maxHp * dhp);
    if (ahp) st.a.currentHp = ahp;
    if (setup) setup(st);
    st = next(rt.runTurn(st, mv(IDLE), mv(sub ? SUB : IDLE), () => rnd));
    const a0 = st.a.currentHp, b0 = st.b.currentHp;
    const o = rt.runTurn(st, mv(move), mv(bMove), () => rnd); const s = next(o);
    const R = o.result ?? o.partialResult; const act = (R.actions ?? []).find((x) => x.actor === "a");
    return { bLost: b0 - s.b.currentHp, aLost: a0 - s.a.currentHp, act, s, o, R, hits: act?.hitCount };
  };
  const G = (ab = "먹보", item = null, moves = [IDLE, "본러시"]) => M("한카리아스", moves, ab, item);
  const SN = (ab = "먹보", item = null) => M("잠만보", [SUB, IDLE, "부리캐논"], ab, item);
  const swAny = (r) => !!(r.R.forcedSwitch?.a || r.R.forcedSwitch?.b || r.R.switches?.length);

  guard("D3-fix84 1: 본러시 vs 대타 — 본체 111·5타·대타 파괴 (현행 0)", () => {
    const r = play(G(), SN(), { move: "본러시" }); return eq([r.bLost, r.hits, r.act?.hitSubstitute, r.act?.substituteBroke], [111, 5, true, true]);
  });
  guard("D3-fix84 2: 스케일샷 — 본체 93 + 사용자 방어 −1·스피드 +1(1회)", () => {
    const r = play(G("먹보", null, [IDLE, "스케일샷"]), SN(), { move: "스케일샷" }); return eq([r.bLost, r.s.a.stages.def, r.s.a.stages.spe], [93, -1, 1]);
  });
  guard("D3-fix84 3: 씨기관총 42 / 스위프뺨치기 42 / 찍찍베기 102", () => eq(["씨기관총", "스위프뺨치기", "찍찍베기"].map((m) => play(G("먹보", null, [IDLE, m]), SN(), { move: m }).bLost), [42, 42, 102]));
  guard("D3-fix84 4: 스위프뺨치기 + 까칠한피부 — 사용자 −44(본체 2타만 반응)", () => eq(play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("까칠한피부"), { move: "스위프뺨치기" }).aLost, 44));
  guard("D3-fix84 5: 스위프뺨치기 + 울퉁불퉁멧 — 사용자 −60", () => eq(play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("먹보", "울퉁불퉁멧"), { move: "스위프뺨치기" }).aLost, 60));
  guard("D3-fix84 6: 대타 없이 까칠한피부 — 5타 모두 반응 −110(불변 대조)", () => eq(play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("까칠한피부"), { move: "스위프뺨치기", sub: false }).aLost, 110));
  guard("D3-fix84 7: 더블어택·트리플악셀·더블윙(대타가 안 깨지거나 마지막 타에 깨짐) — 본체 0·반응 없음(불변 대조)", () =>
    eq(["더블어택", "트리플악셀", "더블윙"].map((m) => { const r = play(G("먹보", null, [IDLE, m]), SN("까칠한피부"), { move: m }); return [r.bLost, r.aLost]; }), [[0, 0], [0, 0], [0, 0]]));
  guard("D3-fix84 8: 본러시 + 자뭉열매 — 본체 순 손실 53·열매 소모", () => {
    const r = play(G(), SN("먹보", "자뭉열매"), { move: "본러시" }); return eq([r.bLost, r.s.b.currentItemId ?? null], [53, null]);
  });
  guard("D3-fix84 9: 상대 HP 30% 시작 — 본체 1타 12에 기절·4타에서 중단", () => {
    const r = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN(), { move: "스위프뺨치기", dhp: 0.3 }); return eq([r.bLost, r.hits, r.s.b.currentHp], [12, 4, 0]);
  });
  guard("D3-fix84 10: 공격측 HP 40 + 멧 — 상대 42·공격측 기절", () => {
    const r = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("먹보", "울퉁불퉁멧"), { move: "스위프뺨치기", ahp: 40 }); return eq([r.bLost, r.s.a.currentHp], [42, 0]);
  });
  guard("D3-fix84 11: 깨어진갑옷 방어 −2·스피드 +4 / 지구력 방어 +2", () => {
    const w = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("깨어진갑옷"), { move: "스위프뺨치기" }).s.b.stages;
    const t = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("지구력"), { move: "스위프뺨치기" }).s.b.stages;
    return eq([w.def, w.spe, t.def], [-2, 4, 2]);
  });
  guard("D3-fix84 12: 부자유친(객기) vs 피카츄 대타 + 까칠한피부 / 멧 — 사용자 −22 / −30 (현행 0)", () => {
    const K = () => M("캥카", [IDLE, "객기"], "부자유친"); const P = (ab, item) => M("피카츄", [SUB, IDLE], ab, item);
    return eq([play(K(), P("까칠한피부"), { move: "객기" }).aLost, play(K(), P("먹보", "울퉁불퉁멧"), { move: "객기" }).aLost], [22, 30]);
  });
  guard("D3-fix84 13: 위기회피(HP 75% 시작) — 대타 뒤 본체 타로 절반 아래 → 상대 교체 대기", () => {
    const r = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("위기회피"), { move: "스위프뺨치기", dhp: 0.75 }); return eq(r.o.awaitingSelfSwitch?.side === "b", true);
  });
  guard("D3-fix84 14: 카리열매 스위프뺨치기 — 본체 31·열매 소모(깨진 뒤 본체 타에서 반감)", () => {
    const r = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("먹보", "카리열매"), { move: "스위프뺨치기" }); return eq([r.bLost, r.s.b.currentItemId ?? null], [31, null]);
  });
  guard("D3-fix84 15: 분노의경혈 + 급소 고정(무도한행동 vs 독) — 상대 공격 +6", () => {
    const r = play(G("무도한행동", null, [IDLE, "스위프뺨치기"]), SN("분노의경혈"), { move: "스위프뺨치기", setup: (st) => { st.b.status = { condition: "poison", turnsElapsed: 0 }; } }); return eq(r.s.b.stages.atk, 6);
  });
  guard("D3-fix84 16: 상대 부리캐논 가열 중 — 사용자 화상·본체 31", () => {
    const r = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN(), { move: "스위프뺨치기", bMove: "부리캐논" }); return eq([r.s.a.status.condition, r.bLost], ["burn", 31]);
  });
  guard("D3-fix84 17: 독수 더블어택 vs 피카츄 대타(확률 통과) — 상대 독", () => {
    const r = play(M("한카리아스", [IDLE, "더블어택"], "독수"), M("피카츄", [SUB, IDLE]), { move: "더블어택", rnd: 0.05 }); return eq(r.s.b.status.condition, "poison");
  });
  guard("D3-fix84 18: 레드카드 — 사용자 교체 / 더블어택(마지막 타에 깨짐)은 없음", () => {
    const red = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("먹보", "레드카드"), { move: "스위프뺨치기" });
    const dbl = play(G("먹보", null, [IDLE, "더블어택"]), SN("먹보", "레드카드"), { move: "더블어택" });
    return eq([swAny(red), swAny(dbl)], [true, false]);
  });
  guard("D3-fix84 19: 탈출버튼 — 상대 교체 대기", () => {
    const r = play(G("먹보", null, [IDLE, "스위프뺨치기"]), SN("먹보", "탈출버튼"), { move: "스위프뺨치기" }); return eq(r.o.awaitingSelfSwitch?.side === "b", true);
  });
}
