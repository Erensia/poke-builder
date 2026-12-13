// 8.3 D3-fix-68 (E8-66 + 검수 R1·R2) 방진은 가루 기술·포자를 막는다 — 분노가루(자기 대상)는 제외, 방어·대타와 겹치면 앞 단계 줄만.
// Showdown 965a535: overcoat.onTryHit(우선도 1, breakable) + onImmunity('powder'). 풀 타입 가루 면역은 뒤 단계(TryImmunity)라 방진이 양보한다.
// 설계 `8.3-D3-fix68-방진가루설계.md` §4(시험 ①~⑪), 검수 `…-검수.md`.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sm = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const FILL = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const A = (moves, ab = "까칠한피부") => mon("한카리아스", moves, ab, null, P0);
  const D = (id, ab, moves = ["잠꼬대"]) => mon(id, moves, ab, null, P0);
  const turn = (a, b, ac, bc = IDLE, { prep, rnd = R(0.5) } = {}) => {
    const st0 = battle([a, FILL()], [b, FILL()]); prep?.(st0);
    const pp0 = st0.a.remainingPp?.[ac.move.id];
    const o = rt.runTurn(st0, ac, bc, rnd); const st = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "a");
    return { st, act, o, pp: pp0 !== undefined ? pp0 - st.a.remainingPp[ac.move.id] : null, bstatus: st.b.status.condition ?? null, astatus: st.a.status.condition ?? null };
  };
  const OC = "방진";

  // ① 방진 상대 — 효과 없음·PP −1·방진 필드 (대조 두꺼운지방은 걸림)
  for (const [name, want] of [["수면가루", "sleep"], ["저리가루", "paralysis"], ["독가루", "poison"]]) {
    guard(`D3-fix68 1: ${name} vs 방진 잠만보 — 상태 없음·PP −1·방진 필드 / 대조는 ${want}`, () => {
      const x = turn(A([name]), D("잠만보", OC), mv(name)), y = turn(A([name]), D("잠만보", "두꺼운지방"), mv(name));
      return eq([x.bstatus, x.pp, x.act.powderBlockedByAbilityName, x.act.powderBlockedMoveName ?? null, y.bstatus], [null, 1, OC, null, want]);
    });
  }
  guard("D3-fix68 1: 목화포자 vs 방진 — 스피드 하락 없음 / 대조는 −2", () => {
    const x = turn(A(["목화포자"]), D("잠만보", OC), mv("목화포자")), y = turn(A(["목화포자"]), D("잠만보", "두꺼운지방"), mv("목화포자"));
    return eq([x.st.b.stages.spe, y.st.b.stages.spe], [0, -2]);
  });
  // ② 풀 타입은 기존대로 막히되 방진 필드 없이 풀 줄만
  guard("D3-fix68 2: 수면가루 vs 풀 타입(라플레시아) — 막힘·풀 줄(powderBlockedMoveName)만", () => {
    const r = turn(A(["수면가루"]), D("라플레시아", "엽록소"), mv("수면가루")); return eq([r.bstatus, r.act.powderBlockedMoveName, r.act.powderBlockedByAbilityName ?? null], [null, "수면가루", null]);
  });
  // ③ 마법가루 — 타입 변화 없음(대조는 에스퍼)
  guard("D3-fix68 3: 마법가루 vs 방진 — 타입 그대로 / 대조 에스퍼", () => {
    const x = turn(A(["마법가루"]), D("잠만보", OC), mv("마법가루")), y = turn(A(["마법가루"]), D("잠만보", "두꺼운지방"), mv("마법가루"));
    return eq([x.st.b.types, y.st.b.types], [["노말"], ["에스퍼"]]);
  });
  // ④ 반사 — 방진 사용자의 수면가루가 매직미러에 반사돼도 사용자는 막는다
  guard("D3-fix68 4: 방진 사용자의 수면가루 → 매직미러(에브이) — 사용자 안 잠듦 / 대조 사용자는 잠듦", () => {
    const x = turn(A(["수면가루"], OC), D("에브이", "매직미러"), mv("수면가루")), y = turn(A(["수면가루"], "까칠한피부"), D("에브이", "매직미러"), mv("수면가루"));
    return eq([x.astatus, y.astatus], [null, "sleep"]);
  });
  // ⑤ 틀깨기는 방진을 무시한다
  guard("D3-fix68 5: 틀깨기 수면가루 vs 방진 — 잠든다", () => eq(turn(A(["수면가루"], "틀깨기"), D("잠만보", OC), mv("수면가루")).bstatus, "sleep"));
  // ⑥ 포자(접촉 반응) — 공격자가 방진이면 무효 (난수 0으로 30% 판정 통과)
  guard("D3-fix68 6: 포자(라플레시아) vs 접촉 공격자 — 방진은 상태 없음 / 대조는 상태 이상", () => {
    const f = (ab) => turn(A(["아이언헤드"], ab), D("라플레시아", "포자"), mv("아이언헤드"), IDLE, { rnd: R(0) }).astatus;
    return eq([f(OC), f("까칠한피부") !== null], [null, true]);
  });
  // ⑦ 모래바람 피해 면역(fix-27 회귀)
  guard("D3-fix68 7: 모래바람 vs 방진 — 피해 없음(회귀)", () => {
    const r = turn(A(["잠꼬대"]), D("잠만보", OC), IDLE, IDLE, { prep: (s) => { s.weather = "sandstorm"; s.weatherTurnsRemaining = 5; } });
    return eq(r.st.b.currentHp, r.st.b.maxHp);
  });
  // ⑧ 방어·대타와 겹칠 때 앞 단계 줄만 (R2)
  guard("D3-fix68 8: 방진 + 방어 / 풀 + 방어 — 방어로 막히고 가루 줄 없음", () => {
    const x = turn(A(["수면가루"]), D("잠만보", OC, ["방어"]), mv("수면가루"), mv("방어")), y = turn(A(["수면가루"]), D("라플레시아", "엽록소", ["방어"]), mv("수면가루"), mv("방어"));
    return eq([x.act.powderBlockedByAbilityName ?? null, x.act.powderBlockedMoveName ?? null, y.act.powderBlockedMoveName ?? null], [null, null, null]);
  });
  guard("D3-fix68 8': 방진 + 대타 / 풀 + 대타 — 가루 줄만·대타 실패 줄 없음·대타 HP 그대로", () => {
    const sub = (s) => { s.b.substituteHp = 30; };
    const x = turn(A(["수면가루"]), D("잠만보", OC), mv("수면가루"), IDLE, { prep: sub }), y = turn(A(["수면가루"]), D("라플레시아", "엽록소"), mv("수면가루"), IDLE, { prep: sub });
    return eq([x.act.powderBlockedByAbilityName, x.act.blockedBySubstituteMoveName ?? null, x.st.b.substituteHp, y.act.powderBlockedMoveName, y.act.blockedBySubstituteMoveName ?? null], [OC, null, 30, "수면가루", null]);
  });
  guard("D3-fix68 8'': 짓궂은마음 수면가루 → 악 + 방진 — 방진 줄(pranksterImmune 아님)", () => {
    const r = turn(mon("엘풍", ["수면가루"], "짓궂은마음", null, P0), D("블래키", OC), mv("수면가루"));
    return eq([r.act.blockedReason ?? null, r.act.powderBlockedByAbilityName ?? null], [null, OC]);
  });
  // ⑨ 로그 서버 렌더
  const lines = (r, aName, dName) => {
    const el = React.createElement(AML.ActionLines, { action: r.act, actorName: aName, defenderName: dName, headDamage: 0, headDamagePercent: 0 });
    return renderToStaticMarkup(el).replace(/<\/div>/g, "\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").split("\n").map((x) => x.trim()).filter(Boolean);
  };
  guard("D3-fix68 9: 로그 — 방진은 한 줄 / 풀 타입은 기존 풀타입 줄", () => {
    const x = lines(turn(A(["수면가루"]), D("잠만보", OC), mv("수면가루")), "한카리아스", "잠만보");
    const y = lines(turn(A(["수면가루"]), D("라플레시아", "엽록소"), mv("수면가루")), "한카리아스", "라플레시아");
    return eq([x.filter((t) => t.includes("방진")), x.some((t) => t.includes("풀타입이라") || t.includes("실패했다")), y.some((t) => t.includes("풀타입이라")), y.some((t) => t.includes("방진"))],
      [["잠만보의 방진! 가루 기술은 통하지 않는다!"], false, true, false]);
  });
  // ⑩ AI
  guard("D3-fix68 10: AI effectMoveFails — 방진 수면가루 막힘 / 틀깨기 사용자는 아님", () => {
    const mk = (uab) => battle([A(["수면가루"], uab), FILL()], [D("잠만보", OC), FILL()]);
    return eq([sm.effectMoveFails(mk("까칠한피부"), "a", data.getMove("수면가루")), sm.effectMoveFails(mk("틀깨기"), "a", data.getMove("수면가루"))], [true, false]);
  });
  // ⑪ 분노가루(자기 대상)는 가루 면역 대상이 아니다(R1)
  guard("D3-fix68 11: 분노가루 vs 방진 / 풀 — 가루 면역 줄 없음", () => {
    const x = turn(A(["분노가루"]), D("잠만보", OC), mv("분노가루")), y = turn(A(["분노가루"]), D("라플레시아", "엽록소"), mv("분노가루"));
    return eq([x.act.powderBlockedByAbilityName ?? null, x.act.powderBlockedMoveName ?? null, y.act.powderBlockedMoveName ?? null], [null, null, null]);
  });
}
