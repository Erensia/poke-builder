// fix-63 검수 엔진 프로브(일회용) — 현행/임시 패치 공통. poke-builder 루트에서: node <이 파일>
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = (o = {}) => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...o });
  const mon = (id, moves, ability = null, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const MAX = () => 0.999; // 명중·최대 난수·급소 없음
  let st;
  function turn(label, aChoice, bChoice, rnd = MAX) {
    const hp0 = st.b.currentHp, pp0 = st.a.remainingPp["전광쌍격"];
    const o = rt.runTurn(st, aChoice, bChoice, rnd); st = o.nextState ?? o.partialResult;
    const act = o.result.actions?.find((x) => x.actor === "a");
    console.log(`${label.padEnd(28)} | ${(act?.blockedReason ?? (act?.hit === false ? "빗나감" : "사용")).padEnd(14)} 피해 ${String(act?.damage ?? 0).padStart(3)} 상성 ${act?.typeEffectiveness ?? "-"} 자속 ${act?.stabMultiplier ?? "-"} lost ${act?.lostTypeAfterUse ?? "-"} | a 타입 [${st.a.types}] 상태 ${st.a.status.condition ?? "-"} PP ${pp0}→${st.a.remainingPp["전광쌍격"]} b HP ${hp0}→${st.b.currentHp} 흡수 ${act?.abilityAbsorbAbilityName ?? "-"}`);
    return act;
  }
  const DS = mv("전광쌍격"), SP = mv("잠꼬대");
  const PAW = (ab = "축전", moves = ["전광쌍격", "잠꼬대"]) => mon("빠르모트", moves, ab);
  const SNOR = (moves = ["잠꼬대"], ab = "두꺼운지방", id = "잠만보") => mon(id, moves, ab);
  const FILL = mon("잠만보", ["잠꼬대"]);
  const go = (a, b, prep) => { st = battle([a, FILL], [b, FILL]); prep?.(st); };
  console.log("## A 재현");
  go(PAW(), SNOR()); turn("A1 명중", DS, SP); turn("A7 둘째 사용", DS, SP);
  go(PAW("철주먹"), SNOR()); turn("A1b 철주먹", DS, SP);
  go(PAW(), SNOR(), (s) => { s.a.accuracyStages = { accuracy: -6, evasion: 0 }; }); turn("A2 빗나감(명중 -6, 난수 .999)", DS, SP);
  go(PAW(), SNOR(["잠꼬대"], "까칠한피부", "한카리아스")); turn("A3 땅 무효", DS, SP);
  go(PAW(), SNOR(["방어"])); turn("A4 방어", DS, mv("방어"));
  go(PAW(), SNOR(), (s) => { s.b.substituteHp = 50; }); turn("A5 대타", DS, SP);
  console.log("## B 추가");
  go(PAW(), SNOR(["잠꼬대"], "축전", "쥬피썬더")); turn("B3 축전(쥬피썬더)", DS, SP);
  go(PAW(), SNOR(["잠꼬대"], "피뢰침", "라이츄")); turn("B3 피뢰침(라이츄)", DS, SP);
  go(PAW(), SNOR(["잠꼬대"], "전기엔진", "에몽가")); turn("B3 전기엔진(에몽가)", DS, SP);
  go(PAW(), SNOR(["잠꼬대"], "정전기", "피카츄")); turn("B7 정전기(난수 .999=미발동)", DS, SP);
  go(PAW(), SNOR(["잠꼬대"], "정전기", "피카츄")); turn("B7 정전기(난수 0=발동)", DS, SP, () => 0);
  go(PAW(), SNOR(), (s) => { s.b.currentHp = 1; }); turn("B2a 일격 기절", DS, SP);
  go(PAW(), SNOR()); turn("B5 명중", DS, SP); turn("B5 교체", { kind: "switch", toIndex: 1 }, SP); turn("B5 복귀", { kind: "switch", toIndex: 0 }, SP); turn("B5 복귀 후 사용", DS, SP);
  console.log("## B1 프레셔 + 실패");
  go(PAW(), SNOR(["잠꼬대"], "프레셔", "아머까오"), (s) => { s.b.maxHp = 999; s.b.currentHp = 999; }); turn("B1p 프레셔 1회", DS, SP); turn("B1p 프레셔 2회(실패)", DS, SP);
} finally { await server.close(); }
