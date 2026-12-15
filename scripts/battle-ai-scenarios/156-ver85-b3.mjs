// 8.5 B3 타오르는불꽃: 발동한 강화는 특성이 바뀌거나 사라져도 남고, 교체로만 지워진다.
// 기대 피해는 Showdown bbd68c4f(gen9championsbssregmd) 실측: 능력 포인트 0, 최대 난수, 급소 없음.
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const P0 = pts({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const BENCH = ["나무킹", "먹보", ["칼춤"]];
  const SLOWBRO = ["야도란", "마이페이스", ["칼춤"]];
  const FOE = (...moves) => ["잠만보", "먹보", moves];
  const W = (...m) => ["윈디", "타오르는불꽃", ["화염방사", "칼춤", ...m]];
  // plan: [a, b] — 숫자 = 기술 번호, "s" = 교체, "m0" = 메가진화 + 기술 0. 반환 = [마지막 턴에 b가 잃은 HP, a의 특성, 불꽃 강화]
  const run = (a, b, plan, { aBench = BENCH, bBench = BENCH } = {}) => {
    const mk = ([sp, ab, moves, item]) => mon(sp, moves, ab, item ?? null, P0);
    const A = [a, aBench].map(mk), B = [b, bBench].map(mk);
    let st = battle(A, B), lost;
    for (const [ac, bc] of plan) {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const act = (c, side, list) => c === "s" ? { kind: "switch", toIndex: side.activeIndex === 0 ? 1 : 0 }
        : { kind: "move", move: list[side.activeIndex].moves[typeof c === "string" ? +c.slice(1) : c], ...(typeof c === "string" ? { mega: true } : {}) };
      const hp = st.b.currentHp, idx = st.sideB.activeIndex;
      let o = rt.runTurn(st, act(ac, st.sideA, A), act(bc, st.sideB, B), () => 0.999);
      if (o.awaitingSelfSwitch) o = rt.resumeTurn(o._ctx, 1);
      st = o.nextState;
      lost = st.sideB.activeIndex === idx ? hp - st.b.currentHp : st.b.maxHp - st.b.currentHp;
    }
    return [lost, st.a.effectiveAbilityId, st.a.ownMoveTypeBoosts["불꽃"] ?? 1];
  };
  const MEGA = [[1, 0], ["m0", 1]];
  const HELGA = (...m) => ["헬가", "타오르는불꽃", [...m, "칼춤"], "헬가나이트"];
  eq("8.5 B3 1: 헬가 메가진화(선파워) 뒤 유지 / 미발동 대조", [run(HELGA("화염방사"), FOE("화염방사", "칼춤"), MEGA), run(HELGA("화염방사"), FOE("화염방사", "칼춤"), [[1, 1], ["m0", 1]])], [[112, "선파워", 1.5], [75, "선파워", 1]]);
  eq("8.5 B3 2: 샹델라 메가진화(틈새포착) 뒤 유지", run(["샹델라", "타오르는불꽃", ["화염방사", "칼춤"], "샹델라나이트"], FOE("화염방사", "칼춤"), MEGA), [135, "틈새포착", 1.5]);
  const after = (m) => run(W(), FOE("화염방사", m, "칼춤"), [[1, 0], [1, 1], [0, 2]]);
  eq("8.5 B3 3: 위액·고민씨·심플빔·동료만들기를 맞아도 유지", ["위액", "고민씨", "심플빔", "동료만들기"].map((m) => after(m)), [[84, null, 1.5], [84, "불면", 1.5], [84, "단순", 1.5], [84, "먹보", 1.5]]);
  eq("8.5 B3 4: 스킬스왑 뒤 교체해 나온 야도란", run(W(), FOE("화염방사", "스킬스왑"), [[1, 0], [1, 1], [0, "s"]], { bBench: SLOWBRO }), [54, "먹보", 1.5]);
  eq("8.5 B3 5: 미라 접촉 뒤 유지", run(W("깨물어부수기"), ["데스니칸", "미라", ["화염방사", "칼춤"]], [[1, 0], [2, 1], [0, 1]]).slice(1), ["미라", 1.5]);
  eq("8.5 B3 6: 교체하면 사라진다 / 위액 뒤 교체도", [run(W(), FOE("화염방사", "칼춤"), [[1, 0], ["s", 1], ["s", 1], [0, 1]]), run(W(), FOE("화염방사", "위액", "칼춤"), [[1, 0], [1, 1], ["s", 2], ["s", 2], [0, 2]])], [[57, "타오르는불꽃", 1], [57, "타오르는불꽃", 1]]);
  const ML = ["밀로틱", "승기", ["화염방사", "쾌청", "칼춤"]];
  eq("8.5 B3 7: 쾌청에서 메가헬가 선파워와 겹친다 / 미발동 대조", [run(HELGA("화염방사"), ML, [[1, 0], ["m1", 1], [0, 2]])[0], run(HELGA("화염방사"), ML, [[1, 2], ["m1", 1], [0, 2]])[0]], [112, 75]);
  eq("8.5 B3 8: 배턴터치로 넘어가지 않는다", run(["부스터", "타오르는불꽃", ["배턴터치", "칼춤"]], FOE("화염방사", "칼춤"), [[1, 0], [0, 1], [0, 1]], { aBench: ["윈디", "위협", ["화염방사"]] }), [57, "위협", 1]);
}
