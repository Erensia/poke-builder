// fix-60 검수 엔진 프로브(일회용) — 현행/임시 패치 공통
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = (o = {}) => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...o });
  const mon = (id, moves, ability = null, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts({ hp: 32, def: 32, spe: id === "쥬피썬더" ? 32 : 0 }) }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  function scene(label, { a = ["잠꼬대"], aId = "잠만보", aAb = "두꺼운지방", b = ["누르기", "잠꼬대"], bItem = null, prep, rnd = () => 0.5, aMove, bMove = b[0], pre = [] } = {}) {
    let st = battle([mon(aId, a, aAb), mon("잠만보", ["잠꼬대"])], [mon("잠만보", b, "두꺼운지방", bItem), mon("잠만보", ["잠꼬대"])]);
    for (const [x, y] of pre) { const o = rt.runTurn(st, mv(x), mv(y), () => 0.5); st = o.nextState ?? o.partialResult; }
    prep?.(st);
    const before = b.map((m) => `${m}:${st.b.remainingPp[m]}`).join(" ");
    const o = rt.runTurn(st, mv(aMove ?? a[0]), mv(bMove), rnd); const ns = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "b");
    console.log(`${label}: ${before} → ${b.map((m) => `${m}:${ns.b.remainingPp[m]}`).join(" ")} (${act?.blockedReason ?? "사용"}${act?.moveRestrictionKind ? "/" + act.moveRestrictionKind : ""}) 과사=${act?.leppaRestoredPpItemName ?? "-"} 프레셔=${act?.pressureExtraPpAbilityName ?? "-"} 도구=${ns.b.currentItemId ?? "-"}`);
  }
  const SLP = (st) => { st.b.status = { condition: "sleep", turnsElapsed: 1, sleepTurns: 3 }; };
  scene("G0 기준");
  scene("G1 잠듦", { prep: SLP });
  scene("G1b 잠듦→깨어남", { prep: (st) => { st.b.status = { condition: "sleep", turnsElapsed: 3, sleepTurns: 3 }; } });
  scene("G2 마비 행동불능", { prep: (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; }, rnd: () => 0 });
  scene("G4 혼란 자해", { prep: (st) => { st.b.volatile = { active: { confusion: { turnsRemaining: 3 } } }; }, rnd: () => 0 });
  scene("G6 반동 턴", { prep: (st) => { st.b.volatile = { active: { recharge: { turnsRemaining: 1 } } }; } });
  scene("G8 프레셔 + 정상", { aAb: "프레셔" });
  scene("G9 프레셔 + 잠듦", { aAb: "프레셔", prep: SLP });
  scene("U1 속이기 첫 턴 아님", { b: ["속이기", "잠꼬대"], prep: (st) => { st.b.hasActedSinceSwitchIn = true; } });
  scene("U2 아이언롤러 필드 없음", { b: ["아이언롤러", "잠꼬대"] });
  scene("U2+프레셔", { b: ["아이언롤러", "잠꼬대"], aAb: "프레셔" });
  scene("U8 여왕의위엄 + 전광석화", { b: ["전광석화", "잠꼬대"], aAb: "여왕의위엄" });
  scene("U9 사이코필드 + 전광석화", { b: ["전광석화", "잠꼬대"], prep: (st) => { st.field = "사이코필드"; st.fieldTurnsRemaining = 5; } });
  scene("U10 도발(같은 턴) → 칼춤", { aId: "쥬피썬더", a: ["도발"], b: ["칼춤", "잠꼬대"] });
  scene("U16 트집(같은 턴) → 같은 기술", { aId: "쥬피썬더", a: ["트집", "잠꼬대"], b: ["누르기", "잠꼬대"], pre: [["잠꼬대", "누르기"]] });
  scene("U17 앙코르(같은 턴, 다른 기술)", { aId: "쥬피썬더", a: ["앙코르", "잠꼬대"], b: ["누르기", "칼춤"], bMove: "칼춤", pre: [["잠꼬대", "누르기"]] });
  scene("L1 과사열매 PP1 + 잠듦", { bItem: "과사열매", prep: (st) => { SLP(st); st.b.remainingPp["누르기"] = 1; } });
  scene("L2 과사열매 PP1 + 정상", { bItem: "과사열매", prep: (st) => { st.b.remainingPp["누르기"] = 1; } });
  scene("L3 과사열매 PP1 + 아이언롤러 실패", { b: ["아이언롤러", "잠꼬대"], bItem: "과사열매", prep: (st) => { st.b.remainingPp["아이언롤러"] = 1; } });
} finally { await server.close(); }
