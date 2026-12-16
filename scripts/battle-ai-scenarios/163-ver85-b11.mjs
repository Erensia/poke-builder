// 8.5 B11 노말주얼은 실제로 타격할 때만 소모. 기대값은 Showdown bbd68c4f 실행 결과(8.5 자료/b11-design-sd.cjs·b11-review-scenes.mjs).
export default async function ({ server, data, mon, battle, pts, check }) {
  // 설계 시험: [주얼 남음, 상대(대타) HP가 깎였는가]
  {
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
  // 검수 시험: 남은 주얼의 뒤 영향·훔치기(R1)·화면 문구
  {
    const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
    const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
    const React = (await import("react")).default;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B11 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
    // a = [종, 특성, 기술들], b = [종, 특성, 기술들, 도구], turns = 턴별 [a 기술 번호, b 기술 번호, a 빗나감]
    const play = (a, b, turns = [[0, 0]], set) => {
      let st = battle([mon(a[0], a[2], a[1], "노말주얼", pts())], [mon(b[0], b[2] ?? ["칼춤", "방어"], b[1], b[3] ?? null, pts())]), act;
      set?.(st);
      for (const [x, y, miss] of turns) {
        st.a.accuracyStages.accuracy = miss ? -6 : 6; st.b.accuracyStages.accuracy = 6;
        const mv = (l, i) => ({ kind: "move", move: data.getMove(l[i]) });
        const o = rt.runTurn(st, mv(a[2], x), mv(b[2] ?? ["칼춤", "방어"], y), () => 0.999);
        act = o.result.actions.find((q) => q.actor === "a"); st = o.nextState;
      }
      const A = st.sideA.party[0], B = st.sideB.party[0], it = (f) => (f.itemConsumed ? null : f.currentItemId ?? null);
      const text = renderToStaticMarkup(React.createElement(AML.ActionLines, { action: act, actorName: a[0], defenderName: b[0], headDamage: act.damage, headDamagePercent: act.damagePercent })).replace(/<[^>]+>/g, "");
      return { A, B, aIt: it(A), bIt: it(B), text };
    };
    const K = (...m) => ["캥카", "일찍기상", m], L = ["잠만보", "먹보"], G = "노말주얼", GH = ["팬텀", "저주받은바디"], MISS = [[0, 0, 1]];
    // 남는 경우
    guard("N1 대폭발이 빗나가면 사용자는 기절하고 주얼은 남는다", [0, G], () => { const r = play(K("대폭발"), L, MISS); return [r.A.currentHp, r.aIt]; });
    guard("N2 연속기: 첫 타 빗나감 / 방어", [G, G], () => [play(K("찍찍베기"), L, MISS).aIt, play(K("더블어택"), L, [[0, 1]]).aIt]);
    guard("N3 뿔드릴·분노의앞니 → 고스트", [G, G], () => [play(K("뿔드릴"), GH).aIt, play(K("분노의앞니"), GH).aIt]);
    guard("N4 비축한 토해내기 → 고스트", G, () => play(K("비축하기", "토해내기"), GH, [[0, 0], [1, 0]]).aIt);
    guard("N5 킹실드(배짱이라 무효는 아님): 공격 -1, 남는다", [G, -1], () => { const r = play(["캥카", "배짱", ["누르기"]], ["킬가르도", "배틀스위치", ["킹실드"]]); return [r.aIt, r.A.stages.atk]; });
    guard("N6 비 + 웨더볼(물)이면 남는다", G, () => play(K("웨더볼"), L, undefined, (s) => { s.weather = "비"; s.weatherTurnsRemaining = 5; }).aIt);
    guard("N7 대타가 있어도 빗나가면 남는다", G, () => play(K("누르기"), L, MISS, (s) => { s.b.substituteHp = 40; }).aIt);
    // 소모하는 경우
    guard("H1 페인트가 방어를 뚫으면 쓴다", [null, 198], () => { const r = play(K("페인트"), L, [[0, 1]]); return [r.aIt, r.B.currentHp]; });
    guard("H2 더블어택 두 타 모두 1.3배", 149, () => play(K("더블어택"), L).B.currentHp);
    // 남은 주얼이 뒤에 미치는 영향
    guard("T1 빗나간 다음 턴에 1.3배", [null, 133], () => { const r = play(K("누르기"), L, [[0, 0, 1], [0, 0]]); return [r.aIt, r.B.currentHp]; });
    guard("T2 방어에 막힌 다음 턴에 1.3배", 133, () => play(K("누르기"), L, [[0, 1], [0, 0]]).B.currentHp);
    guard("T3 쓴 다음 턴은 1배", 55, () => play(K("누르기"), L, [[0, 0], [0, 0]]).B.currentHp);
    guard("T4 곡예: 맞으면 켜지고 빗나가면 안 켜진다", [true, false], () => [!!play(["루차불", "곡예", ["누르기"]], L).A.unburdenActive, !!play(["루차불", "곡예", ["누르기"]], L, MISS).A.unburdenActive]);
    guard("T5 애크러뱃: 빗나간 뒤 1배 / 쓴 뒤 2배", [186, 72], () => [[0, 0, 1], [0, 0]].map((t) => play(["루차불", "틈새포착", ["누르기", "애크러뱃"]], L, [t, [1, 0]]).B.currentHp));
    guard("T6 폴터가이스트: 빗나가 주얼이 남으면 맞고, 썼으면 실패", [94, 170], () => [MISS, undefined].map((t) => play(["님피아", "둔감", ["누르기"]], ["잠만보", "먹보", ["폴터가이스트"]], t).A.currentHp));
    // R1 주얼을 쓴 행동에서는 도구를 못 훔친다
    guard("S1 탐내기: 쓴 턴엔 못 훔치고 다음 턴에 훔친다", [[null, "구애스카프"], ["구애스카프", null]], () => [[[0, 0]], [[0, 0], [0, 0]]].map((t) => { const r = play(K("탐내기"), [...L, undefined, "구애스카프"], t); return [r.aIt, r.bIt]; }));
    guard("S2 매지션: 본체·대타 모두 쓴 턴엔 못 훔친다", [[null, "구애스카프"], [null, "구애스카프"]], () => [null, 40].map((s) => { const r = play(["마폭시", "매지션", ["객기"]], [...L, undefined, "구애스카프"], undefined, (q) => { if (s) q.b.substituteHp = s; }); return [r.aIt, r.bIt]; }));
    // 화면
    guard("U1 주얼 문구는 썼을 때만", [true, false], () => [play(K("누르기"), L).text.includes(G), play(K("누르기"), L, MISS).text.includes(G)]);
  }
}
