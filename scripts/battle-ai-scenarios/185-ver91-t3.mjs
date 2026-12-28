// 9.1 T3 토너먼트 화면 — 시작이 막힌 이유·대진표 표시 순서(설계서 §8의 1~3)
export default async function ({ server, data, check, checkEq }) {
  const t = await server.ssrLoadModule("/src/lib/battleTournament.ts");
  const samples = data.SAMPLE_PARTIES;
  const party = samples[0].slots;
  const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const start = (seed) => t.startRun(t.EMPTY_TOURNAMENT, party, samples, rng(seed)).run;

  const reasons = [
    [...party.slice(0, 5), null],
    [...party.slice(0, 5), {}],
    [...party.slice(0, 5), { ...party[5], moves: [null, null, null, null] }],
  ].map(t.entryProblem);
  check(
    "T3-1 시작이 막힌 이유 3가지가 다르고 정상 파티는 null, canEnter와 같다",
    new Set(reasons).size === 3 && reasons.every((r) => typeof r === "string") && t.entryProblem(party) === null && t.canEnter(party),
  );

  // 승수·탈락 모든 상태에서 라운드마다 짝 구성이 같고 내 구역(없으면 나를 이긴 상대)이 맨 앞
  const pairs = (seats) => seats && Array.from({ length: Math.ceil(seats.length / 2) }, (_, i) => seats.slice(2 * i, 2 * i + 2).sort().join("-")).sort().join();
  const states = [0, 1, 2, 3].flatMap((wins) => (wins === 3 ? [{ wins, lost: false }] : [{ wins, lost: false }, { wins, lost: true }]));
  let broken = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const run = start(seed * 97);
    for (const state of states) {
      const r = { ...run, ...state };
      const shown = t.displayBracket(r);
      t.bracketOf(r).forEach((seats, i) => {
        if (pairs(seats) !== pairs(shown[i]) || (seats && shown[i][0] !== seats[0])) broken++;
      });
    }
  }
  checkEq("T3-2 표시 순서를 바꿔도 짝이 같고 내 구역이 맨 위", broken, 0);

  const runs = Array.from({ length: 2000 }, (_, i) => start(i * 97 + 1));
  const orders = runs.map((r) => t.displayBracket(r)[0]);
  const at = (o, seat) => o.indexOf(seat);
  const flips = [
    (o) => at(o, 3) < at(o, 2),
    (o) => at(o, 5) < at(o, 4),
    (o) => at(o, 7) < at(o, 6),
    (o) => at(o, 6) < at(o, 4),
  ].map((f) => orders.filter(f).length / orders.length);
  check(
    `T3-3 같은 run은 같은 순서, 뒤집는 4곳이 40~60% (${flips.map((f) => Math.round(f * 100)).join("/")})`,
    String(t.displayBracket(runs[0])) === String(t.displayBracket(runs[0])) && flips.every((f) => f > 0.4 && f < 0.6),
  );
}
