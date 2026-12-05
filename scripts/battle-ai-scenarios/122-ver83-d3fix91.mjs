// 8.3 D3-fix-91 (E10-12 + 검수 R1~R12, D1=B) 특성을 새로 얻으면(스킬스왑·역할·동료만들기·떠도는영혼·변신) 그 특성의 시작 효과가 발동한다.
// 설계 `8.3-D3-fix91-특성획득시작효과설계.md` §4. 기대값은 Showdown 실측. 날씨·필드는 덮은 뒤 특성을 바꾼다(시작 때 깔린 효과와 구분).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const Z = "잠꼬대";
  const M = (sp, ab, moves, item = null) => mon(sp, [...new Set([...moves, Z])], ab, item, P0);
  const GAR = (ab, moves, item) => M("한카리아스", ab, moves, item);
  const SNOR = (ab, moves = [], item) => M("잠만보", ab, moves, item);
  // plan: [[a 기술, b 기술?], ...] → 마지막 상태·턴별 a 행동 로그
  const play = (A, B, plan, prep) => {
    let st = battle([A, SNOR("먹보")], [B, SNOR("먹보")]);
    prep?.(st);
    const acts = [];
    for (const [a, b = Z] of plan) {
      const o = rt.runTurn(st, mv(a), mv(b), () => 0.5);
      st = o.nextState;
      acts.push(o.result.actions.find((x) => x.actor === "a"));
    }
    return { st, acts, act: acts.at(-1) };
  };
  const swap = (ab, setup = Z, move = "스킬스왑") => play(GAR("먹보", [setup, move]), SNOR(ab), [[setup], [move]]);
  const give = (ab, setup = Z) => play(GAR(ab, [setup, "동료만들기"]), SNOR("먹보"), [[setup], ["동료만들기"]]);

  guard("D3-fix91 1: 스킬스왑으로 위협 — 상대 공격 −1", () => eq(swap("위협").st.b.stages.atk, -1));
  guard("D3-fix91 2: 역할로 위협 → 상대 −1 / 동료만들기로 상대가 위협 → 내 −1", () =>
    eq([swap("위협", Z, "역할").st.b.stages.atk, give("위협").st.a.stages.atk], [-1, -1]));
  guard("D3-fix91 3: 비 위에서 가뭄을 얻으면 쾌청(스킬스왑·역할·동료만들기)", () =>
    eq([swap("가뭄", "비바라기").st.weather, swap("가뭄", "비바라기", "역할").st.weather, give("가뭄", "비바라기").st.weather], ["쾌청", "쾌청", "쾌청"]));
  guard("D3-fix91 4a: 잔비·모래날림·눈퍼뜨리기", () =>
    eq([swap("잔비", "쾌청").st.weather, swap("모래날림", "비바라기").st.weather, swap("눈퍼뜨리기", "쾌청").st.weather], ["비", "모래바람", "눈"]));
  guard("D3-fix91 4b: 일렉트릭·그래스·사이코메이커", () =>
    eq([swap("일렉트릭메이커", "그래스필드").st.field, swap("그래스메이커", "일렉트릭필드").st.field, swap("사이코메이커", "일렉트릭필드").st.field], ["일렉트릭필드", "그래스필드", "사이코필드"]));
  guard("D3-fix91 4c: 감미로운꿀 — 상대 회피 −1", () => eq(swap("감미로운꿀").st.b.accuracyStages.evasion, -1));
  guard("D3-fix91 4d: 배리어프리 — 상대 리플렉터 제거", () => {
    const r = play(GAR("먹보", ["스킬스왑"]), SNOR("배리어프리", ["리플렉터"]), [[Z, "리플렉터"], ["스킬스왑"]]);
    return eq(r.st.sideB.screens.reflect ?? null, null);
  });
  guard("D3-fix91 4e: 총대장 — 쓰러진 편 1마리면 지진이 더 세진다", () => {
    const dmg = (ab) => {
      const r = play(GAR("먹보", ["스킬스왑", "지진"]), SNOR(ab), [["스킬스왑"], ["지진"]], (s) => { s.sideA.party[1].currentHp = 0; });
      return r.act.damage;
    };
    const base = dmg("먹보"), boosted = dmg("총대장");
    return boosted > base ? true : `base ${base} 총대장 ${boosted}`;
  });
  guard("D3-fix91 5: 이미 같은 날씨/필드 — 남은 턴 그대로", () => {
    const w = swap("가뭄", "쾌청"), f = swap("일렉트릭메이커", "일렉트릭필드");
    return eq([w.st.weather, w.st.weatherTurnsRemaining, f.st.field, f.st.fieldTurnsRemaining], ["쾌청", 3, "일렉트릭필드", 3]);
  });
  const both = (a, b, setup) => play(GAR(a, [setup, "스킬스왑"]), SNOR(b), [[setup], ["스킬스왑"]]);
  guard("D3-fix91 6: 양쪽이 시작 특성 — 상대 → 사용자 순(나중에 얻은 사용자 것이 남는다)", () => {
    const r = both("위협", "가뭄", "비바라기");
    const lines = r.act.terrainSeedMessages ?? [];
    return eq(
      [both("가뭄", "잔비", "설경").st.weather, both("잔비", "가뭄", "설경").st.weather, both("일렉트릭메이커", "그래스메이커", "사이코필드").st.field,
        r.st.weather, lines.findIndex((l) => l.includes("위협")) < lines.findIndex((l) => l.includes("가뭄"))],
      ["비", "쾌청", "그래스필드", "쾌청", true],
    );
  });
  // 스왑 뒤 a(위협 획득)가 x를 얻은 b에게 건다. 시작 때의 위협분을 빼고 [사용자 공격, 상대 공격, 상대 특공, 상대 스피드] 변화량
  const react = (x) => {
    const start = battle([GAR(x, ["스킬스왑"]), SNOR("먹보")], [SNOR("위협"), SNOR("먹보")]);
    const s = rt.runTurn(start, mv("스킬스왑"), mv(Z), () => 0.5).nextState;
    return [s.a.stages.atk - start.a.stages.atk, s.b.stages.atk - start.b.stages.atk, s.b.stages.spa - start.b.stages.spa, s.b.stages.spe - start.b.stages.spe];
  };
  guard("D3-fix91 7: 위협 반응 — 파수견·주눅·오기·승기·미러아머·정신력·클리어바디", () =>
    eq(["파수견", "주눅", "오기", "승기", "미러아머", "정신력", "클리어바디"].map(react),
      [[0, 1, 0, 0], [0, -1, 0, 1], [0, 1, 0, 0], [0, -1, 2, 0], [-1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]));
  guard("D3-fix91 7b: 하양허브 복구(소모) / 대타 무효", () => {
    const h = play(GAR("먹보", ["스킬스왑"]), SNOR("위협", [], "하양허브"), [["스킬스왑"]]).st;
    const s = play(GAR("먹보", ["스킬스왑"]), SNOR("위협", ["대타출동"]), [[Z, "대타출동"], ["스킬스왑"]]).st;
    return eq([h.b.stages.atk, h.b.itemConsumed === true, s.b.stages.atk], [0, true, 0]);
  });
  guard("D3-fix91 8: 실패·무효화 경로는 시작 효과 없음(대조)", () => {
    const same = play(GAR("위협", ["역할"]), SNOR("위협"), [["역할"]]).st;
    const gastro = swap("가뭄", "비바라기", "위액").st;
    const beam = swap("위협", Z, "심플빔").st;
    return eq([same.b.stages.atk - same.a.stages.atk, gastro.weather, beam.b.stages.atk], [0, "비", 0]);
  });
  guard("D3-fix91 9: 문구는 행동 로그의 terrainSeedMessages", () => eq((swap("위협").act.terrainSeedMessages ?? []).some((l) => l.includes("위협")), true));
  const forced = (aAb, bAb) => play(GAR("먹보", ["스킬스왑"]), SNOR(bAb), [["스킬스왑"]], (s) => { s.a.effectiveAbilityId = aAb; });
  guard("D3-fix91 10: 사용자 트레이스 ↔ 상대 위협 — 위협이 세 번 걸리지 않는다", () => {
    // 시작 뒤 특성을 덮어 재현(검수 aSetAb)
    const t = forced("트레이스", "위협").st;
    return eq([t.a.stages.atk, t.b.stages.atk], [-2, -1]);
  });
  guard("D3-fix91 11: 얻은 괴짜는 변신하지 않는다", () => {
    const t = forced("괴짜", "위협").st;
    return eq([t.b.transformed ?? false, t.b.stages.atk], [false, -1]);
  });
  guard("D3-fix91 12: 위협 ↔ 위협 — 양쪽 −2(시작 −1 포함)", () => {
    const s = both("위협", "위협", Z).st;
    return eq([s.a.stages.atk, s.b.stages.atk], [-2, -2]);
  });
  guard("D3-fix91 13: 떠도는영혼 — 보유자가 얻은 위협이 공격자에게", () => {
    const s = play(GAR("위협", ["누르기"]), SNOR("떠도는영혼"), [["누르기"]]).st;
    return eq(s.a.stages.atk, -1);
  });
  guard("D3-fix91 14: 변신 — 복사한 위협·가뭄의 시작 효과", () => {
    // 상대의 위협이 시작 때 이미 −1, 변신은 상대 랭크(0)를 복사한 뒤 위협을 새로 건다
    const i = play(GAR("먹보", ["변신"]), SNOR("위협"), [["변신"]]).st;
    const d = play(GAR("먹보", ["비바라기", "변신"]), SNOR("가뭄"), [["비바라기"], ["변신"]]).st;
    return eq([i.b.stages.atk, d.weather], [-1, "쾌청"]);
  });
}
