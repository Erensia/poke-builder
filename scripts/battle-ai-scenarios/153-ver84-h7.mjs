// 8.4 H7 — 매치업: 셸암즈가 어느 쪽 판정인지, 천진·랭크 무시 기술이 어느 랭크를 지우는지 문구로 알린다.
// 설계 `8.4-H7-매치업판정안내설계.md` §4.
export default async function ({ server, mon, pts, data, check }) {
  const { matchupNotes } = await server.ssrLoadModule("/src/lib/matchupNotes.ts");
  const { evaluateSlotMatchup } = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const Z = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  // 화면처럼 랭크는 슬롯과 평가기 옵션 양쪽에 같은 값을 넘긴다
  const notes = (moveId, { a = {}, d = {}, aAbility = null, dAbility = null, aPts, dPts } = {}) => {
    const move = data.getMove(moveId);
    const att = { ...mon("잠만보", [moveId], aAbility, null, pts(aPts)).slot, stages: { ...Z, ...a } };
    const def = { ...mon("잠만보", ["칼춤"], dAbility, null, pts(dPts)).slot, stages: { ...Z, ...d } };
    const result = evaluateSlotMatchup(att, move, def, { attackerStages: att.stages, defenderStages: def.stages });
    return matchupNotes(att, move, def, result);
  };

  const PHYS = "셸암즈: 물리 판정으로 계산";
  const SPEC = "셸암즈: 특수 판정으로 계산";
  const TIE = "셸암즈: 물리·특수가 같아요(배틀에서는 반반). 물리로 계산";

  eq("8.4 H7 1: 셸암즈 — 방어 쪽이 더 약하면 물리 문구", notes("셸암즈"), [PHYS]);
  eq("8.4 H7 1b: 셸암즈 — 상대 방어 랭크가 높으면 특수 문구", notes("셸암즈", { d: { def: 6 } }), [SPEC]);
  eq("8.4 H7 2: 방어자 천진 + 공격 +2", notes("누르기", { a: { atk: 2 }, dAbility: "천진" }), ["상대의 천진이 공격 랭크(+2)를 무시해요"]);
  eq("8.4 H7 2b: 랭크 0이면 없음", notes("누르기", { dAbility: "천진" }), []);
  eq("8.4 H7 2c: 음수 랭크도 부호를 붙여 적는다", notes("누르기", { a: { atk: -1 }, dAbility: "천진" }), ["상대의 천진이 공격 랭크(−1)를 무시해요"]);
  eq("8.4 H7 3: 공격자 틀깨기면 없음", notes("누르기", { a: { atk: 2 }, aAbility: "틀깨기", dAbility: "천진" }), []);
  eq("8.4 H7 4: 공격자 천진 + 상대 방어 +6", notes("누르기", { d: { def: 6 }, aAbility: "천진" }), ["천진이 상대 방어 랭크(+6)를 무시해요"]);
  eq("8.4 H7 5: 성스러운칼 + 상대 방어 +6", notes("성스러운칼", { d: { def: 6 } }), ["성스러운칼이 상대 방어 랭크(+6)를 무시해요"]);
  eq("8.4 H7 6: 해당 없음", notes("누르기", { a: { atk: 2 }, d: { def: 2 } }), []);
  eq("8.4 H7 7: 공격자 천진 + 성스러운칼 — 기술 쪽 1줄", notes("성스러운칼", { d: { def: 6 }, aAbility: "천진" }), ["성스러운칼이 상대 방어 랭크(+6)를 무시해요"]);
  eq("8.4 H7 8: 셸암즈(원래 랭크로 물리) + 방어자 천진", notes("셸암즈", { a: { atk: 2 }, dAbility: "천진" }), [PHYS, "상대의 천진이 공격 랭크(+2)를 무시해요"]);
  eq("8.4 H7 9: 바디프레스 + 방어자 천진 — 내 방어", notes("바디프레스", { a: { atk: 4, def: 2 }, dAbility: "천진" }), ["상대의 천진이 방어 랭크(+2)를 무시해요"]);
  eq("8.4 H7 9b: 속임수 + 방어자 천진 — 상대 공격", notes("속임수", { a: { atk: 4 }, d: { atk: 2 }, dAbility: "천진" }), ["상대의 천진이 상대 공격 랭크(+2)를 무시해요"]);
  eq("8.4 H7 10: 사이코쇼크 + 공격자 천진 — 상대 방어", notes("사이코쇼크", { d: { def: 2 }, aAbility: "천진" }), ["천진이 상대 방어 랭크(+2)를 무시해요"]);
  eq("8.4 H7 10b: 사이코쇼크 — 특방만 올랐으면 없음", notes("사이코쇼크", { d: { spd: 2 }, aAbility: "천진" }), []);

  // 동점: 방어·특방이 같은 상대(실능 기준)에 공격·특공을 같게 만든다
  const move = data.getMove("셸암즈");
  const slot = (ab, st) => ({ ...mon("캐스퐁", ["셸암즈"], ab, null, pts()).slot, stages: { ...Z, ...st } });
  const att = slot(null, {}), def = slot(null, {});
  eq("8.4 H7 11: 셸암즈 동점", matchupNotes(att, move, def, evaluateSlotMatchup(att, move, def)), [TIE]);
}
