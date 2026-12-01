// fix-69 검수 엔진 프로브(일회용) — pb 루트에서 실행
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sme = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const EOL = await server.ssrLoadModule("/src/components/turnLog/EndOfTurnLines.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const P0 = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mon = (id, moves, ab, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item, nature: null, points: P0 }, moves: moves.map((m) => data.getMove(m)) });
  const F = (id = "잠만보") => mon(id, ["잠꼬대"], "먹보");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const sw = (i) => ({ kind: "switch", toIndex: i });
  const name = (st, k) => data.getPokemon?.(st[k].slot.pokemonId)?.name ?? st[k].slot.pokemonId;
  const eol = (st, e) => renderToStaticMarkup(React.createElement(EOL.EndOfTurnLine, { entry: e, turnName: (k) => name(st, k) })).replace(/<[^>]+>/g, "").trim();
  const run = (id, A, B, plan, { prep, rnd = 0.5, pick = 1 } = {}) => {
    let st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
    const ann = (st.entryAnnouncements ?? []).filter((x) => /시드|허브/.test(x));
    prep?.(st);
    const out = ann.length ? ["시작: " + ann.join(" / ")] : [];
    for (const [ac, bc] of plan) {
      let o = rt.runTurn(st, typeof ac === "string" ? mv(ac) : ac, typeof bc === "string" ? mv(bc) : bc, () => rnd);
      while (o.awaitingSelfSwitch) o = rt.resumeTurn(o._ctx, Array.isArray(pick) ? pick.shift() : pick);
      st = o.nextState;
      const pk = o.result.endOfTurn.filter((e) => e.pickupItemName || e.harvestRestoredBerryName || e.berryHealItemName || e.whiteHerbItemName).map((e) => eol(st, e));
      out.push(`T${o.result.turnNumber}: ${pk.join(" / ") || "(턴 종료 줄 없음)"}`);
    }
    const f = (k) => `${name(st, k)} item=${st[k].currentItemId ?? "-"} hp=${st[k].currentHp}/${st[k].maxHp} last=${st[k].lastConsumedItemId ?? "-"} used=${st[k].usedItemThisTurn ?? "-"} def=${st[k].stages.def} st=${st[k].status.condition ?? "-"}`;
    console.log(`## ${id}\n  ${out.join("\n  ")}\n  => a ${f("a")} | b ${f("b")}`);
    return st;
  };
  const DED = (ab = "픽업", mvs = ["10만볼트"], item = null) => mon("데덴네", mvs, ab, item);
  const half = (k, f = 0.51) => (s) => { s[k].currentHp = Math.floor(s[k].maxHp * f); };
  run("E1 픽업 기본", [DED(), F()], [mon("잠만보", ["잠꼬대"], "먹보", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: half("b") });
  run("E1c 대조 정전기", [DED("정전기"), F()], [mon("잠만보", ["잠꼬대"], "먹보", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: half("b") });
  run("E2 이미 도구", [DED("픽업", ["10만볼트"], "먹다남은음식"), F()], [mon("잠만보", ["잠꼬대"], "먹보", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: half("b") });
  run("E3 즉시 섭취(데덴네 30%)", [DED(), F()], [mon("잠만보", ["잠꼬대"], "먹보", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: (s) => { half("b")(s); half("a", 0.3)(s); } });
  run("E4 탈출버튼 → 다음 턴 잠만보 복귀", [DED("픽업", ["10만볼트", "잠꼬대"]), F()], [mon("잠만보", ["잠꼬대"], "먹보", "탈출버튼"), F("한카리아스")], [["10만볼트", "잠꼬대"], ["잠꼬대", sw(0)]]);
  run("E5 풍선", [DED("픽업", ["매지컬샤인"]), F()], [mon("잠만보", ["잠꼬대"], "먹보", "풍선"), F()], [["매지컬샤인", "잠꼬대"]]);
  run("E6 하양허브(인파이트)", [DED("픽업", ["잠꼬대"]), F()], [mon("한카리아스", ["인파이트"], "까칠한피부", "하양허브"), F()], [["잠꼬대", "인파이트"]]);
  run("E7 내던지기(자뭉열매)", [DED("픽업", ["잠꼬대"]), F()], [mon("한카리아스", ["내던지기"], "까칠한피부", "자뭉열매"), F()], [["잠꼬대", "내던지기"]]);
  run("E8 레드카드 → 펌킨인", [DED(), mon("펌킨인", ["잠꼬대"], "픽업")], [mon("잠만보", ["잠꼬대"], "먹보", "레드카드"), F()], [["10만볼트", "잠꼬대"]]);
  run("E9 수확이 먼저(올리르바 스피드+6, 난수 0.4)", [DED(), F()], [mon("올리르바", ["잠꼬대"], "수확", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: (s) => { half("b")(s); s.b.stages.spe = 6; }, rnd: 0.4 });
  run("E9b 데덴네가 먼저(난수 0.4)", [DED(), F()], [mon("올리르바", ["잠꼬대"], "수확", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: half("b"), rnd: 0.4 });
  run("E10 배틀 시작 그래스시드 → 1턴 말", [DED("픽업", ["잠꼬대"]), F()], [mon("고릴타", ["잠꼬대"], "그래스메이커", "그래스시드"), F()], [["잠꼬대", "잠꼬대"], ["잠꼬대", "잠꼬대"]]);
  run("E11 열매 먹고 유턴 → 2턴 복귀", [DED("픽업", ["10만볼트", "잠꼬대"]), F()], [mon("잠만보", ["유턴", "잠꼬대"], "먹보", "자뭉열매"), F("한카리아스")], [["10만볼트", "유턴"], ["잠꼬대", sw(0)]], { prep: half("b", 0.6) });
  run("E12 픽업 둘(서로 빈손, b가 열매 먹음)", [DED(), F()], [mon("펌킨인", ["잠꼬대"], "픽업", "자뭉열매"), F()], [["10만볼트", "잠꼬대"]], { prep: half("b") });
  run("E4c 탈출버튼 → 2턴 한카리아스 유턴으로 잠만보 복귀(행동 중 등장)", [DED("픽업", ["10만볼트", "잠꼬대"]), F()], [mon("잠만보", ["잠꼬대"], "먹보", "탈출버튼"), mon("한카리아스", ["유턴"], "까칠한피부")], [["10만볼트", "잠꼬대"], ["잠꼬대", "유턴"]], { pick: [1, 0] });
  run("E14 리샘열매(화상 데덴네가 줍기)", [DED("픽업", ["볼부비부비"]), F()], [mon("잠만보", ["잠꼬대"], "먹보", "리샘열매"), F()], [["볼부비부비", "잠꼬대"]], { prep: (s) => { s.a.status = { condition: "burn" }; } });
  // AI 재활용 판정
  const st = run("E13 줍힌 뒤 상대 재활용 판정", [DED(), F()], [mon("잠만보", ["리사이클"], "먹보", "자뭉열매"), F()], [["10만볼트", "리사이클"].map((x, i) => i ? "잠꼬대" : x)], { prep: half("b") });
  console.log("  effectMoveFails(b 리사이클) =", sme.effectMoveFails(st, "b", data.getMove("리사이클")));
} finally { await server.close(); }
