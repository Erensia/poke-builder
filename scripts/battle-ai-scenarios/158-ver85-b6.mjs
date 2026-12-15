// 8.5 B6 반짝가루: 도구가 없었으면 맞았을 빗나감에만 도구 이름을 남기고, 로그에 "○○의 반짝가루!" 줄을 먼저 보인다.
// Showdown에는 이 표시가 없다 — 근거는 M-D 레귤레이션 이력과 사용자 결정(설계 D1-A).
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const act = (m) => ({ kind: "move", move: data.getMove(m) });
  const B = "반짝가루";
  // r = 모든 난수. 반환 = [명중?, 남긴 도구 이름], lines = a 행동의 로그 줄
  const turn = (move, r, { item = B, evasion = 0 } = {}) => {
    const st = battle([mon("한카리아스", [move, "칼춤"])], [mon("잠만보", ["칼춤"], null, item)]);
    st.b.accuracyStages.evasion = evasion;
    const a = rt.runTurn(st, act(move), act("칼춤"), () => r).result.actions.find((x) => x.actor === "a");
    return a;
  };
  const run = (...args) => {
    const a = turn(...args);
    return [a.hit, a.dodgedByItemName ?? null];
  };
  const M80 = data.MOVES.find((m) => m.accuracy === 80 && m.category === "physical" && !m.minHits && !m.chargeHideType && m.type !== "고스트").name;
  eq("8.5 B6 1: 명중 100 — 0.95·0.90은 반짝가루로 빗나감, 0.89는 명중", [run("지진", 0.95), run("지진", 0.9), run("지진", 0.89)], [[false, B], [false, B], [true, null]]);
  eq("8.5 B6 2: 맞으면 값 없음", run("지진", 0.5), [true, null]);
  eq(`8.5 B6 3: 명중 80(${M80}) — 0.79는 반짝가루, 0.80은 원래 빗나감`, [run(M80, 0.79), run(M80, 0.8)], [[false, B], [false, null]]);
  eq("8.5 B6 4: 도구 없는 상대의 빗나감", run(M80, 0.95, { item: null }), [false, null]);
  eq("8.5 B6 5: 회피 +1까지 반영해 다시 계산한다", [run("지진", 0.95, { evasion: 1 }), run("지진", 0.7, { evasion: 1 })], [[false, null], [false, B]]);
  eq("8.5 B6 6: 일격기는 보정을 받지 않는다", run("뿔드릴", 0.95), [false, null]);
  const lines = renderToStaticMarkup(React.createElement(AML.ActionLines, { action: turn("지진", 0.95), actorName: "한카리아스", defenderName: "잠만보", headDamage: 0, headDamagePercent: 0 }))
    .replace(/<\/div>/g, "\n").replace(/<[^>]+>/g, "").split("\n").filter(Boolean);
  eq("8.5 B6 7: 로그 줄 순서", lines, ["한카리아스의 지진 — !", "잠만보의 반짝가루!", "잠만보는 맞지 않았다!"]);
}
