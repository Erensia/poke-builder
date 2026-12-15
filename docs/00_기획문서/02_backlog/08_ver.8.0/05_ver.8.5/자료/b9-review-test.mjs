// 8.5 B9 검수 추가 시험 — scripts/battle-ai-scenarios/161-ver85-b9.mjs 에 합친다. 기대값은 Showdown bbd68c4f 실행 결과(b9-review-scenes.mjs).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mf = await server.ssrLoadModule("/src/lib/battle/moveFailure.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B9 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const E = "죽기살기", Z = "칼춤";
  // a = [종, 특성, 도구, 기술], b = [종, 특성, 도구, 기술], p = { a, d, s } HP·대타
  const play = ([asp, aab, ait = null, am = E], [dsp, dab, dit = null, dm = Z], p, roll = 0.999) => {
    const st = battle([mon(asp, [am, Z], aab, ait, pts())], [mon(dsp, [dm, Z], dab, dit, pts())]);
    st.a.accuracyStages.accuracy = p.miss ? -6 : 6;
    if (p.a) st.a.currentHp = p.a; if (p.d) st.b.currentHp = p.d; if (p.s) st.b.substituteHp = p.s;
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(am) }, { kind: "move", move: data.getMove(dm) }, () => roll);
    const act = o.result.actions.find((x) => x.actor === "a"), a = o.nextState.sideA.party[0], b = o.nextState.sideB.party[0];
    const text = renderToStaticMarkup(React.createElement(AML.ActionLines, { action: act, actorName: asp, defenderName: dsp, headDamage: act.damage, headDamagePercent: act.damagePercent })).replace(/<[^>]+>/g, "");
    return { a, b, act, text, fail: mf.actionFailed(act), gem: !!a.currentItemId && !a.itemConsumed };
  };
  const U = (item) => ["엘풍", "짓궂은마음", item], L = (item, m) => ["잠만보", "먹보", item, m], G = "노말주얼", GAR = ["팬텀", "저주받은바디"];
  // R1 노말주얼: [주얼 남음, 실패]
  const gem = (r) => [r.gem, r.fail];
  guard("G1 주얼: 맞으면 쓴다", [false, false], () => gem(play(U(G), L(), { a: 30 })));
  guard("G2 주얼: HP 조건 실패면 남는다", [true, true], () => gem(play(U(G), L(), { a: 100, d: 90 })));
  guard("G3 주얼: 고스트 무효면 남는다", [true, true], () => gem(play(U(G), GAR, { a: 30 })));
  guard("G4 주얼: 방어면 남는다", [true, false], () => gem(play(U(G), L(null, "방어"), { a: 30 })));
  guard("G5 주얼: 대타가 맞아도 쓴다", [false, false], () => gem(play(U(G), L(), { a: 30, s: 40 })));
  guard("G6 주얼 + 곡예", [false, true], () => { const r = play(["루차불", "곡예", G], L(), { a: 30 }); return [r.gem, !!r.a.unburdenActive]; });
  guard("G7 페어리스킨이면 주얼이 남는다", true, () => play(["엘풍", "페어리스킨", G], L(), { a: 30 }).gem);
  guard("G8 나쁜손버릇은 이미 쓴 주얼을 못 훔친다", [false, null], () => { const r = play(U(G), ["두드리짱", "나쁜손버릇"], { a: 30 }); return [r.gem, r.b.currentItemId ?? null]; });
  guard("G9 빗나가면 주얼이 남는다", [true, true], () => gem(play(U(G), L(), { a: 30, miss: 1 })));
  // R2 화면
  guard("U1 고스트 무효 문구", [true, false], () => { const r = play(U(), GAR, { a: 30 }); return [r.text.includes("효과가 없는 듯하다"), r.text.includes("실패했다")]; });
  guard("U2 강철 상대에게 '효과가 별로' 문구는 없다", false, () => play(U(), ["메타그로스", "클리어바디"], { a: 30 }).text.includes("효과가 별로"));
  // R3 새로 생기는 반응
  guard("K1 왕의징표석 풀죽음(늦게 움직이는 상대가 칼춤을 못 쓴다)", 0, () => play(U("왕의징표석"), L(), { a: 30 }, 0).b.stages.atk);
  guard("K2 왕의징표석 + 대타: 풀죽음 없음", 2, () => play(U("왕의징표석"), L(), { a: 30, s: 40 }, 0).b.stages.atk);
  guard("B2 풍선은 대타가 맞아도 터진다", true, () => !!play(U(), L("풍선"), { a: 30, s: 40 }).b.itemConsumed);
  guard("B3 실패면 풍선이 남는다", false, () => !!play(U(), L("풍선"), { a: 100, d: 90 }).b.itemConsumed);
  guard("R3 눈사태 2배: 사용자 기절 / 대타가 맞았으면 62", [0, 62], () => [play(U(), L(null, "눈사태"), { a: 130 }).a.currentHp, play(U(), L(null, "눈사태"), { a: 130, s: 40 }).a.currentHp]);
  guard("R1 분노의주먹 누적: 본체 48 / 대타 90", [48, 90], () => [play(["엘풍", "배짱"], ["저승갓숭", "의기양양", null, "분노의주먹"], {}).a.currentHp, play(["엘풍", "배짱"], ["저승갓숭", "의기양양", null, "분노의주먹"], { s: 40 }).a.currentHp]);
  guard("A7 우격다짐이어도 생명의구슬 반동", 15, () => play(["켄타로스", "우격다짐", "생명의구슬"], L(), { a: 30 }).a.currentHp);
  guard("I1 카리열매는 줄이지도 먹지도 않는다", [30, false], () => { const r = play(U(), L("카리열매"), { a: 30 }); return [r.b.currentHp, !!r.b.itemConsumed]; });
  guard("E1 HP가 같으면 실패 / 1 차이면 성공", [true, false], () => [play(U(), L(), { a: 90, d: 90 }).fail, play(U(), L(), { a: 89, d: 90 }).fail]);
  guard("D3 방어 + 사용자 HP가 많음: 실패로 안 친다", false, () => play(U(), L(null, "방어"), { a: 100, d: 90 }).fail);
}
