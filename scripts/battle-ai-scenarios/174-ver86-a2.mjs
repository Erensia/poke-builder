// 8.6 A2 메트로놈: 직전 행동이 성공이 아니면 연속 횟수를 끊는다(Showdown moveLastTurnResult), 2턴 기술은 이어진다.
// 설계 `8.6-A2-메트로놈연속횟수설계.md` §4. 횟수 = 기술이 맞은 턴의 lastMoveStreak(1 = 1.0배).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const N = "누르기";
  // 턴: a·b 기술, r 난수, st a 상태이상, conf 혼란, bf b 선공, sub b 대타 HP, sun 쾌청
  const T = (a, o = {}) => ({ a, b: "칼춤", r: 0.5, ...o });
  const run = (turns, { a = ["한카리아스", "두꺼운지방"], b = ["잠만보", "두꺼운지방"], bench = false } = {}) => {
    const side = (sp, ab, keys, item) => [sp, keys, ab, item];
    const ac = [...new Set(turns.map((t) => t.a))], bc = [...new Set(turns.map((t) => t.b))];
    const extra = bench ? [mon("타부자고", ["칼춤"], "황금몸", null, P0)] : [];
    let st = battle(
      [mon(...side(a[0], a[1], ac, "메트로놈"), P0), ...extra],
      [mon(...side(b[0], b[1], bc, null), P0), ...extra],
    );
    const pp = [{ ...st.a.remainingPp }, { ...st.b.remainingPp }];
    return turns.map((t) => {
      [st.a, st.b].forEach((p, i) => {
        p.currentHp = p.maxHp; p.status = { condition: null, turnsElapsed: 0 }; p.remainingPp = { ...pp[i] };
        for (const k in p.stages) p.stages[k] = 0;
      });
      st.b.stages.spe = t.bf ? 6 : -6; st.b.stages.def = st.b.stages.spd = 6;
      const v = { ...st.a.volatile.active }; delete v.confusion;
      if (t.conf) v.confusion = { turnsRemaining: 4, turnsElapsed: 0 };
      st.a.volatile = { active: v };
      st.b.substituteHp = t.sub;
      if (t.st) st.a.status = { condition: t.st, turnsElapsed: 0 };
      st.weather = t.sun ? "쾌청" : undefined; st.weatherTurnsRemaining = t.sun ? 5 : undefined;
      const out = rt.runTurn(st, { kind: "move", move: M(t.a) }, { kind: "move", move: M(t.b) }, () => t.r);
      st = out.nextState ?? out.partialResult;
      const hit = out.result.actions.find((x) => x.actor === "a" && !x.blockedReason && (x.damage > 0 || x.hitSubstitute || x.disguiseBroke));
      return { n: hit ? st.a.lastMoveStreak : 0, dmg: hit?.damage ?? 0 };
    });
  };
  const counts = (turns, opts) => run(turns, opts).map((x) => x.n);
  const guard = (name, want, fn) => {
    try { const got = fn(); check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(name, false, `예외: ${e.message}`); }
  };
  // 성공 → 끊기는 턴 → 성공 → 성공: 3턴째 데미지 = 1턴째(1.0배), 4턴째는 1.2배(8)
  const broken = (name, o, mv = N, opts) => guard(name, [true, true, 1, 2], () => {
    const r = run([T(mv), T(mv, o), T(mv), T(mv)], opts);
    return [r[2].dmg === r[0].dmg, r[3].dmg > r[2].dmg, r[2].n, r[3].n];
  });

  guard("8.6 A2 1: 누르기 3턴 1·2·3", [1, 2, 3], () => counts([T(N), T(N), T(N)]));
  broken("8.6 A2 2: 2턴째 마비", { st: "paralysis", r: 0 });
  broken("8.6 A2 2: 2턴째 풀죽음", { b: "아이언헤드", bf: true, r: 0 });
  broken("8.6 A2 2: 2턴째 혼란 자해", { conf: true, r: 0 });
  broken("8.6 A2 3: 2턴째 상대 방어", { b: "방어", bf: true });
  guard("8.6 A2 3b: 상대 버티기는 성공", [1, 2, 3], () => counts([T(N), T(N, { b: "버티기", bf: true }), T(N)]));
  guard("8.6 A2 3c: 보이지않는주먹은 방어를 뚫으면 성공", [1, 2, 3], () =>
    counts([T(N), T(N, { b: "방어", bf: true }), T(N)], { a: ["한카리아스", "보이지않는주먹"] }));
  broken("8.6 A2 4: 2턴째 빗나감", { r: 0.95 }, "스톤에지");
  guard("8.6 A2 4: 타입 무효가 이어지면 계속 1.0배", 1, () => {
    const [t] = [run([T(N), T(N), T(N)], { b: ["팬텀", "저주받은바디"] })];
    return t.every((x) => x.n === 0) ? 1 : 0;
  });
  guard("8.6 A2 5: 파괴광선·반동·파괴광선", [1, 0, 1], () => counts([T("파괴광선"), T("파괴광선"), T("파괴광선")]));
  guard("8.6 A2 6: 공중날기 2회 — 공격 턴 2·3", [0, 2, 0, 3], () => counts(Array(4).fill(T("공중날기"))));
  guard("8.6 A2 6b: 쾌청 솔라빔 3회", [1, 2, 3], () => counts(Array(3).fill(T("솔라빔", { sun: true }))));
  guard("8.6 A2 6c: 공중날기 뒤 누르기 2회", [0, 2, 1, 2], () => counts([T("공중날기"), T("공중날기"), T(N), T(N)]));
  guard("8.6 A2 7: 공중날기 빗나감 뒤 다시", [0, 0, 0, 3], () =>
    counts([T("공중날기"), T("공중날기", { r: 0.96 }), T("공중날기"), T("공중날기")]));
  guard("8.6 A2 7b: 공중날기 공격 턴 마비 → 공중날기", [0, 0, 0, 2], () =>
    counts([T("공중날기"), T("공중날기", { st: "paralysis", r: 0 }), T("공중날기"), T("공중날기")]));
  guard("8.6 A2 9: 대타를 때리면 이어짐", [1, 2, 3, 4], () => counts([T(N), T(N, { sub: 200 }), T(N, { sub: 1 }), T(N)]));
  const zoroark = { a: ["조로아크", "일루전"], bench: true };
  guard("8.6 A2 10: 위장 조로아크 + 2턴째 방어", [1, 0, 1, 2], () => counts([T(N), T(N, { b: "방어", bf: true }), T(N), T(N)], zoroark));
  guard("8.6 A2 10: 위장 조로아크 + 2턴째 마비", [1, 0, 1, 2], () => counts([T(N), T(N, { st: "paralysis", r: 0 }), T(N), T(N)], zoroark));
  guard("8.6 A2 11: 누르기 → 미래예지 → 누르기", [1, 0, 1], () => counts([T(N), T("미래예지"), T(N)]));
  guard("8.6 A2 12: 탈에 막힌 다음 턴도 이어짐", [1, 2, 3], () => counts(Array(3).fill(T("깨물어부수기")), { b: ["따라큐", "탈"] }));
}
