// 8.3 D3-fix-79 (+ 검수 R1~R8) 탁쳐서떨구기 ×1.5를 평가기·AI 피해 예측·역산에 반영 — 엔진 실제 피해(한카리아스 → 잠만보: 도구 없음 52 / 신비의물방울 77)와 같은 값을 예측한다.
// 설계 `8.3-D3-fix79-탁쳐서평가기설계.md` §3-A·§4. 기대값은 Showdown 실측(포인트 0·최대 난수, 잠만보 HP 235).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const di = await server.ssrLoadModule("/src/lib/defenseInference.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const next = (o) => o.nextState ?? o.partialResult;
  const KO = "탁쳐서떨구기", WATER = "신비의물방울";
  const G = (ab = "까칠한피부", sp = "한카리아스", item = null) => mon(sp, [KO], ab, item, P0);
  const T = (item = null, ab = "먹보", sp = "잠만보") => mon(sp, ["잠꼬대"], ab, item, P0);
  const acc6 = (st) => { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; return st; };

  // 평가기 직접 호출(화면·역산과 같은 경로) — 첫 타 위력
  const slot = (sp, ab, item) => ({ pokemonId: sp, moves: [KO, null, null, null], ability: ab, item, nature: null, points: { ...P0 } });
  // 8.3 D3-fix-100: ×1.5는 위력이 아니라 위력 체인(baseMultiplier)에 들어간다 — 위력 × 체인으로 본다(97 → 97.5)
  const power = (att, def, opt = {}) => { const p = ev.evaluateSlotMatchup(att, data.getMove(KO), def, opt)?.damageParts; return p && p.hitPowers[0] * p.baseMultiplier; };
  const g = slot("한카리아스", "까칠한피부", null);
  guard("D3-fix79 1: 평가기 — 도구 보유 97.5 / 도구 없음·미지정 65 (×1.5)", () => eq([power(g, slot("잠만보", "먹보", WATER)), power(g, slot("잠만보", "먹보", null))], [97.5, 65]));
  guard("D3-fix79 2: 평가기 — 소모된 도구 65 / 제 종 메가스톤 65(fix-110: 남의 종 스톤은 ×1.5) / 점착 보유는 97.5 / 테크니션도 97.5(미적용)", () =>
    eq([power(g, slot("잠만보", "먹보", "자뭉열매"), { defenderItemConsumed: true }), power(g, slot("한카리아스", "까칠한피부", "한카리아스나이트")), power(g, slot("잠만보", "점착", WATER)), power(slot("핫삼", "테크니션", null), slot("잠만보", "먹보", WATER))], [65, 65, 97.5, 97.5]));
  guard("D3-fix79 3: 평가기 — 탁쳐서떨구기가 아닌 기술은 불변(지진 위력 100)", () => {
    const r = ev.evaluateSlotMatchup(g, data.getMove("지진"), slot("잠만보", "먹보", WATER), {}); return eq(r?.damageParts?.hitPowers?.[0], 100);
  });

  // AI 피해 예측 — 엔진 실제 피해의 기대값
  const predict = (a, b, setup) => {
    const st = acc6(battle([a], [b])); if (setup) setup(st);
    const e = md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove(KO));
    return { dmg: Math.round(e.damageFraction * st.b.maxHp * 10) / 10, hits: Math.round(e.expected * 100) / 100 };
  };
  guard("D3-fix79 4: AI 예측 — 도구 없음 48.6 / 신비의물방울 72.2(엔진 52 / 77의 기대값)", () => eq([predict(G(), T()).dmg, predict(G(), T(WATER)).dmg], [48.6, 72.2]));
  guard("D3-fix79 5: AI 예측 — 점착 보유(도구 유지, 계속 ×1.5) 기대 타수 3.88 / 점착 아니면 4.88(첫 사용만 ×1.5, R2)", () =>
    eq([predict(G(), T(WATER, "점착")).hits, predict(G(), T(WATER)).hits], [3.88, 4.88]));
  guard("D3-fix79 6: AI 예측 — 서투름 상대(이어롭)도 ×1.5: 59.0 (도구 없음 40.1, R1)", () => eq([predict(G(), T(WATER, "서투름", "이어롭")).dmg, predict(G(), T(null, "서투름", "이어롭")).dmg], [59.0, 40.1]));
  guard("D3-fix79 7: AI 예측 — 매직룸 중에도 ×1.5: 72.2 (R1)", () => eq(predict(G(), T(WATER), (st) => { st.magicRoomTurnsRemaining = 5; }).dmg, 72.2));

  // 엔진 불변 대조 — 실제 피해
  const loss = (item) => { const st = acc6(battle([G()], [T(item)])); const hp0 = st.b.currentHp; const s = next(rt.runTurn(st, mv(KO), mv("잠꼬대"), R(0.999))); return hp0 - s.b.currentHp; };
  guard("D3-fix79 8: 엔진 불변 — 실제 피해 도구 없음 52 / 신비의물방울 77(fix-72 이후와 같음)", () => eq([loss(null), loss(WATER)], [52, 77]));

  // 방어 역산: 실제 77 → 52 연속 관측
  guard("D3-fix79 9: 방어 역산 — 1회(77)는 신비의물방울 가정에서 성립·도구 없음에서 모순 / 연속 2회(77·52)도 성립(R3)", () => {
    const pct = (hp) => di.displayPercent(hp, 235);
    const inf = (item, obs) => di.inferDefense({ attacker: g, defender: slot("잠만보", "먹보", item), observations: obs, tolerance: 0 }, false)?.status;
    const o1 = { move: data.getMove(KO), critical: false, before: 100, after: pct(235 - 77) };
    const o2 = { move: data.getMove(KO), critical: false, before: pct(235 - 77), after: pct(235 - 77 - 52) };
    return eq([inf(WATER, [o1]), inf(null, [o1]), inf(WATER, [o1, o2])], ["ok", "contradiction", "ok"]);
  });
}
