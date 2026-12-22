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
}
