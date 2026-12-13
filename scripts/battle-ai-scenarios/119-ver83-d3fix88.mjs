// 8.3 D3-fix-88 (E10-09 + 검수 R1~R6) 고정 비율 회복 6종은 Showdown `Math.round`(0.5 올림), 꿀꺽은 `modify`(4096 식, 0.5 내림)다.
// 설계 `8.3-D3-fix88-회복반올림설계.md` §3-A·§4. 기대값은 Showdown 실측. 한카리아스 최대 HP 183, 샤미드 205, 나인테일 148, 갸라도스 170.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/battle/ai/evaluator.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const next = (o) => o.nextState ?? o.partialResult;
  const IDLE = "잠꼬대";
  // a가 move를 쓰고 b는 가만히. a의 HP를 hp로 맞춘 뒤 회복량(+턴 끝 잔여 없음)을 돌려준다
  const heal = (sp, move, hp, { stock = 0, opp = "잠만보", oppHp } = {}) => {
    const st = battle([mon(sp, [move, IDLE], "먹보", null, P0)], [mon(opp, [IDLE], "먹보", null, P0)]);
    const max = st.a.maxHp; const h = typeof hp === "function" ? hp(max) : hp;
    st.a.currentHp = h; st.a.stockpileCount = stock;
    if (oppHp) st.b.currentHp = oppHp(st.b.maxHp);
    const b0 = st.b.currentHp;
    const s = next(rt.runTurn(st, mv(move), mv(IDLE), () => 0.5));
    return { gain: s.a.currentHp - h, bgain: s.b.currentHp - b0, max };
  };
  const half = (m) => Math.floor(m / 2);
  guard("D3-fix88 1: 한카리아스(183) 날개쉬기류 4기술 HP 절반·HP 10% → 92", () => eq(["게으름피우기", "HP회복", "우유마시기"].flatMap((m) => [heal("한카리아스", m, half).gain, heal("한카리아스", m, (x) => Math.floor(x / 10)).gain]), [92, 92, 92, 92, 92, 92]));
  guard("D3-fix88 2: 샤미드(205) 1/2 회복 30% → 103, 생명의물방울 51(불변)", () => eq([heal("샤미드", "HP회복", (x) => Math.floor(x * 0.3)).gain, heal("샤미드", "생명의물방울", (x) => Math.floor(x * 0.3)).gain], [103, 51]));
  guard("D3-fix88 3: 생명의물방울 최대 HP 183 → 46", () => eq(heal("한카리아스", "생명의물방울", half).gain, 46));
  guard("D3-fix88 4: 치유파동(상대 한카리아스 183, 상대 HP 절반) → 상대 +92(반올림)", () => eq(heal("잠만보", "치유파동", half, { opp: "한카리아스", oppHp: half }).bgain, 92));
  guard("D3-fix88 5: 꿀꺽 비축 1/2/3, 최대 HP 183·HP 20% → 46/91/147", () => eq([1, 2, 3].map((n) => heal("한카리아스", "꿀꺽", (x) => Math.floor(x * 0.2), { stock: n }).gain), [46, 91, 147]));
  guard("D3-fix88 7: 만피 회복은 실패(변화 없음)", () => eq(heal("한카리아스", "HP회복", (x) => x).gain, 0));
  guard("D3-fix88 8: 짝수 최대 HP(나인테일 148) 1/2 → 74, 생명의물방울 37", () => eq([heal("나인테일", "HP회복", half).gain, heal("나인테일", "생명의물방울", half).gain], [74, 37]));
  guard("D3-fix88 9: AI 꿀꺽 추정이 비축 0에서도 NaN이 아니다", () => {
    const st = battle([mon("한카리아스", ["꿀꺽", IDLE], "먹보", null, P0)], [mon("잠만보", [IDLE], "먹보", null, P0)]);
    st.a.currentHp = half(st.a.maxHp); st.a.stockpileCount = 0;
    const opts = ev.evaluateOptions(st, "a");
    const o = opts.find((x) => x.move?.id === "꿀꺽");
    return eq([!!o, Number.isFinite(o?.support?.healedHpFraction), Number.isFinite(o?.support?.healNetGain)], [true, true, true]);
  });
  guard("D3-fix88 10: 최대 HP ÷4 나머지 2(갸라도스 170) — 생명의물방울 43, 꿀꺽 1단 42", () => eq([heal("갸라도스", "생명의물방울", half).gain, heal("갸라도스", "꿀꺽", (x) => Math.floor(x * 0.2), { stock: 1 }).gain], [43, 42]));
}
