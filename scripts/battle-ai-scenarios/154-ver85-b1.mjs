// 8.5 B1 — M-D 레귤레이션 기술 값. 설계 `8.5-B1-기술값설계.md` §3.
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const act = (id) => ({ kind: "move", move: data.getMove(id) });
  const turn = (move, roll) =>
    rt.runTurn(battle([mon("한카리아스", [move])], [mon("하마돈", ["칼춤"])]), act(move), act("칼춤"), () => roll);

  // 명중 100은 필중(null)이 아니라 숫자다
  for (const [id, accuracy] of [["싫은소리", 100], ["스톤샤워", 95], ["강철날개", 100], ["금속음", 100], ["얼음숨결", 100]])
    check(`8.5 B1 1: ${id} 명중 ${accuracy}`, data.getMove(id).accuracy === accuracy, String(data.getMove(id).accuracy));
  const chance = data.getMove("스톤샤워").inflictsVolatile.find((v) => v.volatile === "flinch")?.chance;
  check("8.5 B1 1: 스톤샤워 풀죽음 20%", chance === 20, String(chance));

  const flinched = (roll) => turn("스톤샤워", roll).result.actions.some((x) => x.actor === "b" && x.blockedReason === "flinch");
  check("8.5 B1 2: 스톤샤워 굴림 0.19 — 풀죽어 행동이 막힌다", flinched(0.19));
  check("8.5 B1 2: 스톤샤워 굴림 0.20 — 풀죽지 않는다", !flinched(0.2));
  check("8.5 B1 2: 스톤샤워 굴림 0.25 — 풀죽지 않는다", !flinched(0.25));

  const sw = turn("강철날개", 0.95).nextState.b;
  check("8.5 B1 3: 강철날개 굴림 0.95 — 명중", sw.currentHp < sw.maxHp, `${sw.currentHp}/${sw.maxHp}`);
}
