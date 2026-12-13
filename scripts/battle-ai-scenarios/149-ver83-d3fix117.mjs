// 8.3 D3-fix-117 — 싱글의 데코레이션(B1)·지휘(B2)와 검은철구를 지닌 전자부유(B3).
// 설계 `8.3-D3-fix117-싱글데코레이션지휘와철구전자부유설계.md` §5, 장면은 설계 I1~I11·D1~D4·M1, 검수 X1~X17, D5 Y1~Y3(Showdown 965a535 실측).
export default async function ({ server, mon, battle, pts, check, ai }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sme = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const eq = (name, got, want) => {
    let v; try { v = typeof got === "function" ? got() : got; } catch (e) { v = `오류 ${e.message}`; }
    check(name, JSON.stringify(v) === JSON.stringify(want), `got ${JSON.stringify(v)} want ${JSON.stringify(want)}`);
  };

  const ORA = (moves, item = null) => mon("하랑우탄", moves, "정신력", item, pts());
  const LAX = (moves, item = null) => mon("잠만보", moves, "두꺼운지방", item, pts());
  const GAR = (moves) => mon("한카리아스", moves, "모래숨기", null, pts());
  const ALC = (moves) => mon("마휘핑", moves, "달콤한베일", null, pts());
  const filler = () => LAX(["칼춤"]);
  // plan: 턴마다 [a 행동, b 행동] — 숫자는 기술 번호, "s1"은 1번 예비로 교체. 자기 교체 대기는 1번 예비로 이어간다
  const run = (aTeam, bTeam, plan, p = {}) => {
    let st = battle(aTeam, bTeam);
    p.setup?.(st);
    const turns = [];
    for (const [i, j] of plan) {
      const act = (team, k) => (typeof k === "string" ? { kind: "switch", toIndex: Number(k.slice(1)) } : { kind: "move", move: team[0].moves[k] });
      st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6;
      let o = rt.runTurn(st, act(aTeam, i), act(bTeam, j), p.random ?? (() => 0.999));
      for (let n = 0; o.awaitingSelfSwitch && n < 4; n++) o = rt.resumeTurn(o._ctx, 1);
      turns.push(o.result);
      st = o.nextState;
    }
    const last = turns[turns.length - 1];
    return { st, turns, last, acts: last.actions, seq: last.actions.map((x) => `${x.actor}:${x.move.id}${x.instructed ? "*" : ""}`) };
  };
  const instructOf = (r) => r.acts.find((x) => x.move.id === "지휘");

  // 1. I1 느린 지휘 ← 칼춤: 한 번 더, PP 2 소모
  const i1 = run([ORA(["지휘", "명상"]), filler()], [GAR(["칼춤"]), filler()], [[0, 0]]);
  const swPp = data.getMove("칼춤").pp;
  eq("D3-fix117 1(I1): 느린 지휘 — 한카리아스 공격 +4·칼춤 PP −2·행동 3개", () => [i1.st.b.stages.atk, swPp - i1.st.b.remainingPp["칼춤"], i1.seq], [4, 2, ["b:칼춤", "a:지휘", "b:칼춤*"]]);
  // 2. I2 빠른 지휘(2턴째) — 직전 턴 칼춤 먼저, 자기 칼춤 뒤
  const i2 = run([ORA(["지휘", "명상"]), filler()], [LAX(["칼춤"]), filler()], [[1, 0], [0, 0]]);
  eq("D3-fix117 2(I2): 빠른 지휘 — 잠만보 +6, 순서 지휘 → 칼춤(지휘) → 칼춤", () => [i2.st.b.stages.atk, i2.seq], [6, ["a:지휘", "b:칼춤*", "b:칼춤"]]);
  // 3. I3·I10·I11 직전 기술 없음·교체 직후·PP 0
  eq("D3-fix117 3(I3): 빠른 지휘 첫 턴 — 실패", () => instructOf(run([ORA(["지휘"]), filler()], [LAX(["칼춤"]), filler()], [[0, 0]])).instructFailed, true);
  eq("D3-fix117 3(I10): 상대가 교체해 들어온 직후 — 실패", () => instructOf(run([ORA(["지휘"]), filler()], [GAR(["칼춤"]), filler()], [[0, "s1"]])).instructFailed, true);
  eq("D3-fix117 3(I11): 직전 기술 PP 0 — 실패", () => instructOf(run([ORA(["지휘"]), filler()], [GAR(["칼춤"]), filler()], [[0, 0]], { setup: (st) => { st.b.remainingPp["칼춤"] = 1; } })).instructFailed, true);
  // 4. 모으기·난동·반동 — 실패
  for (const mv of ["솔라빔", "역린", "파괴광선", "메테오빔"]) {
    eq(`D3-fix117 4: 직전 기술 ${mv} — 실패`, () => instructOf(run([ORA(["지휘"]), filler()], [GAR([mv]), filler()], [[0, 0]])).instructFailed, true);
  }
  // 5. I4 방어 / I5 대타
  const i4 = run([ORA(["지휘"]), filler()], [GAR(["방어", "칼춤"]), filler()], [[0, 0]]);
  eq("D3-fix117 5(I4): 상대 방어 — 지휘가 막힘(끼운 행동 없음)", () => [i4.acts.length, !!instructOf(i4).instructedMoveId], [2, false]);
  const i5 = run([ORA(["지휘", "명상"]), filler()], [GAR(["대타출동", "칼춤"]), filler()], [[1, 0], [0, 1]]);
  eq("D3-fix117 5(I5): 상대 대타 — 지휘 통과, 칼춤 한 번 더 +4", () => i5.st.b.stages.atk, 4);
  // 6. I6 지진 한 번 더 — 하랑우탄 기절
  eq("D3-fix117 6(I6): 지진을 한 번 더 맞아 하랑우탄 기절", () => run([ORA(["지휘"]), filler()], [GAR(["지진"]), filler()], [[0, 0]]).st.sideA.party[0].currentHp, 0);
  // 7. X1·X2 빠른 지휘 → 다시 쓴 유턴 → 교체된 쪽의 남은 행동은 버린다(검수 N1)
  const SCI = (moves) => mon("핫삼", moves, "테크니션", "검은철구", pts());
  const x1 = run([ORA(["방어", "지휘"]), filler()], [SCI(["유턴", "칼춤"]), filler()], [[0, 0], [1, 1]]);
  eq("D3-fix117 7(X1): 다시 쓴 유턴으로 나온 잠만보는 칼춤을 쓰지 않음", () => [x1.seq, x1.st.b.slot.pokemonId, x1.st.b.stages.atk], [["a:지휘", "b:유턴*"], "잠만보", 0]);
  const x2 = run([ORA(["방어", "지휘"]), filler()], [SCI(["유턴", "칼춤"]), filler(), filler()], [[0, 0], [1, 0]]);
  eq("D3-fix117 7(X2): 상대도 이번 턴 유턴 — 새 잠만보는 유턴하지 않음", () => [x2.seq, x2.st.a.currentHp > 0], [["a:지휘", "b:유턴*"], true]);
  // 8. 부리캐논·힘껏펀치를 고른 상대에게 빠른 지휘 — 실패, 이어서 그 기술(검수 N2)
  for (const mv of ["부리캐논", "힘껏펀치"]) {
    const r = run([ORA(["명상", "지휘"]), filler()], [LAX(["칼춤", mv]), filler()], [[0, 0], [1, 1]]);
    eq(`D3-fix117 8: ${mv}를 고른 상대 — 지휘 실패, 이어서 ${mv}`, () => [instructOf(r).instructFailed, r.seq], [true, ["a:지휘", `b:${mv}`]]);
  }
  // 9. D1~D4 데코레이션
  const d1 = run([ALC(["데코레이션"]), filler()], [LAX(["칼춤"]), filler()], [[0, 0]]);
  eq("D3-fix117 9(D1): 데코레이션 — 잠만보 공격 +4(칼춤 +2 포함)·특공 +2", () => [d1.st.b.stages.atk, d1.st.b.stages.spa], [4, 2]);
  const d2 = run([ALC(["데코레이션"]), filler()], [GAR(["방어"]), filler()], [[0, 0]]);
  eq("D3-fix117 9(D2): 데코레이션 vs 방어 — 통과 +2/+2", () => [d2.st.b.stages.atk, d2.st.b.stages.spa], [2, 2]);
  const d3 = run([ALC(["데코레이션"]), filler()], [GAR(["대타출동"]), filler()], [[0, 0]]);
  eq("D3-fix117 9(D3): 데코레이션 vs 대타 — 막힘", () => [d3.st.b.stages.atk, d3.st.b.stages.spa], [0, 0]);
  const d4 = run([ALC(["데코레이션"]), filler()], [mon("에브이", ["명상"], "매직미러", null, pts()), filler()], [[0, 0]]);
  eq("D3-fix117 9(D4): 데코레이션 vs 매직미러 — 반사 안 됨(에브이 공격 +2, 마휘핑 0)", () => [d4.st.b.stages.atk, d4.st.a.stages.atk], [2, 0]);
  // 10. 데코레이션 AI — 공격기를 고른다
  eq("D3-fix117 10: 마휘핑 [데코레이션, 문포스] vs 잠만보 [누르기, 칼춤] — AI는 데코레이션을 고르지 않음", () => ai.chooseAiAction(battle([ALC(["데코레이션", "문포스"]), filler()], [LAX(["누르기", "칼춤"]), filler()]), "a", 0.5).action.move?.id !== "데코레이션", true);
  // 11. M1 검은철구 전자부유 — 성공, 철구가 있는 동안 지진 맞음, 떨구기 뒤 면역
  const m1 = run([LAX(["전자부유", "칼춤"], "검은철구"), filler()], [GAR(["방어", "지진", "탁쳐서떨구기"]), filler()], [[0, 0], [1, 1], [1, 2], [1, 1]]);
  eq("D3-fix117 11(M1): 성공 → 지진 맞음 → 떨구기 → 지진 면역", () => [m1.turns[0].actions.find((x) => x.actor === "a").magnetRiseFailed ?? false, m1.turns[1].actions.find((x) => x.actor === "b").damage > 0, m1.last.actions.find((x) => x.actor === "b").damage ?? 0], [false, true, 0]);
  eq("D3-fix117 11: AI도 철구 전자부유를 실패로 보지 않음", () => sme.effectMoveFails(battle([LAX(["전자부유"], "검은철구"), filler()], [filler(), filler()]), "a", data.getMove("전자부유")), false);
  // 12. X16 트집 걸린 상대에게 지휘 — 다시 쓴 명상 성공(검수 N3)
  const x16 = run([ORA(["트집", "지휘"]), filler()], [GAR(["칼춤", "명상"]), filler()], [[0, 0], [1, 1]]);
  eq("D3-fix117 12(X16): 트집 — 다시 쓴 명상 성공(특공 +2)", () => x16.st.b.stages.spa, 2);
  // 13. X17 거대해머 직후 지휘 — 다시 쓴 거대해머 성공
  eq("D3-fix117 13(X17): 거대해머 다시 — 하랑우탄 기절", () => run([ORA(["지휘", "명상"]), filler()], [GAR(["거대해머"]), filler()], [[0, 0]]).st.sideA.party[0].currentHp, 0);
  // 14. X3 다시 쓴 지진이 레드카드 발동 — 끌려 나가고 원래 행동 없음
  const x3 = run([ORA(["방어", "지휘"], "레드카드"), filler()], [LAX(["지진", "칼춤"]), filler()], [[0, 0], [1, 0]]);
  eq("D3-fix117 14(X3): 레드카드로 끌려 나가 원래 지진 없음", () => [x3.st.sideB.activeIndex, x3.seq], [1, ["a:지휘", "b:지진*"]]);
  // 15. X5 잠든 상대에게 지휘 — 지휘 턴에 잠 2회 소모, 다음 턴 깸
  const x5 = run([ORA(["명상", "지휘"]), filler()], [LAX(["잠자기", "칼춤"]), filler()], [[0, 0], [1, 1], [0, 1]], { setup: (st) => { st.b.currentHp = Math.floor(st.b.maxHp / 2); } });
  eq("D3-fix117 15(X5): 지휘 턴 b 두 행동 모두 잠 → 다음 턴 칼춤", () => [x5.turns[1].actions.filter((x) => x.actor === "b").map((x) => x.blockedReason ?? null), x5.st.b.stages.atk], [["status", "status"], 2]);
  // 16. (D5) X7 빠른 지휘 → 다시 쓴 방어 — 상대 칼춤이 남아 연속 사용 굴림
  const prot = (r) => run([ORA(["명상", "지휘"]), filler()], [LAX(["방어", "칼춤"]), filler()], [[0, 0], [1, 1]], { random: r });
  const x7ok = prot(() => 0), x7ng = prot(() => 0.999);
  const ins = (r) => r.acts.find((x) => x.instructed);
  eq("D3-fix117 16(X7): 굴림 성공 — 태세, 연속 2 / 굴림 실패 — 실패, 연속 0", () => [ins(x7ok)?.protectStanceEntered ?? null, x7ok.st.b.protectStreak, ins(x7ng)?.protectFailed ?? null, x7ng.st.b.protectStreak ?? 0], [true, 2, true, 0]);
  // 17. (D5) Y3 느린 지휘 → 상대가 이번 턴 쓴 버티기를 다시 — 남은 행동 없어 실패
  const y3 = run([ORA(["명상", "지휘"], "검은철구"), filler()], [LAX(["버티기", "칼춤"]), filler()], [[0, 1], [1, 0]], { random: () => 0 });
  eq("D3-fix117 17(Y3): 다시 쓴 버티기 실패·연속 0·PP −2", () => [ins(y3)?.protectFailed ?? null, y3.st.b.protectStreak ?? 0, data.getMove("버티기").pp - y3.st.b.remainingPp["버티기"]], [true, 0, 2]);
}
