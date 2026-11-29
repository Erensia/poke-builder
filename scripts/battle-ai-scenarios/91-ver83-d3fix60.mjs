// 8.3 D3-fix-60 (E8-52 + 검수 R1~R4) PP는 행동방해 판정(BeforeMove: 잠듦·얼음·풀죽음·혼란 자해·헤롱헤롱·마비·반동·행동금지)을 통과한 뒤에만 깎는다.
// 사용 조건 실패·대상 없음·여왕의위엄·사이코필드는 TryMove 이후라 PP가 깎인 채 실패한다. 프레셔 추가 차감·과사열매도 같은 시점.
// 설계 `8.3-D3-fix60-PP소모시점설계.md` §4, 검수 `…-검수.md`(Showdown 실행 U1~U21·G0~G10).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const vc = await server.ssrLoadModule("/src/lib/volatileConditions.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const SW = (i) => ({ kind: "switch", toIndex: i });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const PP = "누르기";
  // a(잠만보, 잠꼬대) vs b(잠만보, 누르기). b가 움직이는 턴의 b PP(누르기)를 본다.
  const turn = ({ bAb = "두꺼운지방", bItem = null, aAb = "두꺼운지방", aMon, bMoves = [PP, "방어"], bm = PP, am = "잠꼬대", prep, rnd = () => 0.5 } = {}) => {
    const st = battle([aMon ?? mon("잠만보", ["잠꼬대", "도발", "아이언롤러"], aAb), mon("잠만보", ["잠꼬대"])], [mon("잠만보", bMoves, bAb, bItem), mon("잠만보", ["잠꼬대"])]);
    prep?.(st);
    const before = st.b.remainingPp[bm];
    const o = rt.runTurn(st, mv(am), mv(bm), rnd);
    const ns = o.nextState ?? o.partialResult;
    return { before, after: ns.b.remainingPp[bm], act: o.result.actions.find((x) => x.actor === "b"), st: ns };
  };
  const asleep = (turnsElapsed) => ({ condition: "sleep", turnsElapsed, sleepTurns: 3 });

  // ── BeforeMove에서 막히면 PP 불변
  guard("D3-fix60 1: 잠듦 — PP 불변", () => { const r = turn({ prep: (st) => { st.b.status = asleep(1); } }); return eq([r.before, r.after], [16, 16]); });
  guard("D3-fix60 2: 잠듦 마지막 턴(깨어남) — 같은 턴에 쓰므로 PP 15", () => { const r = turn({ prep: (st) => { st.b.status = asleep(3); } }); return eq([r.before, r.after], [16, 15]); });
  guard("D3-fix60 3: 마비 행동불능(난수 0) — PP 불변", () => { const r = turn({ rnd: () => 0, prep: (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; } }); return eq([r.act?.blockedReason, r.before, r.after], ["status", 16, 16]); });
  guard("D3-fix60 4: 풀죽음(같은 턴) — PP 불변", () => {
    const r = turn({ aMon: mon("드래펄트", ["아이언헤드"]), am: "아이언헤드", rnd: () => 0 });
    return eq([r.act?.blockedReason, r.before, r.after], ["flinch", 16, 16]);
  });
  guard("D3-fix60 5: 혼란 자해(난수 0) — PP 불변", () => { const r = turn({ rnd: () => 0, prep: (st) => { st.b.volatile = { active: { confusion: { turnsRemaining: 3 } } }; } }); return eq([r.act?.blockedReason, r.before, r.after], ["confusion", 16, 16]); });
  guard("D3-fix60 6: 헤롱헤롱 행동불능(난수 0) — PP 불변", () => {
    const r = turn({ rnd: () => 0, prep: (st) => { st.b.volatile = vc.inflictVolatile(st.b.volatile, "attract", () => 0.5); } });
    return eq([r.act?.blockedReason, r.before, r.after], ["attract", 16, 16]);
  });
  guard("D3-fix60 7: 같은 턴 도발로 막힌 변화기 — PP 불변", () => {
    const r = turn({ aMon: mon("드래펄트", ["도발"]), am: "도발", bMoves: ["칼춤", "방어"], bm: "칼춤" });
    return eq([r.act?.blockedReason, r.before, r.after], ["moveRestricted", 20, 20]);
  });
  guard("D3-fix60 8: (회귀) 반동 턴 — PP 불변", () => { const r = turn({ bMoves: [PP, "파괴광선"], prep: (st) => { st.b.volatile = { active: { recharge: { turnsRemaining: 1 } } }; } }); return eq([r.act?.blockedReason, r.before, r.after], ["recharge", 16, 16]); });
  guard("D3-fix60 14: 얼음 행동불능 — PP 불변", () => { const r = turn({ prep: (st) => { st.b.status = { condition: "freeze", turnsElapsed: 1 }; } }); return eq([r.act?.blockedReason, r.before, r.after], ["status", 16, 16]); });

  // ── TryMove 이후 실패는 PP가 깎인 채(회귀)
  guard("D3-fix60 9a: (회귀) 아이언롤러(필드 없음) 실패 — PP가 깎인다", () => {
    const r = turn({ bMoves: ["아이언롤러", "방어"], bm: "아이언롤러" });
    return eq([r.act?.blockedReason, r.before - r.after], ["usageCondition", 1]);
  });
  guard("D3-fix60 9b: (회귀) 깨어 있는 코골기 실패 — PP가 깎인다", () => {
    const r = turn({ bMoves: ["코골기", "방어"], bm: "코골기" });
    return eq([r.act?.blockedReason, r.before - r.after], ["usageCondition", 1]);
  });
  const dead = (bMoves, bm, deadAb = "두꺼운지방", field = null) => {
    const st = battle([mon("잠만보", ["누르기"]), mon("잠만보", ["누르기"], deadAb), mon("잠만보", ["누르기"])], [mon("잠만보", bMoves), mon("잠만보", ["누르기"])]);
    st.sideA.hazards = { ...st.sideA.hazards, stealthRock: true }; st.sideA.party[1].currentHp = 1; if (field) st.field = field;
    const before = st.b.remainingPp[bm];
    const o = rt.runTurn(st, SW(1), mv(bm), () => 0.5);
    return { before, after: o.nextState.b.remainingPp[bm], reason: o.result.actions.find((x) => x.actor === "b")?.blockedReason };
  };
  guard("D3-fix60 9c: (회귀) 대상 없음 — PP가 깎인다", () => { const r = dead([PP, "방어"], PP); return eq([r.reason, r.before - r.after], ["usageCondition", 1]); });
  guard("D3-fix60 9d: (회귀) 여왕의위엄 차단 — PP가 깎인다", () => { const r = dead(["신속", "방어"], "신속", "여왕의위엄"); return eq([r.reason, r.before - r.after], ["usageCondition", 1]); });
  guard("D3-fix60 9e: (회귀) 사이코필드 우선도 차단 — PP가 깎인다", () => {
    const st = battle([mon("잠만보", ["잠꼬대"]), mon("잠만보", ["잠꼬대"])], [mon("잠만보", ["전광석화", "방어"]), mon("잠만보", ["잠꼬대"])]);
    st.field = "사이코필드"; const before = st.b.remainingPp["전광석화"];
    const o = rt.runTurn(st, mv("잠꼬대"), mv("전광석화"), () => 0.5);
    return eq([o.result.actions.find((x) => x.actor === "b")?.blockedReason, before - o.nextState.b.remainingPp["전광석화"]], ["psychicFieldPriority", 1]);
  });

  // ── 프레셔·과사열매
  guard("D3-fix60 10a: 프레셔 상대 + 잠듦 — PP 불변(추가 차감도 없음)", () => { const r = turn({ aAb: "프레셔", prep: (st) => { st.b.status = asleep(1); } }); return eq([r.before, r.after], [16, 16]); });
  guard("D3-fix60 10b: (회귀) 프레셔 상대 + 정상 — PP 2 차감", () => { const r = turn({ aAb: "프레셔" }); return eq([r.before - r.after], [2]); });
  guard("D3-fix60 11: 과사열매 + PP 1 + 잠듦 — 발동 안 함(PP 1·열매 유지)", () => {
    const r = turn({ bItem: "과사열매", prep: (st) => { st.b.status = asleep(1); st.b.remainingPp[PP] = 1; } });
    return eq([r.after, r.st.b.itemConsumed === true], [1, false]);
  });
  guard("D3-fix60 12: (회귀) 과사열매 + PP 1 + 정상 — 발동(PP 10 회복·열매 소모)", () => {
    const r = turn({ bItem: "과사열매", prep: (st) => { st.b.remainingPp[PP] = 1; } });
    return eq([r.after, r.st.b.itemConsumed === true], [10, true]);
  });
  guard("D3-fix60 13a: 로그 — 막힌 턴에는 과사열매·프레셔 기록이 없다", () => {
    const r = turn({ aAb: "프레셔", bItem: "과사열매", prep: (st) => { st.b.status = asleep(1); st.b.remainingPp[PP] = 1; } });
    return eq([r.act?.leppaRestoredPpItemName ?? null, r.act?.pressureExtraPpAbilityName ?? null], [null, null]);
  });
  guard("D3-fix60 13b: 로그 — 게이트 실패(아이언롤러 + 프레셔)는 차감 뒤 프레셔 기록이 실린다", () => {
    const r = turn({ aAb: "프레셔", bMoves: ["아이언롤러", "방어"], bm: "아이언롤러" });
    return eq([r.act?.blockedReason, r.act?.pressureExtraPpAbilityName ?? null, r.before - r.after], ["usageCondition", "프레셔", 2]);
  });
}
