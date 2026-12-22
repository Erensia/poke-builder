// 8.3 D3-fix-97 (S2, 검수 R1~R8·D1) 공격측 특성 배율을 공격 스탯 단계로, 잠복 포함, 타오르는불꽃은 교체 시 해제(특성 변경 시 해제는 8.5 B3에서 유지로 바뀜).
// 설계 `8.3-D3-fix97-공격스탯배율설계.md` §4. 기대 피해는 Showdown 965a535 실측(자료/fix97-검수/fix97-rr-run.mjs): 전 능력 포인트 p, 최대 난수.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const ma = await server.ssrLoadModule("/src/lib/matchupAssumptions.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const all = (p) => pts({ hp: p, atk: p, def: p, spa: p, spd: p, spe: p });
  const BENCH = ["나무킹", "먹보", ["칼춤"]];
  const NEU = (...moves) => ["잠만보", "먹보", moves.length ? moves : ["칼춤"]];
  const FAT = (...moves) => ["잠만보", "두꺼운지방", moves.length ? moves : ["칼춤"]];
  // plan: [a, b] — 숫자 = 기술 번호, "s" = 교체, "m0" = 메가진화 + 기술 0. 반환 = 마지막 턴에 b가 잃은 HP
  const dmg = (a, b, plan, { p = 0, status, bBench = BENCH } = {}) => {
    const mk = ([sp, ab, moves, item]) => mon(sp, moves, ab, item ?? null, all(p));
    const A = [a, BENCH].map(mk), B = [b, bBench].map(mk);
    let st = battle(A, B);
    if (status) st.a.status = { condition: status, turnsElapsed: 1 };
    let lost;
    for (const [ac, bc] of plan) {
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      const act = (c, side, list) => c === "s" ? { kind: "switch", toIndex: side.activeIndex === 0 ? 1 : 0 }
        : { kind: "move", move: list[side.activeIndex].moves[typeof c === "string" ? +c.slice(1) : c], ...(typeof c === "string" ? { mega: true } : {}) };
      const hp = st.b.currentHp, idx = st.sideB.activeIndex;
      st = rt.runTurn(st, act(ac, st.sideA, A), act(bc, st.sideB, B), () => 0.999).nextState;
      lost = st.sideB.activeIndex === idx ? hp - st.b.currentHp : st.b.maxHp - st.b.currentHp;
    }
    return lost;
  };
  const one = (a, b, opts) => dmg(a, b, [[0, 0]], opts);
  const G = (m) => ["괴력몬", "근성", [m]];
  const H = (m) => ["애프룡", "의욕", [m]];
  const W = (m) => ["윈디", "타오르는불꽃", [m, "칼춤"]];
  const K = (m) => ["마피티프", "잠복", [m]];

  eq("D3-fix97 1: 근성 화상 지진·독 불꽃펀치·마비 냉동펀치",
    [one(G("지진"), NEU(), { p: 17, status: "burn" }), one(G("불꽃펀치"), FAT(), { p: 1, status: "poison" }), one(G("냉동펀치"), FAT(), { p: 1, status: "paralysis" })], [109, 45, 45]);
  eq("D3-fix97 2: 근성 화상 바디프레스·속임수·객기",
    [one(G("바디프레스"), NEU(), { p: 1, status: "burn" }), one(G("속임수"), NEU(), { p: 2, status: "burn" }), one(G("객기"), NEU(), { p: 1, status: "burn" })], [188, 97, 163]);
  eq("D3-fix97 3: 의욕은 스탯에 바로 곱한다(냉동펀치 vs 두꺼운지방 p23 = 36, 체인이면 37)·지진·바디프레스",
    [one(H("냉동펀치"), FAT(), { p: 23 }), one(H("지진"), NEU(), { p: 5 }), one(H("바디프레스"), NEU(), { p: 1 })], [36, 100, 126]);
  eq("D3-fix97 4: 타오르는불꽃 발동 → 화염방사·플레어드라이브 / 지진은 불변", [
    dmg(W("화염방사"), NEU("화염방사", "칼춤"), [[1, 0], [0, 1]], { p: 5 }),
    dmg(W("플레어드라이브"), FAT("화염방사", "칼춤"), [[1, 0], [0, 1]], { p: 17 }),
    dmg(W("지진"), NEU("화염방사", "칼춤"), [[1, 0], [0, 1]]),
  ], [84, 172, 136]);
  eq("D3-fix97 5: 천하장사·순수한힘 + 두꺼운지방 / 단독 불변", [
    one(["마릴리", "천하장사", ["냉동펀치"]], FAT(), { p: 1 }), one(["요가램", "순수한힘", ["냉동펀치"]], FAT(), { p: 1 }),
    one(["마릴리", "천하장사", ["폭포오르기"]], NEU()),
  ], [29, 33, 88]);
  eq("D3-fix97 6: 불꽃의갈기(화염레오-메가) 화염방사 vs 두꺼운지방",
    dmg(["화염레오", "투쟁심", ["화염방사"], "화염레오나이트"], FAT(), [[0, 0], ["m0", 0]]), 54);
  eq("D3-fix97 7: 잠복 기사회생·헤비봄버 → 교체해 들어온 대상도 2배", [
    dmg(K("기사회생"), BENCH, [[0, "s"]], { bBench: NEU() }), dmg(K("헤비봄버"), BENCH, [[0, "s"]], { bBench: NEU() }),
  ], [60, 59]);
  eq("D3-fix97 8: 잠복 불꽃엄니 vs 두꺼운지방 — 교체 대상 / 교체 안 한 대상",
    [dmg(K("불꽃엄니"), BENCH, [[0, "s"]], { p: 5, bBench: FAT() }), one(K("불꽃엄니"), FAT())], [48, 25]);
  eq("D3-fix97 9: 타오르는불꽃은 교체하면 사라진다", dmg(W("화염방사"), NEU("화염방사", "칼춤"), [[1, 0], ["s", 1], ["s", 1], [0, 1]]), 57);
  eq("D3-fix97 10: 타오르는불꽃은 메가진화(선파워) 뒤에도 남는다(8.5 B3, Showdown bbd68c4f)",
    dmg(["헬가", "타오르는불꽃", ["화염방사", "칼춤"], "헬가나이트"], NEU("화염방사", "칼춤"), [[1, 0], ["m0", 1]]), 112);
  eq("D3-fix97 11: 타오르는불꽃은 위액을 맞아도 남는다(8.5 B3, Showdown bbd68c4f)",
    dmg(W("화염방사"), NEU("화염방사", "위액", "칼춤"), [[1, 0], [1, 1], [0, 2]]), 84);

  const slot = (sp, ability, extra = {}) => ({ pokemonId: sp, ability, item: null, nature: null, points: all(0), moves: [null, null, null, null], ...extra });
  const solo = (status) => {
    const atk = slot("괴력몬", "근성", { statusAssumed: status }), move = data.getMove("지진");
    const o = ma.assumedMatchupOptions(atk, slot("잠만보", "먹보"), move);
    return me.computeSoloOffensePower(atk, move, o);
  };
  eq("D3-fix97 12: 상대 없는 결정력 — 근성 마비 가정은 ×1.5 유지", solo("paralysis") / solo(null), 1.5);
  const evalMax = (sp, ab, moveId, p, status) => {
    const atk = slot(sp, ab, { statusAssumed: status }), def = slot("잠만보", "두꺼운지방"), move = data.getMove(moveId);
    atk.points = all(p); def.points = all(p);
    const r = me.evaluateSlotMatchup(atk, move, def, ma.assumedMatchupOptions(atk, def, move));
    return Math.max(...df.damageRollSet(r.damageParts, r.defenseStat).values);
  };
  eq("D3-fix97 13: 평가기 = 엔진(근성·의욕·천하장사 + 두꺼운지방)",
    [evalMax("괴력몬", "근성", "냉동펀치", 1, "paralysis"), evalMax("애프룡", "의욕", "냉동펀치", 23, null), evalMax("마릴리", "천하장사", "냉동펀치", 1, null)], [45, 36, 29]);
}
