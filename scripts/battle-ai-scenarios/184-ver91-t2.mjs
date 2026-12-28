// 9.1 T2 토너먼트 로직 — 대진·판 결과·이탈·포기·사라진 샘플·저장본 검사(설계서 §7의 1~11)
export default async function ({ server, data, check, checkEq, guard, eq }) {
  const t = await server.ssrLoadModule("/src/lib/battleTournament.ts");
  const ms = await server.ssrLoadModule("/src/lib/mySamples.ts");
  const tiers = (await server.ssrLoadModule("/src/data/samplePartyTiers.json")).default;

  const samples = data.SAMPLE_PARTIES;
  const ids = samples.map((p) => p.id);
  const party = samples[0].slots;
  const E = t.EMPTY_TOURNAMENT;
  const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const start = (seed = 1, save = E) => t.startRun(save, party, samples, rng(seed));
  const game = (save, winner) => t.finishGame(t.beginGame(save), winner);
  const w0 = start();
  const w1 = game(w0, "a");
  const w2 = game(w1, "a");
  const w3 = game(w2, "a");

  const runs = Array.from({ length: 2000 }, (_, i) => start(i * 97 + 1).run);
  check(
    "T2-1 상대 7개가 서로 다르고 자리별 등급이 같다",
    runs.every((r) => new Set(r.opponents).size === 7 && r.opponents.map((id) => tiers[id]).join() === "중,상,중,최상,중,상,상"),
  );
  check(
    "T2-2 시드마다 다르고 같은 시드는 같다, 입력 그대로",
    new Set(runs.map((r) => r.opponents.join())).size > 1900 &&
      eq(start(5), start(5)) === true &&
      samples.map((p) => p.id).join() === ids.join() &&
      E.run === null &&
      E.entries === 0,
  );

  const rejected = (p) => t.startRun(E, p, samples) === E;
  check(
    "T2-3 시작: 도전 +1, 5마리·기술 없음·진행 중이면 그대로, 기본 샘플은 모두 사본 통과",
    w0.entries === 1 &&
      rejected([...party.slice(0, 5), null]) &&
      rejected([...party.slice(0, 5), { ...party[5], moves: [null, null, null, null] }]) &&
      start(2, w0) === w0 &&
      samples.every((p) => p.slots.every((x) => ms.cleanSlot(x))),
  );

  const seatOf = (save) => (t.opponentIdOf(save.run) === null ? null : save.run.opponents.indexOf(t.opponentIdOf(save.run)) + 1);
  checkEq("T2-4 상대 자리 1→2→4→없음, 우승 +1, AI 단계", [[w0, w1, w2, w3].map(seatOf), w3.titles, t.AI_LEVELS], [[1, 2, 4, null], 1, [2, 4, 7]]);

  const ends = (save) => {
    const b = t.bracketOf(save.run);
    return [b[3][0], b[2].find((seat) => seat !== b[3][0])];
  };
  checkEq("T2-5 우승·준우승(8강·준결승·결승 탈락, 우승)", [game(w0, "b"), game(w1, "b"), game(w2, "b"), w3].map(ends), [[4, 2], [4, 2], [4, 0], [0, 4]]);
  checkEq(
    "T2-6 치르지 않은 라운드는 null",
    [w0, w1, w2, w3].map((save) => t.bracketOf(save.run).slice(1)),
    [[null, null, null], [[0, 2, 4, 6], null, null], [[0, 2, 4, 6], [0, 4], null], [[0, 2, 4, 6], [0, 4], [0]]],
  );
  check("T2-7 무승부는 탈락, 판이 없으면 결과 무시", game(w0, "draw").run.lost && t.finishGame(w0, "a") === w0);

  const left = t.settleAbandonedTournament(t.beginGame(w1));
  check("T2-8 이탈 정산은 탈락·한 번만", left.run.lost && t.settleAbandonedTournament(left) === left && t.settleAbandonedTournament(w1) === w1);
  const playing = t.beginGame(w1);
  check("T2-9 포기는 판 사이만", t.forfeit(w1).run.lost && t.forfeit(playing) === playing && t.forfeit(w3) === w3 && t.forfeit(left) === left);

  const without = (save) => ids.filter((id) => id !== save.run.opponents[6]);
  const broken = [{ ...party[0], pokemonId: "없는포켓몬" }, {}, null, { pokemonId: party[0].pokemonId }];
  const dropped = { entries: 0, titles: 0, run: null };
  guard("T2-10 사라진 샘플·깨진 사본(진행 중이면 도전 -1, 끝났으면 유지)", () =>
    eq(
      [
        t.dropUnusable(w1, without(w1)),
        t.dropUnusable(w3, without(w3)),
        ...broken.map((slot) => t.dropUnusable({ ...w1, run: { ...w1.run, party: [slot, ...party.slice(1)] } }, ids)),
        t.dropUnusable({ ...w1, entries: 0 }, without(w1)).entries,
        t.dropUnusable(w1, ids) === w1,
      ],
      [dropped, { entries: 1, titles: 1, run: null }, ...broken.map(() => dropped), 0, true],
    ),
  );

  const bad = (patch) => t.isTournamentSave({ ...w1, run: { ...w1.run, ...patch } });
  check(
    "T2-11 저장본 검사: 정상·손상·맞지 않는 상태",
    [E, w1, w3, left, playing].every(t.isTournamentSave) &&
      ![
        { opponents: ids.slice(0, 6) },
        { wins: 4 },
        { wins: -1 },
        { party: party.slice(0, 5) },
        { lost: true, playing: true },
        { wins: 3, lost: true },
        { wins: 3, playing: true },
      ].some(bad) &&
      ![null, {}, { ...E, entries: -1 }, { ...E, titles: -1 }, { ...E, run: undefined }].some(t.isTournamentSave),
  );
}
