// 8.4 H1 — 고를 수 없는 기술: 회복봉인·지옥찌르기·구애 잠금이 화면 선택 규칙에도 걸린다.
// 설계 `8.4-H1-선택불가기술버튼설계.md` §4.
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const rules = await server.ssrLoadModule("/src/components/battleLog/battleRules.ts");
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const LAX = (moves, item = null) => mon("잠만보", moves, "두꺼운지방", item, pts());
  const game = (aMoves, bMoves, item = null) => {
    const a = [LAX(aMoves, item)], b = [LAX(bMoves)];
    const st = battle(a, b);
    const view = (state, side) => {
      const r = rules.battleRules(state, { a: a.map((m) => m.slot), b: b.map((m) => m.slot) });
      return { ids: r.selectableMoveIds(side), struggling: r.isStruggling(side), message: (id) => r.moveRestrictionMessage(side, id) };
    };
    return { st, view };
  };
  const block = (st, side, volatile) => { st[side].volatile.active[volatile] = { turnsRemaining: 2 }; };

  let g = game(["잠자기", "기가드레인", "칼춤"], ["칼춤"]);
  block(g.st, "a", "healBlock");
  let v = g.view(g.st, "a");
  eq("8.4 H1 1: 회복봉인 — 회복·흡수 기술 제외, 이유 문구", [v.ids, v.message("기가드레인")?.includes("회복봉인"), v.struggling], [["칼춤"], true, false]);

  g = game(["하이퍼보이스", "칼춤"], ["칼춤"]);
  block(g.st, "a", "throatChop");
  v = g.view(g.st, "a");
  eq("8.4 H1 2: 지옥찌르기 — 소리 기술 제외, 이유 문구", [v.ids, v.message("하이퍼보이스")?.includes("소리 봉인")], [["칼춤"], true]);

  g = game(["잠자기", "기가드레인"], ["칼춤"]);
  block(g.st, "a", "healBlock");
  v = g.view(g.st, "a");
  eq("8.4 H1 3: 남은 기술이 전부 회복이면 발버둥", [v.ids, v.struggling], [[], true]);

  g = game(["누르기", "칼춤"], ["칼춤"], "구애스카프");
  const move = (id) => ({ kind: "move", move: data.getMove(id) });
  const after = rt.runTurn(g.st, move("누르기"), move("칼춤"), () => 0.999).nextState;
  v = g.view(after, "a");
  eq("8.4 H1 4: 구애 잠금 — 잠긴 기술만, 나머지는 구애 문구", [v.ids, v.message("칼춤")?.includes("구애스카프"), v.message("누르기")], [["누르기"], true, null]);
  after.a.remainingPp["누르기"] = 0;
  eq("8.4 H1 4b: 잠긴 기술의 PP가 0이면 발버둥", g.view(after, "a").struggling, true);

  g = game(["잠자기", "기가드레인", "하이퍼보이스", "칼춤"], ["칼춤"]);
  v = g.view(g.st, "a");
  eq("8.4 H1 5: 제한이 없으면 문구 없이 4개 모두", [v.ids.length, v.message("잠자기"), v.message("하이퍼보이스")], [4, null, null]);

  g = game(["칼춤"], ["잠자기", "기가드레인"]);
  block(g.st, "b", "healBlock");
  v = g.view(g.st, "b");
  eq("8.4 H1 6: AI 편(B)도 같은 발버둥 판정", [v.struggling, v.ids], [true, []]);
}
