// 8.5 B10 힘껏펀치: 쓰기 전에 몸에 피해 기술을 맞으면 집중이 흐트러져 기술이 나가지 않는다. 기대값은 Showdown bbd68c4f 실행 결과(8.5 자료/b10-design-sd.cjs).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const r_mf = await server.ssrLoadModule("/src/lib/battle/moveFailure.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B10 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const FP = "힘껏펀치", TT = "분함의발구르기", ALL = ["칼춤", "누르기", "속이기", "카운터", "죽기살기"];
  // turns = [[a 기술, b 기술], …]. 마지막 턴 a의 행동·문구와 양쪽 상태를 돌려준다. p = { sub, miss, ghost, aFull, bHp }
  const play = (turns, p = {}) => {
    let st = battle([mon(p.ghost ? "팬텀" : "루카리오", [FP, TT], p.ghost ? "저주받은바디" : "불굴의마음", null, pts())], [mon("엘풍", ALL, "짓궂은마음", null, pts())]);
    st.a.accuracyStages.accuracy = 6; if (p.miss) st.b.accuracyStages.accuracy = -6;
    if (p.sub) st.a.substituteHp = p.sub; if (p.bHp) st.b.currentHp = p.bHp;
    const dmg = []; let o, act, text;
    for (const [x, y] of turns) {
      const hp = st.b.currentHp;
      o = rt.runTurn(st, { kind: "move", move: data.getMove(x) }, { kind: "move", move: data.getMove(y) }, () => 0.999);
      st = o.nextState; act = o.result.actions.find((z) => z.actor === "a");
      text = act && renderToStaticMarkup(React.createElement(AML.ActionLines, { action: act, actorName: "루카리오", defenderName: "엘풍", headDamage: act.damage, headDamagePercent: act.damagePercent })).replace(/<[^>]+>/g, "");
      dmg.push(hp - st.b.currentHp);
    }
    const a = st.sideA.party[0], b = st.sideB.party[0];
    return { a, b, act, text, dmg, announce: o.result.turnStartAnnouncements ?? [], pp: a.remainingPp[FP], lost: act?.blockedReason === "focusLost" };
  };
  guard("1 상대가 변화기면 성공, PP 19", [true, 19], () => { const r = play([[FP, "칼춤"]]); return [r.dmg[0] > 0, r.pp]; });
  guard("2 상대 누르기에 맞으면 실패, PP 20, 문구", [true, 0, 20, true], () => { const r = play([[FP, "누르기"]]); return [r.lost, r.dmg[0], r.pp, r.text.includes("집중이 흐트러져")]; });
  guard("2b 실패도 '실패'로 친다(분함의발구르기·그러나 실패)", true, () => { const mf = r_mf; return mf.actionFailed(play([[FP, "누르기"]]).act); });
  guard("3 대타가 맞으면 성공, 대타는 깎임", [true, true, 19], () => { const r = play([[FP, "누르기"]], { sub: 60 }); return [r.dmg[0] > 0, r.b.currentHp < r.b.realStats.hp && r.a.substituteHp > 0 && r.a.substituteHp < 60, r.pp]; });
  guard("4 상대 기술이 빗나가면 성공", true, () => play([[FP, "누르기"]], { miss: 1 }).dmg[0] > 0);
  guard("5 상대 기술이 무효(고스트)면 성공", true, () => play([[FP, "누르기"]], { ghost: 1 }).dmg[0] > 0);
  guard("6 속이기(풀죽음)은 풀죽음 없이 집중 실패, 불굴의마음 없음", [true, 0, false], () => { const r = play([[FP, "속이기"]]); return [r.lost, r.a.stages.spe, r.text.includes("풀이 죽")]; });
  guard("7 실패한 다음 턴 분함의발구르기 2배(성공한 다음 턴 대비)", true, () => { const x = play([[FP, "누르기"], [TT, "칼춤"]]).dmg[1], y = play([[FP, "칼춤"], [TT, "칼춤"]]).dmg[1]; return x >= 2 * y - 2 && x <= 2 * y + 2; });
  guard("8 카운터(−5)보다 먼저 나가고 되받는다", [true, true], () => { const r = play([[FP, "카운터"]]); return [r.dmg[0] > 0, r.a.currentHp < r.a.realStats.hp]; });
  guard("9 죽기살기에 맞으면 실패(B9)", [true, 30], () => { const r = play([[FP, "죽기살기"]], { bHp: 30 }); return [r.lost, r.a.currentHp]; });
  guard("10 대타가 계속 맞아도 두 턴 성공, PP 18", [true, true, 18], () => { const r = play([[FP, "누르기"], [FP, "칼춤"]], { sub: 60 }); return [r.dmg[0] > 0, r.dmg[1] > 0, r.pp]; });
  guard("11 턴 시작 안내", true, () => play([[FP, "칼춤"]]).announce.some((s) => s.includes("정신을 집중하고 있다")));
  guard("12 힘껏펀치를 안 고르면 영향 없음", [false, 0], () => { const r = play([[TT, "누르기"]]); return [r.lost, r.a.stages.spe]; });
  // 검수 추가(R5) — 자료/b10-review-test.mjs
  {
  const FP = "힘껏펀치";
  // [막힌 이유(없으면 null), 남은 PP, 안내 줄] — turns = [[a 기술, b 기술], …], 마지막 턴 기준
  const play = (turns, { sp = "루카리오", ab = "불굴의마음", item = null, bItem = null, bMoves = [], aMoves = [FP, "칼춤"], bAb = "짓궂은마음", sub, low, set } = {}) => {
    const bench = () => mon("잠만보", ["칼춤"], "먹보", null, pts());
    let st = battle([mon(sp, aMoves, ab, item, pts()), bench()], [mon("엘풍", [...bMoves, "칼춤"], bAb, bItem, pts()), bench()]);
    st.a.accuracyStages.accuracy = st.b.accuracyStages.accuracy = 6;
    if (sub) st.a.substituteHp = sub; set?.(st);
    let o, first;
    for (const [x, y] of turns) {
      o = rt.runTurn(st, { kind: "move", move: data.getMove(x) }, { kind: "move", move: data.getMove(y) }, () => (low ? 0 : 0.999));
      first = o.result ?? o.partialResult;
      for (let i = 0; i < 3 && o.awaitingSelfSwitch; i++) o = rt.resumeTurn(o._ctx, 1);
      st = o.nextState;
    }
    const a = st.sideA.party[0], act = o.result.actions.find((z) => z.actor === "a");
    return { st, a, act, r: [act?.blockedReason ?? null, a.remainingPp[FP]], ann: first.turnStartAnnouncements };
  };
  // 필수 정정 R1
  guard("R1 일루전이면 위장한 이름으로 안내(정체가 드러나지 않음)", ["잠만보는 정신을 집중하고 있다!"], () => play([[FP, "칼춤"]], { sp: "히스이조로아크", ab: "일루전" }).ann);
  // 권고 R2
  guard("R2 둘 다 힘껏펀치: 빠른 쪽부터 안내, 느린 쪽이 실패", [["엘풍", "루카리오"], "focusLost"], () => { const p = play([[FP, FP]], { bMoves: [FP] }); return [p.ann.map((s) => s.replace(/[은는] .*/, "")), p.r[0]]; });
  // 맞는 경로
  guard("H1 유턴에 맞으면 상대가 교체된 뒤에도 실패", ["focusLost", 20], () => play([[FP, "유턴"]], { bMoves: ["유턴"] }).r);
  guard("H2 고정 피해도 실패", ["focusLost", 20], () => play([[FP, "지구던지기"]], { bMoves: ["지구던지기"] }).r);
  guard("H3 연속기가 대타를 깨고 본체에 닿으면 실패", ["focusLost", 20], () => play([[FP, "트리플악셀"]], { bMoves: ["트리플악셀"], sub: 5 }).r);
  guard("H4 소리 기술은 대타를 통과해 실패", ["focusLost", 20], () => play([[FP, "하이퍼보이스"]], { bMoves: ["하이퍼보이스"], sub: 60 }).r);
  guard("H5 상대가 반동으로 쓰러져도 '집중' 실패", ["focusLost", 20], () => play([[FP, "이판사판태클"]], { bMoves: ["이판사판태클"], set: (s) => { s.b.currentHp = 1; } }).r);
  guard("N1 축전으로 흡수하면 유지", [null, 19], () => play([[FP, "볼부비부비"]], { sp: "빠르모트", ab: "축전", bMoves: ["볼부비부비"] }).r);
  guard("N2 실패한 죽기살기면 유지", [null, 19], () => play([[FP, "죽기살기"]], { bMoves: ["죽기살기"], set: (s) => { s.a.currentHp = 60; } }).r);
  // 풀죽음을 거는 나머지 두 경로
  guard("F1 왕의징표석: 풀죽음 없이 집중 실패", ["focusLost", 0], () => { const p = play([[FP, "지구던지기"]], { bMoves: ["지구던지기"], bItem: "왕의징표석", low: 1 }); return [p.r[0], p.a.stages.spe]; });
  guard("F2 내던지기(왕의징표석): 풀죽음 없이 집중 실패", ["focusLost", 0], () => { const p = play([[FP, "내던지기"]], { bMoves: ["내던지기"], bItem: "왕의징표석" }); return [p.r[0], p.a.stages.spe]; });
  guard("F3 (대조) 다른 기술을 골랐으면 속이기에 풀죽고 불굴의마음 +1", ["flinch", 1], () => { const p = play([["칼춤", "속이기"]], { bMoves: ["속이기"] }); return [p.r[0], p.a.stages.spe]; });
  // 순서와 기록
  guard("O1 마비로 못 움직인 턴은 마비가 먼저", ["status", 20], () => play([[FP, "지구던지기"]], { bMoves: ["지구던지기"], low: 1, set: (s) => { s.a.status = { condition: "paralysis", turnsElapsed: 0, isRestSleep: false }; } }).r);
  guard("M1 실패하면 구애스카프에 잠기지 않음", undefined, () => play([[FP, "누르기"]], { bMoves: ["누르기"], item: "구애스카프" }).a.choiceLockedMoveId);
  guard("M2 실패한 힘껏펀치는 쓴 것으로 치지 않음(비장의무기)", "usageCondition", () => play([[FP, "누르기"], ["비장의무기", "칼춤"]], { aMoves: [FP, "비장의무기"], bMoves: ["누르기"] }).act.blockedReason);
  guard("M3 실패한 다음 턴은 다시 나감", [null, 19], () => play([[FP, "누르기"], [FP, "칼춤"]], { bMoves: ["누르기"] }).r);
  }
}
