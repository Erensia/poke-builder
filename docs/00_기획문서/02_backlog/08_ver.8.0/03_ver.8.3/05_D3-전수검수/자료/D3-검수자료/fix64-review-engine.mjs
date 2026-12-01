// fix-64 검수 엔진 프로브(일회용) — 현행/임시 패치 공통. poke-builder 루트에서: node <이 파일> [audit]
import { createServer } from "/home/claude/erensia/poke-builder/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const fe = await server.ssrLoadModule("/src/lib/fieldEffects.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (id, moves, ability = null, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");
  const ST = mv("잠꼬대");
  const R = (v) => () => v;
  function turn(label, A, B, aC, bC, { rnd = R(0.5), prep } = {}) {
    let st = battle([A, FILL], [B, FILL]); prep?.(st);
    const o = rt.runTurn(st, aC, bC, rnd); st = o.nextState ?? o.partialResult;
    const act = o.result.actions?.find((x) => x.actor === "a");
    const flags = ["blockedReason", "pranksterBlockedMoveName", "powderBlockedMoveName", "blockedBySubstituteMoveName", "blockedByProtectMoveName", "bouncedMoveName", "sleepTalkCalledMoveName", "copycatCalledMoveName", "statusBlocked", "curseSetFailed"]
      .filter((k) => act?.[k] !== undefined && act?.[k] !== false).map((k) => `${k}=${act[k]}`).join(" ");
    console.log(`${label.padEnd(30)} | hit ${act?.hit} 피해 ${act?.damage ?? 0} 상성 ${act?.typeEffectiveness} ${flags} | a HP ${st.a.currentHp}/${st.a.maxHp} ${st.a.status.condition ?? "-"} | b ${st.b.slot.pokemonId} HP ${st.b.currentHp}/${st.b.maxHp} ${st.b.status.condition ?? "-"} vol[${Object.keys(st.b.volatile?.active ?? {})}] hazA ${JSON.stringify(st.sideA.hazards)}`);
    return { st, act };
  }
  const W = (moves, ab = "짓궂은마음") => mon("엘풍", moves, ab);
  const LP = (moves = ["잠꼬대"], ab = "유연") => mon("레파르다스", moves, ab);
  const SN = (moves = ["잠꼬대"]) => mon("잠만보", moves, "두꺼운지방");
  const slp = (s) => { s.a.status = { condition: "sleep", sleepTurnsRemaining: 3 }; };
  if (process.argv[2] !== "audit") {
    console.log("## 설계서 §1·§4");
    turn("① 도깨비불→레파르다스", W(["도깨비불"]), LP(), mv("도깨비불"), ST);
    turn("② 엽록소 도깨비불→레파르다스", W(["도깨비불"], "엽록소"), LP(), mv("도깨비불"), ST);
    turn("③ 도깨비불→잠만보", W(["도깨비불"]), SN(), mv("도깨비불"), ST);
    turn("④ 레파르다스 도깨비불→에브이", LP(["도깨비불"], "짓궂은마음"), mon("에브이", ["잠꼬대"], "매직미러"), mv("도깨비불"), ST);
    turn("⑤ 씨뿌리기→레파르다스", W(["씨뿌리기"]), LP(), mv("씨뿌리기"), ST);
    turn("⑤ 대타출동(자기)", W(["대타출동"]), LP(), mv("대타출동"), ST);
    turn("⑤ 압정뿌리기", W(["압정뿌리기"]), LP(), mv("압정뿌리기"), ST);
    turn("⑥ 방어 레파르다스", W(["도깨비불"]), LP(["방어"]), mv("도깨비불"), mv("방어"));
    turn("⑦ 대타 레파르다스", W(["도깨비불"]), LP(), mv("도깨비불"), ST, { prep: (s) => { s.b.substituteHp = 30; } });
    console.log("## 추가");
    turn("명중 실패 난수 .95 씨뿌리기(90)→악", W(["씨뿌리기"]), LP(), mv("씨뿌리기"), ST, { rnd: R(0.95) });
    turn("명중 실패 난수 .95 도깨비불(85)→악", W(["도깨비불"]), LP(), mv("도깨비불"), ST, { rnd: R(0.95) });
    turn("도깨비불→메가앱솔(악·매직미러)", W(["도깨비불"]), mon("앱솔", ["잠꼬대"], "매직미러"), mv("도깨비불"), ST, { prep: (s) => { s.b.types = ["악"]; } });
    turn("오롱털 도깨비불→메가앱솔", mon("오롱털", ["도깨비불"], "짓궂은마음"), mon("앱솔", ["잠꼬대"], "매직미러"), mv("도깨비불"), ST, { prep: (s) => { s.b.types = ["악"]; } });
    turn("전기자석파→악비아르(땅·악)", W(["전기자석파"]), mon("악비아르", ["잠꼬대"], "위협"), mv("전기자석파"), ST);
    turn("잠꼬대→문포스→레파르다스", W(["잠꼬대", "문포스"]), LP(), mv("잠꼬대"), ST, { prep: slp });
    turn("잠꼬대→문포스→잠만보", W(["잠꼬대", "문포스"]), SN(), mv("잠꼬대"), ST, { prep: slp });
    turn("잠꼬대→도깨비불→레파르다스", W(["잠꼬대", "도깨비불"]), LP(), mv("잠꼬대"), ST, { prep: slp });
    turn("메가다크펫 저주→레파르다스", mon("다크펫", ["저주"], "짓궂은마음"), LP(), mv("저주"), ST);
    turn("메가다크펫 저주→잠만보", mon("다크펫", ["저주"], "짓궂은마음"), SN(), mv("저주"), ST);
    turn("안개제거→레파르다스(a측 압정)", W(["안개제거"]), LP(), mv("안개제거"), ST, { prep: (s) => { s.sideA.hazards = { ...s.sideA.hazards, spikesLayers: 1 }; } });
    turn("깜까미 순서미루기→레파르다스", mon("깜까미", ["순서미루기"], "짓궂은마음"), LP(), mv("순서미루기"), ST);
    turn("깜까미 순서미루기→잠만보", mon("깜까미", ["순서미루기"], "짓궂은마음"), SN(), mv("순서미루기"), ST);
  } else {
    // 전수 감사: 대상 집합(noTargetApplies와 같은 확장 집합)의 변화기를 짓궂은마음 엘풍이 레파르다스에게 쓴다. 기준(잠꼬대 실패)과 상태가 다르면 새어 나간 것.
    const strip = (st) => { const s = structuredClone(st); for (const f of [s.a, s.b]) { delete f.remainingPp; delete f.lastMoveId; delete f.lastMoveUsedId; delete f.movesUsedThisBattle; delete f.lastUsedMoveId; delete f.consecutiveProtects; delete f.choiceLockedMoveId; delete f.lastMoveFailed; delete f.statStagesAtTurnStart; delete f.actedThisTurn; delete f.movedThisTurn; } delete s.lastMoveUsedId; delete s.turnLog; delete s.log; return s; };
    const diff = (x, y, p = "") => { if (JSON.stringify(x) === JSON.stringify(y)) return []; if (typeof x !== "object" || typeof y !== "object" || !x || !y) return [p]; return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => diff(x[k], y[k], p + "." + k)); };
    const base = (() => { let st = battle([W(["잠꼬대"]), FILL], [LP(), FILL]); const o = rt.runTurn(st, ST, ST, R(0.5)); return strip(o.nextState ?? o.partialResult); })();
    const moves = (await import("/home/claude/erensia/poke-builder/src/data/moves.json", { with: { type: "json" } })).default;
    const leaks = [];
    for (const m of moves) {
      if (m.category !== "status") continue;
      const inSet = fe.needsLivingTarget(m) || m.inflictsVolatile?.some((v) => v.volatile === "lockOn") || m.octolock;
      if (!inSet) continue;
      let st = battle([W([m.id]), FILL], [LP(), FILL]);
      const o = rt.runTurn(st, mv(m.id), ST, R(0.5)); st = o.nextState ?? o.partialResult;
      const d = diff(strip(st), base).filter((k) => !/(\.slot\.moves|usedMoveIds|lastTurnMoveFailed|^\.side[AB]\.party)/.test(k));
      if (d.length) leaks.push(`${m.id}: ${d.slice(0, 4).join(" ")}`);
    }
    console.log("상태가 바뀐 기술", leaks.length); for (const l of leaks) console.log("  " + l);
  }
} finally { await server.close(); }
