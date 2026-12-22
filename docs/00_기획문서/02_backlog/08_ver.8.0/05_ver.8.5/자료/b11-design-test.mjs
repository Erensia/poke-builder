// 8.5 B11 노말주얼은 실제로 타격할 때만 소모. 기대값은 Showdown bbd68c4f 실행 결과(8.5 자료/b11-design-sd.cjs).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B11 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  // [주얼 남음, 상대 HP가 깎였거나 대타가 깎였는가]
  const play = (move, { b = ["잠만보", "먹보"], bm = "칼춤", ab = "일찍기상", acc, sub, dHp, roll = 0.999 } = {}) => {
    let st = battle([mon("캥카", [move, "칼춤"], ab, "노말주얼", pts())], [mon(b[0], [bm, "칼춤"], b[1], null, pts())]);
    st.a.accuracyStages.accuracy = acc ?? 6;
    if (acc) st.b.accuracyStages.evasion = 6;
    if (sub) st.b.substituteHp = sub; if (dHp) st.b.currentHp = dHp;
    const hp = st.b.currentHp;
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(move) }, { kind: "move", move: data.getMove(bm) }, () => roll);
    const a = o.nextState.sideA.party[0], d = o.nextState.sideB.party[0];
    return [!!a.currentItemId && !a.itemConsumed, d.currentHp < hp || (sub !== undefined && (d.substituteHp ?? 0) < sub)];
  };
  const KEPT = [true, false], USED = [false, true];
  guard("1 맞으면 소모", USED, () => play("누르기"));
  guard("2 빗나가면 남음", KEPT, () => play("누르기", { acc: -6 }));
  guard("3 방어에 막히면 남음", KEPT, () => play("누르기", { bm: "방어" }));
  guard("4 고스트 무효면 남음", KEPT, () => play("누르기", { b: ["팬텀", "저주받은바디"] }));
  guard("5 대타가 맞아도 소모", USED, () => play("누르기", { sub: 100 }));
  guard("6 방음에 소리 기술이면 남음", KEPT, () => play("하이퍼보이스", { b: ["짜랑고우거", "방음"] }));
  guard("7 방탄에 구슬 기술이면 남음", KEPT, () => play("웨더볼", { b: ["짜랑고우거", "방탄"] }));
  guard("8 여왕의위엄에 선제 기술이면 남음", KEPT, () => play("전광석화", { b: ["달코퀸", "여왕의위엄"] }));
  guard("9 옹골참에 일격기면 남음", KEPT, () => play("뿔드릴", { b: ["무장조", "옹골참"] }));
  guard("9b 일격기 명중이면 소모", USED, () => play("뿔드릴", { roll: 0 }));
  guard("10 죽기살기 HP 조건 실패면 남음", KEPT, () => play("죽기살기", { dHp: 50 }));
  guard("11 하늘로 날아 피하면 남음", KEPT, () => play("누르기", { b: ["프테라", "프레셔"], bm: "공중날기" }));
  guard("12 연속기면 소모", USED, () => play("스위프뺨치기"));
  guard("13 분노의앞니면 소모", USED, () => play("분노의앞니"));
  guard("14 바둥바둥이면 소모", USED, () => play("바둥바둥"));
  guard("15 비축 없는 토해내기면 남음", KEPT, () => play("토해내기"));
  guard("16 반동기면 소모", USED, () => play("이판사판태클"));
  guard("17 배짱이면 고스트에게도 소모", USED, () => play("누르기", { b: ["팬텀", "저주받은바디"], ab: "배짱" }));
  guard("18 탈이 막아도 소모", [false, true], () => play("누르기", { b: ["따라큐", "탈"], ab: "배짱" }));
  guard("19 페어리스킨이면 남음", [true, true], () => play("누르기", { ab: "페어리스킨" }));
}
