// 8.6 A4 편승: 원인과 관계없이 상대의 상승을 흉내허브와 같은 시점(등장·행동 끝·턴 종료)에 따라 오른다.
// 설계 `8.6-A4-편승설계.md` §4(1~16). a 첫째 = 클레스퍼트라(편승), 행동 문자열은 기술, 숫자는 교체.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const IDLE = "광합성";
  const E = { sp: "클레스퍼트라", ab: "편승" };
  const Z = (ab = "두꺼운지방", item = null, sp = "잠만보") => ({ sp, ab, item });
  const run = (A, B, turns, { r = 0.5, setup } = {}) => {
    const side = (list, i) => {
      const bench = list.length < 2 ? [...list, Z("프레셔", null, "아머까오")] : list;
      const used = [...new Set(turns.map((t) => t[i]).filter((x) => typeof x === "string"))];
      return bench.map((s) => mon(s.sp, used.length ? used : [IDLE], s.ab, s.item ?? null, P0));
    };
    let st = battle(side(A, 0), side(B, 1));
    setup?.(st);
    let log = JSON.stringify(st.entryAnnouncements ?? []); // 선봉 등장 문구
    for (const [x, y] of turns) {
      const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: M(v) });
      let out = rt.runTurn(st, act(x), act(y), () => r);
      if ("awaitingSelfSwitch" in out) out = rt.resumeTurn(out._ctx, 1);
      st = out.nextState;
      log += JSON.stringify(out.result);
    }
    const lines = log.match(/[^"]*편승해서[^"]*/g) ?? [];
    return { st, a: st.a, b: st.b, lines };
  };
  const s = (p) => ({ ...p.stages, ...p.accuracyStages });
  const guard = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A4 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A4 ${name}`, false, `예외: ${e.message}`); }
  };
  const low = (st) => { st.b.currentHp = 1; };
  const download = Z("다운로드", null, "폴리곤Z");

  guard("1: 다운로드 선봉", 1, () => run([E], [download], [[IDLE, IDLE]]).a.stages.spa);
  guard("1b: 다운로드 중간 교체", 1, () => run([E], [Z(), download], [[IDLE, 1]]).a.stages.spa);
  guard("2: 정의의마음", 1, () => run([E], [Z("정의의마음")], [["깨물어부수기", IDLE]]).a.stages.atk);
  guard("2b: 꾸덕꾸덕굳기", 2, () => run([E], [Z("꾸덕꾸덕굳기")], [["파도타기", IDLE]]).a.stages.def);
  guard("2c: 약점보험", [2, 2], () => {
    const { a } = run([E], [Z("저주받은바디", "약점보험", "팬텀")], [["깨물어부수기", IDLE]]);
    return [a.stages.atk, a.stages.spa];
  });
  guard("3: 가속 2턴", 2, () => run([E], [Z("가속", null, "번치코")], [[IDLE, IDLE], [IDLE, IDLE]]).a.stages.spe);
  guard("4: 그림자분신 회피", 1, () => s(run([E], [Z()], [[IDLE, "그림자분신"]]).a).evasion);
  guard("5: 양쪽 편승 + 칼춤", [2, 2], () => {
    const { a, b } = run([E], [Z("편승")], [[IDLE, "칼춤"]]);
    return [b.stages.atk - 0, a.stages.atk];
  });
  guard("6: 편승+흉내허브 + 칼춤", 4, () => run([{ ...E, item: "흉내허브" }], [Z()], [[IDLE, "칼춤"]]).a.stages.atk);
  guard("7: 칼춤·오기·승기", [2, 2, 2], () => [
    run([E], [Z()], [[IDLE, "칼춤"]]).a.stages.atk,
    run([E], [Z("오기")], [["겁나는얼굴", IDLE]]).a.stages.atk,
    run([E], [Z("승기")], [["애교부리기", IDLE]]).a.stages.spa,
  ]);
  guard("8: 자기암시·배턴터치·늦은 등장은 안 오름", [2, 2, 0], () => [
    run([E], [Z()], [["칼춤", "자기암시"]]).a.stages.atk,
    run([E], [Z(), Z("황금몸", null, "타부자고")], [[IDLE, "칼춤"], [IDLE, "배턴터치"]]).a.stages.atk,
    run([Z(), E], [Z()], [[IDLE, "칼춤"], [1, IDLE]]).a.stages.atk,
  ]);
  guard("9: 문구는 등장·행동·턴 종료마다 1줄, 이름 포함", [1, 1, 2, true], () => {
    const entry = run([E], [download], [[IDLE, IDLE]]).lines;
    const action = run([E], [Z()], [[IDLE, "칼춤"]]).lines;
    const end = run([E], [Z("가속", null, "번치코")], [[IDLE, IDLE], [IDLE, IDLE]]).lines;
    return [entry.length, action.length, end.length, action[0]?.startsWith("클레스퍼트라의 편승!") ?? false];
  });
  guard("10: 쓰러진 정의의마음은 안 오름", [0, 0], () => {
    const r = run([E], [Z("정의의마음")], [["속임수", IDLE]], { setup: low });
    return [r.a.stages.atk, r.lines.length];
  });
  guard("11: 쓰러진 심술꾸러기는 안 오름", [0, 0], () => [
    s(run([E], [Z("심술꾸러기")], [["진흙뿌리기", IDLE]], { setup: low }).a).accuracy,
    run([E], [Z("심술꾸러기")], [["루미나콜리전", IDLE]], { setup: low }).a.stages.spd,
  ]);
  guard("12: 쓰러진 지구력 — 흉내허브 남음", [0, "흉내허브"], () => {
    const { st } = run([{ ...E, ab: "두꺼운지방", item: "흉내허브" }], [Z("지구력")], [["속임수", IDLE]], { setup: low });
    return [st.a.stages.def, data.getItem(st.a.currentItemId)?.name];
  });
  guard("13: 니트로차지 뒤 울퉁불퉁멧으로 쓰러져도 따라 오름", 1, () =>
    run([{ ...E, item: "울퉁불퉁멧" }], [Z()], [[IDLE, "니트로차지"]], { setup: low }).a.stages.spe);
  guard("14: 경혈찌르기 회피 — 편승·흉내허브", [2, 2], () => [
    s(run([E], [Z()], [[IDLE, "경혈찌르기"]], { r: 0.99 }).a).evasion,
    s(run([Z("두꺼운지방", "흉내허브")], [Z()], [[IDLE, "경혈찌르기"]], { r: 0.99 }).a).evasion,
  ]);
  guard("15: 약점보험 + 유턴 — 새로 나온 포켓몬은 0", [true, 0, 0], () => {
    const r = run([E, Z()], [Z("두꺼운지방", "약점보험", "야도란")], [["유턴", IDLE]]);
    return [r.a.effectiveAbilityId === "두꺼운지방", r.a.stages.atk, r.a.stages.spa];
  });
  guard("16: +6이면 줄 없음", 0, () => run([E], [Z()], [[IDLE, "칼춤"]], { setup: (st) => { st.a.stages.atk = 6; } }).lines.length);
}
