// 8.5 B9 죽기살기를 보통 피해 기술처럼 처리. 기대값은 Showdown bbd68c4f 실행 결과(8.5 자료/b9-design-scenes.mjs·b9-review-scenes.mjs).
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
  // 설계서 §6 시험 1~12
  const body = (r) => [r.b.currentHp, r.b.substituteHp ?? null];
  guard("1 대타 40·사용자 100·본체 120 → 대타 20, 본체 120", [120, 20], () => body(play(U(), L(), { a: 100, d: 120, s: 40 })));
  guard("1b 대타가 맞은 줄이 나온다", true, () => play(U(), L(), { a: 100, d: 120, s: 40 }).text.includes("대타"));
  guard("2 대타 40·사용자 30·본체 150 → 대타 파괴, 본체 150", [150, true], () => { const r = play(U(), L(), { a: 30, d: 150, s: 40 }); return [r.b.currentHp, !r.b.substituteHp]; });
  guard("3 대타 40·사용자 100·본체 90 → 실패, 대타 40", [true, 90, 40, true], () => { const r = play(U(), L(), { a: 100, d: 90, s: 40 }); return [r.fail, r.b.currentHp, r.b.substituteHp, r.text.includes("실패했다")]; });
  guard("4 틈새포착 → 본체 30, 대타 40 그대로", [30, 40], () => body(play(["엘풍", "틈새포착"], L(), { a: 30, d: 150, s: 40 })));
  guard("5 대타 없음 → 본체가 사용자 HP와 같아진다", [30, false], () => { const r = play(U(), L(), { a: 30, d: 150 }); return [r.b.currentHp, r.fail]; });
  guard("5b 사용자 HP ≥ 본체 → 실패 표시", [90, true], () => { const r = play(U(), L(), { a: 100, d: 90 }); return [r.b.currentHp, r.fail]; });
  guard("6 고스트 무효 / 배짱은 통함 / 방어는 실패로 안 침", [150, true, 30, 150, false], () => {
    const g = play(U(), GAR, { a: 30 }), s = play(["캥카", "배짱"], GAR, { a: 30 }), p = play(U(), L(null, "방어"), { a: 30, d: 150 });
    return [g.b.currentHp === g.b.realStats.hp ? 150 : g.b.currentHp, g.fail, s.b.currentHp, p.b.currentHp, p.fail];
  });
  guard("7 탈: 배짱 사용자도 탈이 막고 본체 114", 114, () => play(["캥카", "배짱"], ["따라큐", "탈"], { a: 20 }).b.currentHp);
  guard("8 까칠한피부 24 / 울퉁불퉁멧 18 / 대타면 반동 없음", [24, 18, 40], () => [play(U(), ["한카리아스", "까칠한피부"], { a: 40 }).a.currentHp, play(U(), L("울퉁불퉁멧"), { a: 40 }).a.currentHp, play(U(), L("울퉁불퉁멧"), { a: 40, s: 40 }).a.currentHp]);
  guard("9 지구력 방어+1 / 깨어진갑옷 방어-1·스피드+2 / 발끈 특공+1", [1, -1, 2, 1], () => [play(U(), ["브리두라스", "지구력"], { a: 30 }).b.stages.def, play(U(), ["무장조", "깨어진갑옷"], { a: 30 }).b.stages.def, play(U(), ["무장조", "깨어진갑옷"], { a: 30 }).b.stages.spe, play(U(), ["할비롱", "발끈"], { a: 30 }).b.stages.spa]);
  guard("10 생명의구슬 27 / 조개껍질방울 64", [27, 64], () => [play(["엘풍", "짓궂은마음", "생명의구슬"], L(), { a: 40 }).a.currentHp, play(["엘풍", "짓궂은마음", "조개껍질방울"], L(), { a: 40 }).a.currentHp]);
  guard("11 부자유친은 한 번만", 30, () => play(["캥카", "부자유친"], L(), { a: 30, d: 150 }).b.currentHp);
  guard("11b 위기회피·레드카드·탈출버튼·자뭉열매: 맞고 예외 없음", [true, true, true, true], () => [["갑주무사", "위기회피"], L("레드카드"), L("탈출버튼"), L("자뭉열매")].map((d) => play(U(), d, { a: 30 }).b.currentHp !== play(U(), d, { a: 30 }).b.realStats.hp));
  guard("12 되받기: 사용자 기절", 0, () => play(U(), L(null, "카운터"), { a: 90 }).a.currentHp);
  // 검수 추가(R3)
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
