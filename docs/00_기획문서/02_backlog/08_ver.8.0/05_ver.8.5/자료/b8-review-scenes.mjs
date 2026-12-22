// 8.5 B8 검수 장면 — scripts/battle-ai-scenarios/160-ver85-b8.mjs 로 복사해 test:ai로 돌릴 수 있다. 기대값은 Showdown bbd68c4f 실행 결과(b8-review-sd.cjs).
export default async function ({ server, data, ev, mon, battle, opt, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sw = await server.ssrLoadModule("/src/lib/battle/switching.ts");
  const ef = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const mf = await server.ssrLoadModule("/src/lib/battle/moveFailure.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 B8 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const Z = "칼춤", B = () => mon("잠만보", ["칼춤"]);
  const ALL = ["물고버티기", "블록", "문어굳히기", "그림자꿰매기", "배수의진", Z, "검은눈빛", "뿌리박기", "대타출동"];
  // 장면: a·b 종과 턴별 [a 기술, b 기술]. 마지막 턴 a의 행동과 양쪽 상태를 돌려준다
  const play = (a, b, turns, pre, ab = null, bItem = null) => {
    let st = battle([mon(a, ALL.slice(0, 4), "두꺼운지방"), B()], [mon(b, ALL.slice(0, 4), ab ?? "두꺼운지방", bItem), B()]);
    pre?.(st); let o;
    for (const [x, y] of turns) { o = rt.runTurn(st, mv(x), mv(y), () => 0.5); st = o.nextState; }
    const act = o.result.actions.find((x) => x.actor === "a");
    const v = (f) => Object.keys(f.volatile.active).filter((k) => ["meanLook", "jawLock", "octolock", "noRetreat"].includes(k)).sort().join("+");
    return { st, act, a: v(st.a), b: v(st.b), def: st.b.stages.def, fail: mf.actionFailed(act), dmg: act.damage > 0 };
  };
  const J = "물고버티기";
  guard("1 문어굳히기→고스트 실패·하락 없음", ["", 0, true], () => { const r = play("케오퍼스", "팬텀", [["문어굳히기", Z]]); return [r.b, r.def, r.fail]; });
  guard("1b 문어굳히기→비고스트 성공", ["octolock", -1, false], () => { const r = play("케오퍼스", "블래키", [["문어굳히기", Z]]); return [r.b, r.def, r.fail]; });
  guard("1c 문어굳히기 재사용 실패", ["octolock", -2, true], () => { const r = play("케오퍼스", "블래키", [["문어굳히기", Z], ["문어굳히기", Z]]); return [r.b, r.def, r.fail]; });
  guard("1d 방어에 막히면 실패로 안 친다", ["", false], () => { const r = play("케오퍼스", "팬텀", [["문어굳히기", "방어"]]); return [r.b, r.fail]; });
  const jaw = (r) => [r.a, r.b, r.dmg, r.fail];
  guard("2a 물고버티기 대상 고스트", ["", "", true, false], () => jaw(play("마피티프", "킬가르도", [[J, Z]])));
  guard("2b 물고버티기 사용자 고스트", ["", "", true, false], () => jaw(play("마피티프", "블래키", [[J, Z]], (s) => { s.a.types = [...s.a.types, "고스트"]; })));
  guard("2c 대상 검은눈빛", ["", "meanLook", true, false], () => jaw(play("마피티프", "블래키", [["검은눈빛", Z], [J, Z]])));
  guard("2d 사용자 검은눈빛", ["meanLook", "", true, false], () => jaw(play("마피티프", "블래키", [[Z, "검은눈빛"], [J, Z]])));
  guard("2e 대상 문어굳히기 → 묶임", ["jawLock", "jawLock+octolock", true, false], () => jaw(play("마피티프", "블래키", [["문어굳히기", Z], [J, Z]])));
  guard("2f 대상 배수의진", ["", "noRetreat", true, false], () => jaw(play("마피티프", "대여르", [[Z, "배수의진"], [J, Z]])));
  guard("2g 사용자 배수의진", ["noRetreat", "", true, false], () => jaw(play("대여르", "블래키", [["배수의진", Z], [J, Z]])));
  guard("2h 대상 뿌리박기 → 묶임", ["jawLock", "jawLock", true, false], () => jaw(play("마피티프", "이상해꽃", [["방어", "뿌리박기"], [J, Z]])));
  guard("2i 대상 인분 → 묶임", ["jawLock", "jawLock", true, false], () => jaw(play("마피티프", "블래키", [[J, Z]], null, "인분")));
  guard("2j 대타가 맞으면 안 묶임", ["", ""], () => { const r = play("마피티프", "잠만보", [[Z, "대타출동"], [J, Z]]); return [r.a, r.b]; });
  guard("3 고스트 없음 → 둘 다 묶임", ["jawLock", "jawLock", true, false], () => jaw(play("마피티프", "블래키", [[J, Z]])));
  const bl = (r) => [r.b, r.fail];
  for (const m of ["블록", "검은눈빛"]) {
    guard(`4a 물고버티기 상대에게 ${m} 실패`, ["jawLock", true], () => bl(play("마피티프", "블래키", [[J, Z], [m, Z]])));
    guard(`4b 배수의진 상대에게 ${m} 실패`, ["noRetreat", true], () => bl(play("잠만보", "대여르", [[Z, "배수의진"], [m, Z]])));
  }
  guard("4c 문어굳히기 상대에게 블록 성공", ["meanLook+octolock", false], () => bl(play("잠만보", "블래키", [["문어굳히기", Z], ["블록", Z]])));
  guard("4d 배수의진 상대에게 그림자꿰매기 — 데미지만", ["noRetreat", false, true], () => { const r = play("모크나이퍼", "대여르", [[Z, "배수의진"], ["그림자꿰매기", Z]]); return [r.b, r.fail, r.dmg]; });
  guard("4e 물고버티기 상대에게 문어굳히기 성공", ["jawLock+octolock", false], () => bl(play("마피티프", "블래키", [[J, Z], ["문어굳히기", Z]])));
  guard("S-a(알면서 둔 차이) 검은눈빛→배수의진→건 쪽 교체: 엔진은 계속 묶임, SD는 풀림", true, () => { const r = play("팬텀", "대여르", [["검은눈빛", Z], [Z, "배수의진"]]); const s = sw.applySwitch(r.st, "a", 1).nextState; return sw.isTrappedFromSwitching(s.b, s); });
  guard("4f 매직미러 반사 블록 → 사용자가 고스트·배수의진이면 안 걸린다, 아니면 걸린다", ["", "noRetreat", "meanLook"], () => [play("팬텀", "블래키", [["블록", Z]], null, "매직미러").a, play("대여르", "블래키", [["배수의진", Z], ["블록", Z]], null, "매직미러").a, play("잠만보", "블래키", [["블록", Z]], null, "매직미러").a]);
  // AI 무효 판정
  const V = (id, vols, item = null, m = "블록") => { const st = battle([mon("잠만보", [m, "누르기"]), B()], [mon(id, ["누르기"], "두꺼운지방", item), B()]); for (const v of vols) st.b.volatile = { active: { ...st.b.volatile.active, [v]: {} } }; return ef.effectMoveFails(st, "a", data.getMove(m)); };
  guard("AI-1 문어굳히기 vs 고스트", true, () => V("팬텀", [], null, "문어굳히기"));
  guard("AI-2 블록 vs 물고버티기·배수의진", [true, true], () => [V("블래키", ["jawLock"]), V("대여르", ["noRetreat"])]);
  guard("AI-3 블록 vs 속박·뿌리박기·문어굳히기(이미 갇힘, 쓸 이유 없음 — 현행 유지)", [true, true, true], () => [V("블래키", ["bound"]), V("이상해꽃", ["ingrain"]), V("블래키", ["octolock"])]);
  guard("AI-4 블록 vs 아름다운허물 + 검은눈빛·물고버티기(엔진은 실패)", [true, true], () => [V("블래키", ["meanLook"], "아름다운허물"), V("블래키", ["jawLock"], "아름다운허물")]);
}
