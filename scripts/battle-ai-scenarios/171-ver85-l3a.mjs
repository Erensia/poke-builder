// 8.5 L3 A — 기술 값을 Showdown champions에 맞춘다(싱글 실패 기술·분류). 근거: 설계서/8.5-L3-기술값·학습표설계.md(검수 R1~R2).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const uc = await server.ssrLoadModule("/src/lib/battle/ai/usageConditions.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 L3a " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const act = (v) => ({ kind: "move", move: data.getMove(v) });
  const lead = (side) => side.party[side.activeIndex];
  const cls = (n) => data.getMove(n).classification ?? [];

  // 1. 싱글에서 실패하는 변화기: 드래곤옐·코칭·당신먼저(새로) — 실패 뒤 분함의발구르기 ×2, AI 후보에서 제외
  // 사이드체인지는 SD가 실패로 세지 않으므로 2배가 되지 않는다(아로마미스트는 대조)
  const second = (first) => {
    const mk = () => battle([mon("잠만보", [first, "분함의발구르기"], "먹보", null, pts())], [mon("잠만보", ["칼춤"], "먹보", null, pts())]);
    let st = rt.runTurn(mk(), act(first), act("칼춤"), () => 0.999).nextState;
    const hp = lead(st.sideB).currentHp;
    st = rt.runTurn(st, act("분함의발구르기"), act("칼춤"), () => 0.999).nextState;
    return hp - lead(st.sideB).currentHp;
  };
  const base = second("도발"), ratio = (m) => Math.round((second(m) / base) * 10) / 10;
  for (const m of ["드래곤옐", "코칭", "당신먼저", "아로마미스트"]) guard(`1 ${m}(싱글): 다음 턴 분함의발구르기 ×2`, 2, () => ratio(m));
  guard("2 사이드체인지: 실패로 세지 않아 분함의발구르기 ×1", 1, () => ratio("사이드체인지"));
  guard("3 failsInSingles: AI 사용 불가", [true, true, true, false], () => {
    const st = battle([mon("잠만보", ["칼춤"], "먹보", null, pts())], [mon("잠만보", ["칼춤"], "먹보", null, pts())]);
    return ["드래곤옐", "코칭", "당신먼저", "사이드체인지"].map((n) => uc.isUsageBlocked(st, st.a, data.getMove(n), st.b));
  });

  // 4. 분류 — 설계 A3~A6(Showdown punch·slicing·wind·bullet)
  guard("4 암해머 펀치", true, () => cls("암해머").includes("펀치"));
  guard("5 브레이크클로 베기", true, () => cls("브레이크클로").includes("베기"));
  guard("6 에어커터 베기+바람", [true, true], () => [cls("에어커터").includes("베기"), cls("에어커터").includes("바람")]);
  guard("7 록블라스트·전자포·암석포·부리캐논 구슬/폭탄", [true, true, true, true], () => ["록블라스트", "전자포", "암석포", "부리캐논"].map((n) => cls(n).includes("구슬/폭탄")));
  // 8. 분류 개수 고정(다음 기술 추가 때 누락을 잡는다) + tags와 일치
  const count = (c) => data.MOVES.filter((m) => (m.classification ?? []).includes(c)).length;
  guard("8 분류별 개수", { 베기: 22, 춤: 9, "구슬/폭탄": 19, 물기: 8, 소리: 25, 펀치: 16, 파동: 6, 바람: 9, 가루: 6 }, () => Object.fromEntries(["베기", "춤", "구슬/폭탄", "물기", "소리", "펀치", "파동", "바람", "가루"].map((c) => [c, count(c)])));
  guard("9 tags 펀치·베기·소리·바람·폭탄이면 classification에도 있다", [], () => data.MOVES.filter((m) => [["펀치", "펀치"], ["베기", "베기"], ["소리", "소리"], ["바람", "바람"], ["폭탄", "구슬/폭탄"]].some(([t, c]) => (m.tags ?? []).includes(t) && !(m.classification ?? []).includes(c))).map((m) => m.name));
}
