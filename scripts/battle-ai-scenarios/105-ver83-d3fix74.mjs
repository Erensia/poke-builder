// 8.3 D3-fix-74 (E8-73 + 검수 R1·R2) 단순 — 능력치 랭크 변화량 ×2. 심술꾸러기와 같은 두 함수(contraryDelta·contraryMoveFor)에 계수 하나로 얹고,
// 두 함수를 거치지 않던 경로 4종(차지 1턴째·비축 해제·경혈찌르기·미러아머 반사)과 틀깨기 무시를 함께 고친다(Showdown abilities.ts simple/contrary onChangeBoost).
// 설계 `8.3-D3-fix74-단순설계.md` §4(시험 ①~⑯). 기대값은 Showdown 실측.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const M = (sp, moves, ab, item = null) => mon(sp, moves, ab, item, P0);
  const FILL = (ab = "먹보") => M("잠만보", ["잠꼬대"], ab);
  // a가 n턴 같은 기술을 쓰고 b는 잠꼬대 — 턴마다 a의 랭크 스냅샷
  const solo = (a, move, n = 1, b = FILL()) => {
    let st = battle([a], [b]); const snaps = [];
    for (let i = 0; i < n; i++) { st = next(rt.runTurn(st, mv(move), IDLE, R(0.5))); snaps.push({ ...st.a.stages }); }
    return { st, snaps };
  };
  // b가 a에게 기술을 건다
  const hitBy = (a, bMon, move, n = 1) => { let st = battle([a], [bMon]); for (let i = 0; i < n; i++) st = next(rt.runTurn(st, IDLE, mv(move), R(0.5))); return st; };
  const ABS = ["단순", "심술꾸러기", "먹보"];
  const mk = (sp, moves, ab) => M(sp, moves, ab);

  guard("D3-fix74 1: 단순 잠만보 칼춤 — 공격 +4 (심술꾸러기 −2, 먹보 +2)", () => eq(ABS.map((ab) => solo(mk("잠만보", ["칼춤"], ab), "칼춤").snaps[0].atk), [4, -2, 2]));
  guard("D3-fix74 2: 칼춤 3번 — +4 → +6 → +6(상한)", () => eq(solo(mk("잠만보", ["칼춤"], "단순"), "칼춤", 3).snaps.map((s) => s.atk), [4, 6, 6]));
  guard("D3-fix74 3: 단순 한카리아스 오버히트 — 특공 −4 (먹보 −2)", () => eq(["단순", "먹보"].map((ab) => solo(mk("한카리아스", ["오버히트"], ab), "오버히트").snaps[0].spa), [-4, -2]));
  guard("D3-fix74 4: 상대 땅고르기 → 단순 잠만보 스피드 −2 (먹보 −1, 심술꾸러기 +1)", () => eq(ABS.map((ab) => hitBy(mk("잠만보", ["잠꼬대"], ab), M("잠만보", ["땅고르기"], "먹보"), "땅고르기").a.stages.spe), [-2, 1, -1]));
  guard("D3-fix74 5: 고속이동 스피드 +4 · 용의춤 공격·스피드 +2씩", () => {
    const f = solo(mk("잠만보", ["고속이동"], "단순"), "고속이동").snaps[0].spe, d = solo(mk("잠만보", ["용의춤"], "단순"), "용의춤").snaps[0];
    return eq([f, d.atk, d.spe], [4, 2, 2]);
  });
  guard("D3-fix74 7: 단순 배북 — 공격 +6(setTo는 그대로, 먹보와 같다)", () => eq(["단순", "먹보"].map((ab) => solo(mk("잠만보", ["배북"], ab), "배북").snaps[0].atk), [6, 6]));
  guard("D3-fix74 9: 틀깨기 몰드류의 땅고르기 — 단순·심술꾸러기 모두 스피드 −1(틀깨기가 무시)", () => {
    const f = (ab) => hitBy(mk("잠만보", ["잠꼬대"], ab), M("몰드류", ["땅고르기"], "틀깨기"), "땅고르기").a.stages.spe;
    return eq([f("단순"), f("심술꾸러기")], [-1, -1]);
  });
  guard("D3-fix74 10: 메테오빔 차지 1턴째 — 특공 단순 +2 / 심술꾸러기 −1 / 먹보 +1", () => eq(ABS.map((ab) => solo(mk("한카리아스", ["메테오빔"], ab), "메테오빔").snaps[0].spa), [2, -1, 1]));
  guard("D3-fix74 11: 비축하기 3번 → 토해내기 — 단순 방어 +6 → 0 / 심술꾸러기 −3 → 0", () => {
    const f = (ab) => {
      let st = battle([mk("잠만보", ["비축하기", "토해내기"], ab)], [FILL()]); const v = [];
      for (let i = 0; i < 3; i++) st = next(rt.runTurn(st, mv("비축하기"), IDLE, R(0.5)));
      v.push(st.a.stages.def);
      st = next(rt.runTurn(st, mv("토해내기"), IDLE, R(0.5))); v.push(st.a.stages.def);
      return v;
    };
    return eq([f("단순"), f("심술꾸러기")], [[6, 0], [-3, 0]]);
  });
  guard("D3-fix74 12: 경혈찌르기 — 오른 양이 단순 +4 / 심술꾸러기 −2 / 먹보 +2", () => {
    const sum = (ab) => { const s = solo(mk("잠만보", ["경혈찌르기"], ab), "경혈찌르기").st; const t = s.a.stages, e = s.a.accuracyStages; return t.atk + t.def + t.spa + t.spd + t.spe + e.accuracy + e.evasion; };
    return eq(ABS.map(sum), [4, -2, 2]);
  });
  guard("D3-fix74 13: 바크아웃 → 미러아머(아머까오) 반사 — 시전자 특공 단순 −2 / 심술꾸러기 +1 / 먹보 −1", () => {
    const f = (ab) => next(rt.runTurn(battle([mk("잠만보", ["바크아웃"], ab)], [M("아머까오", ["잠꼬대"], "미러아머")]), mv("바크아웃"), IDLE, R(0.5))).a.stages.spa;
    return eq(ABS.map(f), [-2, 1, -1]);
  });
  guard("D3-fix74 14: 명중·회피 — 진흙뿌리기를 맞은 단순 명중 −2 / 작아지기 회피 +4", () => {
    const acc = hitBy(mk("잠만보", ["잠꼬대"], "단순"), M("잠만보", ["진흙뿌리기"], "먹보"), "진흙뿌리기").a.accuracyStages.accuracy;
    const eva = solo(mk("잠만보", ["작아지기"], "단순"), "작아지기").st.a.accuracyStages.evasion;
    return eq([acc, eva], [-2, 4]);
  });
}
