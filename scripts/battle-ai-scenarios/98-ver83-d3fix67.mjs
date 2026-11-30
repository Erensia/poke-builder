// 8.3 D3-fix-67 (E8-64) 강철정신: 강철 타입 기술 위력 ×1.5(공격자 자신·아군만 — 싱글에서는 자신). 데이터 modifiers 한 줄(stage 없음 = 위력 단계).
// Showdown 965a535 steelyspirit.onAllyBasePower(우선도 22) chainModify(1.5). 나이킹 Lv50·포인트 0, 최대 난수(rnd 0.999) 실측값을 쓴다.
// 설계 `8.3-D3-fix67-강철정신설계.md` §4(시험 ①~⑩), 검수 `…-검수.md`.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const M = (id, moves, ab, item = null) => mon(id, moves, ab, item, P0);
  const IDLE = mv("잠꼬대"); // 깨어 있어 실패 — 상대 무동작
  const FILL = () => M("잠만보", ["잠꼬대"], "두꺼운지방");
  const ON = "강철정신", CTRL = "전투무장";
  // a(나이킹)가 move를 한 번 쓴 피해(상대 HP 감소)
  const dmg = (ab, move, foe = FILL(), { item = null, rnd = R(0.999), bc = IDLE, moves = [move] } = {}) => {
    const st0 = battle([M("나이킹", moves, ab, item), FILL()], [foe, FILL()]);
    const o = rt.runTurn(st0, mv(move), bc, rnd); const st = o.nextState ?? o.partialResult;
    return st0.b.currentHp - st.b.currentHp;
  };
  const near = (a, b, r) => b > 0 && Math.abs(a / b - r) < 0.04;

  // ① 아이언헤드 vs 잠만보: 123 / 82(Showdown 실측)
  guard("D3-fix67 1: 나이킹 아이언헤드 vs 잠만보 — 강철정신 123 / 전투무장 82", () => eq([dmg(ON, "아이언헤드"), dmg(CTRL, "아이언헤드")], [123, 82]));
  // ② 러스터캐논(특수) 45/30, 아이언테일(75% — 명중 판정을 피해 비율로)
  guard("D3-fix67 2a: 러스터캐논 — 45 / 30", () => eq([dmg(ON, "러스터캐논"), dmg(CTRL, "러스터캐논")], [45, 30]));
  guard("D3-fix67 2b: 아이언테일 — 대조의 약 1.5배", () => { const a = dmg(ON, "아이언테일", FILL(), { rnd: R(0.5) }), b = dmg(CTRL, "아이언테일", FILL(), { rnd: R(0.5) }); return near(a, b, 1.5) ? true : `${a} / ${b}`; });
  // ③ 비강철 기술은 그대로
  guard("D3-fix67 3: 섀도클로(비강철) — 대조와 같다", () => { const z = () => M("리자몽", ["잠꼬대"], "맹화"), a = dmg(ON, "섀도클로", z()), b = dmg(CTRL, "섀도클로", z()); return a > 0 && a === b ? true : `${a} / ${b}`; });
  // ④ 평가기(결정력) — 강철 기술 ×1.5, 비강철 ×1
  guard("D3-fix67 4: 평가기 offensePower — 아이언헤드 ×1.5 / 섀도클로 ×1 (evaluateSlotMatchup·computeSoloOffensePower)", () => {
    const on = M("나이킹", ["아이언헤드", "섀도클로"], ON).slot, ctl = M("나이킹", ["아이언헤드", "섀도클로"], CTRL).slot, foe = M("리자몽", ["잠꼬대"], "맹화").slot, foeSn = FILL().slot;
    const off = (s, id) => me.evaluateSlotMatchup(s, data.getMove(id), id === "아이언헤드" ? foeSn : foe, {})?.offensePower ?? 0;
    const solo = (s, id) => me.computeSoloOffensePower(s, data.getMove(id), {}) ?? 0;
    const r = (f, id) => f(on, id) / f(ctl, id);
    return near(r(off, "아이언헤드"), 1, 1.5) && near(r(solo, "아이언헤드"), 1, 1.5) && near(r(off, "섀도클로"), 1, 1) && near(r(solo, "섀도클로"), 1, 1) ? true : `eval ${r(off, "아이언헤드")} solo ${r(solo, "아이언헤드")} 섀도 ${r(off, "섀도클로")}`;
  });
  // ⑤ 금속코트·생명의구슬 — 위력 단계는 금속코트와 곱해져도 어긋나지 않는다(Showdown 147/54/160)
  guard("D3-fix67 5: 금속코트 아이언헤드 147 / 금속코트 러스터캐논 54 / 생명의구슬 아이언헤드 160 (대조 99·36·107)", () => {
    const got = [dmg(ON, "아이언헤드", FILL(), { item: "금속코트" }), dmg(ON, "러스터캐논", FILL(), { item: "금속코트" }), dmg(ON, "아이언헤드", FILL(), { item: "생명의구슬" })];
    const ctl = [dmg(CTRL, "아이언헤드", FILL(), { item: "금속코트" }), dmg(CTRL, "러스터캐논", FILL(), { item: "금속코트" }), dmg(CTRL, "아이언헤드", FILL(), { item: "생명의구슬" })];
    return eq([got, ctl], [[147, 54, 160], [99, 36, 107]]);
  });
  // ⑥ 약점·반감 비율 유지(리자몽 반감 36 → 54, 픽시는 비율로)
  guard("D3-fix67 6: 리자몽(반감) 아이언헤드 54 / 36, 픽시(약점) 비율 ×1.5", () => {
    const z = [dmg(ON, "아이언헤드", M("리자몽", ["잠꼬대"], "맹화")), dmg(CTRL, "아이언헤드", M("리자몽", ["잠꼬대"], "맹화"))];
    const px = () => mon("픽시", ["잠꼬대"], "매직가드", null, pts({ hp: 32 })); // HP 포인트 32(최대). 약점 ×1.5는 그래도 HP 202에서 잘려 비율이 다 안 보인다 → ≥1.3배로 본다(현행은 152 / 152로 같다)
    const p = [dmg(ON, "아이언헤드", px()), dmg(CTRL, "아이언헤드", px())];
    return eq(z, [54, 36]) === true && p[0] >= p[1] * 1.3 ? true : `리자몽 ${z} 픽시 ${p}`;
  });
  // ⑦ 가변 위력 — 자이로볼(vs 한카리아스) 34 → 51, 헤비봄버(vs 피카츄) 72 → 108
  guard("D3-fix67 7: 자이로볼 vs 한카리아스 51 / 34, 헤비봄버 vs 피카츄 108 / 72", () => {
    const g = [dmg(ON, "자이로볼", M("한카리아스", ["잠꼬대"], "까칠한피부")), dmg(CTRL, "자이로볼", M("한카리아스", ["잠꼬대"], "까칠한피부"))];
    const h = [dmg(ON, "헤비봄버", M("피카츄", ["잠꼬대"], "정전기")), dmg(CTRL, "헤비봄버", M("피카츄", ["잠꼬대"], "정전기"))];
    return eq([g, h], [[51, 34], [108, 72]]);
  });
  // ⑧ 메탈버스트(받은 피해 기반 고정 피해) — 강철정신이 있어도 같다
  guard("D3-fix67 8: 메탈버스트 — 대조와 같다(고정 피해)", () => {
    const f = (ab) => {
      const st0 = battle([M("나이킹", ["메탈버스트"], ab), FILL()], [M("한카리아스", ["섀도클로"], "까칠한피부"), FILL()]);
      const o = rt.runTurn(st0, mv("메탈버스트"), mv("섀도클로"), R(0.999)); const st = o.nextState ?? o.partialResult;
      return st0.b.currentHp - st.b.currentHp;
    };
    const a = f(ON), b = f(CTRL); return a > 0 && a === b ? true : `${a} / ${b}`;
  });
  // ⑨ 상대가 강철정신이어도 내 강철 기술은 그대로(공격자 쪽 특성만 본다)
  guard("D3-fix67 9: 상대 나이킹(강철정신 / 전투무장)에게 메타그로스 아이언헤드 — 같다", () => {
    const f = (ab) => { const st0 = battle([M("메타그로스", ["아이언헤드"], "클리어바디"), FILL()], [M("나이킹", ["잠꼬대"], ab), FILL()]); const o = rt.runTurn(st0, mv("아이언헤드"), IDLE, R(0.999)); const st = o.nextState ?? o.partialResult; return st0.b.currentHp - st.b.currentHp; };
    const a = f(ON), b = f(CTRL); return a > 0 && a === b ? true : `${a} / ${b}`;
  });
  // ⑩ 스킬스왑으로 강철정신을 가져간 픽시의 코멧펀치(Showdown 23 / 15)
  guard("D3-fix67 10: 스킬스왑으로 강철정신을 가져간 픽시의 코멧펀치 — 대조(전투무장)의 약 1.5배", () => {
    const f = (ab) => {
      const st0 = battle([M("픽시", ["스킬스왑", "코멧펀치"], "매직가드"), FILL()], [M("나이킹", ["잠꼬대"], ab), FILL()]);
      const o1 = rt.runTurn(st0, mv("스킬스왑"), IDLE, R(0.999)); const s1 = o1.nextState ?? o1.partialResult;
      const o2 = rt.runTurn(s1, mv("코멧펀치"), IDLE, R(0.5)); const s2 = o2.nextState ?? o2.partialResult;
      return [s2.a.abilityName ?? null, s1.b.currentHp - s2.b.currentHp];
    };
    const a = f(ON), b = f(CTRL);
    return a[1] > 0 && b[1] > 0 && near(a[1], b[1], 1.5) ? true : `${JSON.stringify(a)} / ${JSON.stringify(b)}`;
  });
}
