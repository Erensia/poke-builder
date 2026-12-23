// 8.6 A1 발버둥: 반동은 최대 HP 1/4 반올림, 방어류에 막히면 없음, 접촉 기술. 설계 `8.6-A1-발버둥반동설계.md` §4.
// Showdown struggleRecoil(Math.round) · flags.contact. 기대값은 검수의 Showdown 실행값(포인트 0).
export default async function ({ server, data, state, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (sp, moves = ["잠꼬대"], ab = "먹보", item = null) => mon(sp, moves, ab, item, P0);
  const A = (ab = "까칠한피부", item = null) => M("한카리아스", ["칼춤"], ab, item);
  const T = (mv = "잠꼬대", sp = "잠만보", ab = "먹보", item = null) => M(sp, [mv], ab, item);
  const guard = (name, want, fn) => {
    try { const got = fn(); check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(name, false, `예외: ${e.message}`); }
  };
  // 한 턴: a가 발버둥, b는 bm
  const run = (a, b, bm = "잠꼬대", tweak) => {
    const st = battle([a], [b]); tweak?.(st);
    const o = rt.runTurn(st, { kind: "move", move: state.STRUGGLE_MOVE }, { kind: "move", move: data.getMove(bm) }, () => 0.999);
    const s = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "a");
    return { a: s.a, b: s.b, lost: st.a.currentHp - s.a.currentHp, self: act?.selfDamage ?? 0, dealt: st.b.currentHp - s.b.currentHp };
  };
  const hp = (v) => (st) => { st.a.currentHp = v; };

  guard("8.6 A1 1: 반올림 — 183·155·175·162·235", [46, 39, 44, 41, 59], () =>
    ["한카리아스", "메타그로스", "대도각참", "타부자고", "잠만보"].map((sp) => run(M(sp, ["칼춤"], "까칠한피부"), T()).self));
  guard("8.6 A1 2: 125·160은 그대로", [31, 40], () => ["입치트", "두드리짱"].map((sp) => run(M(sp, ["칼춤"], "까칠한피부"), T()).self));
  guard("8.6 A1 3: 방어·킹실드·판별에 막히면 반동 0", [[0, 0], [0, 0], [0, 0]], () =>
    ["방어", "킹실드", "판별"].map((m) => { const r = run(A(), T(m), m); return [r.self, r.lost]; }));
  guard("8.6 A1 3b: 버티기·패스트가드 상대는 반동 46", [46, 46], () => ["버티기", "패스트가드"].map((m) => run(A(), T(m), m).self));
  guard("8.6 A1 3c: 방어에 막힘 + 자뭉열매 HP 137 — 그대로", [137, true], () => {
    const r = run(A("까칠한피부", "자뭉열매"), T("방어"), "방어", hp(137)); return [r.a.currentHp, r.a.currentItemId != null];
  });
  guard("8.6 A1 3d: 마지막 포켓몬 HP 30, 상대 방어 — 생존", 30, () => run(A(), T("방어"), "방어", hp(30)).a.currentHp);
  guard("8.6 A1 4: 상대 구멍파기(선공) — 반동 0", 0, () => run(M("잠만보", ["칼춤"]), T("구멍파기", "한카리아스", "까칠한피부"), "구멍파기").lost);
  guard("8.6 A1 5: 탈·매직가드·돌머리도 46", [46, 46, 46], () =>
    [run(A(), T("잠꼬대", "따라큐", "탈")), run(A("매직가드"), T()), run(A("돌머리"), T())].map((r) => r.self));
  guard("8.6 A1 6: HP 137 + 자뭉열매 — 91에서 발동해 136", 136, () => run(A("까칠한피부", "자뭉열매"), T(), "잠꼬대", hp(137)).a.currentHp);
  guard("8.6 A1 7: 보이지않는주먹·관통드릴은 방어를 뚫고 반동 46", [[46, true], [46, true]], () =>
    ["보이지않는주먹", "관통드릴"].map((ab) => { const r = run(A(ab), T("방어"), "방어"); return [r.self, r.dealt > 0]; }));
  guard("8.6 A1 8: 킹실드 공격 -1 / 니들가드 22 / 토치카 독", [[-1, 0], [22, 0], ["poison", 0]], () => {
    const k = run(A(), T("킹실드"), "킹실드"), n = run(A(), T("니들가드"), "니들가드"), t = run(A(), T("토치카"), "토치카");
    return [[k.a.stages.atk, k.self], [n.lost, n.self], [t.a.status.condition, t.self]];
  });
  guard("8.6 A1 9: 상대 까칠한피부 — 183 → 115", 115, () => run(A(), T("잠꼬대", "잠만보", "까칠한피부")).a.currentHp);
  guard("8.6 A1 10: HP 10 + 까칠한피부 — 먼저 쓰러져 반동 없음", [0, 0], () => {
    const r = run(A(), T("잠꼬대", "잠만보", "까칠한피부"), "잠꼬대", hp(10)); return [r.a.currentHp, r.self];
  });
  guard("8.6 A1 11: 상대 대타 — 반동 46", 46, () => run(A(), T(), "잠꼬대", (st) => { st.b.substituteHp = 50; }).self);
}
