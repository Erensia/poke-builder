// 8.3 D3-fix-92 (E10-13·14 + 검수 R1~R11, D1=B) 하바네로엑기스·트릭룸·코트체인지 명중 키, 셸암즈 독 20% 추가 효과.
// 설계 `8.3-D3-fix92-하바네로셸암즈설계.md` §4. 기대값은 Showdown 실측.
import { readFileSync } from "node:fs";
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const Z = "잠꼬대";
  const M = (sp, ab, moves, item = null) => mon(sp, [...new Set([...moves, Z])], ab, item, P0);
  const SNOR = (ab, moves = [], item) => M("잠만보", ab, moves, item);
  // a가 aMoves를 차례로 쓰고 b는 잠꼬대(또는 지정). rnd 고정. 마지막 상태·a 행동 로그
  const play = (A, B, plan, rnd = 0.5, prep) => {
    let st = battle([A, SNOR("먹보")], [B, SNOR("먹보")]);
    prep?.(st);
    let act;
    for (const [a, b = Z] of plan) {
      const o = rt.runTurn(st, mv(a), mv(b), () => rnd);
      st = o.nextState;
      act = o.result.actions.find((x) => x.actor === "a");
    }
    return { st, act };
  };
  const SPICY = "하바네로엑기스";
  const spicy = (ab, n = 1, bMoves = [], rnd = 0.5) => play(M("한카리아스", "먹보", [SPICY]), SNOR(ab, bMoves), Array.from({ length: n }, () => [SPICY]), rnd).st;
  const psn = (f) => f.status?.condition ?? null;

  guard("D3-fix92 1: 하바네로엑기스 1회 — 상대 공격 +2·방어 −2", () => { const s = spicy("먹보"); return eq([s.b.stages.atk, s.b.stages.def], [2, -2]); });
  guard("D3-fix92 2: 8회 연속 — +2·+4·+6 포화", () => {
    const s = spicy("먹보", 8);
    return eq([s.b.stages.atk, s.b.stages.def], [6, -6]);
  });
  guard("D3-fix92 3: 필중 — 난수 0.999에서도 성공, 상대 회피 +6에서도 성공", () => {
    const hi = spicy("먹보", 1, [], 0.999);
    const ev = play(M("한카리아스", "먹보", [SPICY]), SNOR("먹보"), [[SPICY]], 0.999, (s) => { s.b.accuracyStages.evasion = 6; }).st;
    return eq([hi.b.stages.atk, ev.b.stages.atk], [2, 2]);
  });
  guard("D3-fix92 3b: 상대 방어(막기) — 막힌다", () => eq(play(M("한카리아스", "먹보", [SPICY]), SNOR("먹보", ["방어"]), [[SPICY, "방어"]]).st.b.stages.atk, 0));
  guard("D3-fix92 3c: 굴림 건너뛰는 경로(노가드) — 현행과 같다", () => { const s = play(M("한카리아스", "노가드", [SPICY]), SNOR("먹보"), [[SPICY]]).st; return eq([s.b.stages.atk, s.b.stages.def], [2, -2]); });
  guard("D3-fix92 4: 데이터 불변식 — 모든 기술이 accuracy 키를 가진다", () => {
    const all = JSON.parse(readFileSync(new URL("../../src/data/moves.json", import.meta.url), "utf8"));
    const miss = all.filter((m) => !("accuracy" in m)).map((m) => m.name);
    return eq(miss, []);
  });
  guard("D3-fix92 5: 셸암즈 데이터 — 독 20%·효과 문구", () => {
    const m = data.getMove("셸암즈");
    return eq([m.inflictsStatus, m.effect.includes("20% 확률로 상대를 독 상태로 만든다")], [[{ status: "poison", chance: 20 }], true]);
  });
  const shell = (sp, def, rnd, prep) => play(M(sp, "먹보", ["셸암즈"]), def, [["셸암즈"]], rnd, prep).st;
  guard("D3-fix92 6: 셸암즈 난수 0.1 / 0.9 — 물리(한카리아스)·특수(팬텀) 모두 독 / 없음", () =>
    eq(["한카리아스", "팬텀"].map((sp) => [psn(shell(sp, SNOR("먹보"), 0.1).b), psn(shell(sp, SNOR("먹보"), 0.9).b)]), [["poison", null], ["poison", null]]));
  guard("D3-fix92 7: 독 타입(아보크)은 독 없음·피해 그대로 / 강철은 무효·피해 0", () => {
    const ar = shell("한카리아스", M("아보크", "먹보", []), 0.1), mg = shell("한카리아스", M("메타그로스", "먹보", []), 0.1);
    return eq([psn(ar.b), ar.b.currentHp < ar.b.maxHp, psn(mg.b), mg.b.currentHp === mg.b.maxHp], [null, true, null, true]);
  });
  guard("D3-fix92 8: 불변 대조 — 독찌르기 30% 통과·실패", () => {
    const f = (r) => psn(play(M("한카리아스", "먹보", ["독찌르기"]), SNOR("먹보"), [["독찌르기"]], r).st.b);
    return eq([f(0.1), f(0.9)], ["poison", null]);
  });
  const field = (m) => play(M("한카리아스", "먹보", [m]), SNOR("먹보"), [[m]], 0.999, (s) => { s.b.accuracyStages.evasion = 6; }).st;
  guard("D3-fix92 9: 트릭룸 — 상대 회피 +6·난수 0.999에서도 성공", () => eq(field("트릭룸").trickRoomTurnsRemaining > 0, true));
  guard("D3-fix92 10: 코트체인지 — 상대 회피 +6·난수 0.999에서도 성공(데이터 필중)", () => eq(data.getMove("코트체인지").accuracy, null));
}
