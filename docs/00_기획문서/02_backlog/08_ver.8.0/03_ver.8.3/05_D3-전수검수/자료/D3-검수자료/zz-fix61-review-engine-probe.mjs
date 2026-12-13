// fix-61 검수 엔진 프로브(일회용) — 현행/임시 패치 공통. poke-builder 루트에서: node <이 파일>
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = (o = {}) => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...o });
  const mon = (id, moves, ability = null, item = null) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts({ hp: 32, def: 32 }) }, moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  function scene(label, { a = ["잠꼬대"], aAb = "두꺼운지방", bId = "잠만보", bAb = "두꺼운지방", b, prep, rnd = () => 0.5 }) {
    let st = battle([mon("잠만보", a, aAb), mon("잠만보", ["잠꼬대"])], [mon(bId, b, bAb), mon("잠만보", ["잠꼬대"])]);
    prep?.(st);
    const B0 = st.b; const m = b[0];
    const pp0 = B0.remainingPp[m], s0 = B0.status.turnsElapsed, c0 = B0.volatile.active.confusion?.turnsRemaining;
    const o = rt.runTurn(st, mv(a[0]), mv(m), rnd); const ns = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "b");
    console.log(`${label.padEnd(30)} | ${(act?.blockedReason ?? "사용").padEnd(20)} 잠듦 ${s0 ?? "-"}→${ns.b.status.turnsElapsed ?? "-"} 혼란 ${c0 ?? "-"}→${ns.b.volatile.active.confusion?.turnsRemaining ?? "-"} PP ${pp0}→${ns.b.remainingPp[m]} 폼변화 ${act?.stanceChange?.to ?? "-"} 행동함 ${ns.b.hasActedSinceSwitchIn}`);
  }
  const SLP = (st) => { st.b.status = { condition: "sleep", turnsElapsed: 1, sleepTurns: 3 }; };
  const PAR = (st) => { st.b.status = { condition: "paralysis", turnsElapsed: 1 }; };
  const CONF = (st) => { st.b.volatile = { active: { ...st.b.volatile.active, confusion: { turnsRemaining: 3 } } }; };
  const G = [
    ["아이언롤러", {}], ["오로라베일", {}], ["비장의무기", {}], ["토해내기", {}], ["폴터가이스트", {}], ["기습", {}], ["기선제압", { a: ["누르기"] }],
    ["배수의진", { prep: (st) => { st.b.volatile = { active: { noRetreat: { turnsRemaining: 99 } } }; } }],
    ["비축하기", { prep: (st) => { st.b.stockpileCount = 3; } }],
    ["대폭발", { aAb: "습기" }],
  ];
  console.log("## ① 잠듦 + 게이트 / ② 깨어 있음");
  for (const [m, o] of G) scene(`①${m} 잠듦`, { ...o, b: [m, "잠꼬대"], prep: (st) => { o.prep?.(st); SLP(st); } });
  for (const [m, o] of G) scene(`②${m} 깸`, { ...o, b: [m, "잠꼬대"] });
  console.log("## ③④ 마비·혼란");
  scene("③ 마비(난수0) 아이언롤러", { b: ["아이언롤러", "잠꼬대"], prep: PAR, rnd: () => 0 });
  scene("③ 마비(난수0.5) 아이언롤러", { b: ["아이언롤러", "잠꼬대"], prep: PAR });
  scene("④ 혼란(0.5) 아이언롤러", { b: ["아이언롤러", "잠꼬대"], prep: CONF });
  console.log("## ⑤ 속이기");
  scene("⑤ 속이기 행동함+잠듦", { b: ["속이기", "잠꼬대"], prep: (st) => { st.b.hasActedSinceSwitchIn = true; SLP(st); } });
  scene("⑤' 속이기 행동함+깸", { b: ["속이기", "잠꼬대"], prep: (st) => { st.b.hasActedSinceSwitchIn = true; } });
  console.log("## ⑥ 킬가르도");
  scene("⑥ 킬가르도 폴터가이스트", { bId: "킬가르도", bAb: "배틀스위치", b: ["폴터가이스트", "잠꼬대"] });
  scene("⑥' 킬가르도 잠듦 폴터가이스트", { bId: "킬가르도", bAb: "배틀스위치", b: ["폴터가이스트", "잠꼬대"], prep: SLP });
  scene("N2 킬가르도 야습+여왕의위엄", { bId: "킬가르도", bAb: "배틀스위치", b: ["야습", "잠꼬대"], aAb: "여왕의위엄" });
  scene("N2 킬가르도 야습+사이코필드", { bId: "킬가르도", bAb: "배틀스위치", b: ["야습", "잠꼬대"], prep: (st) => { st.field = "사이코필드"; st.fieldTurnsRemaining = 5; } });
  console.log("## R1 사이코필드 + 게이트 선제기 (Showdown: -fail)");
  const PF = (st) => { st.field = "사이코필드"; st.fieldTurnsRemaining = 5; };
  scene("R1 사이코필드+기습(상대 변화기)", { b: ["기습", "잠꼬대"], prep: PF });
  scene("R1 사이코필드+기선제압(상대 비선제)", { a: ["누르기"], b: ["기선제압", "잠꼬대"], prep: PF });
  scene("R1 여왕의위엄+기습(상대 변화기)", { aAb: "여왕의위엄", b: ["기습", "잠꼬대"] });
  console.log("## N1 코골기·잠꼬대(깸) + 혼란·마비");
  scene("N1 코골기 깸+혼란(0.5)", { b: ["코골기", "잠꼬대"], prep: CONF });
  scene("N1 코골기 깸+마비(0)", { b: ["코골기", "잠꼬대"], prep: PAR, rnd: () => 0 });
  scene("N1 코골기 이번턴 깸+혼란", { b: ["코골기", "잠꼬대"], prep: (st) => { st.b.status = { condition: "sleep", turnsElapsed: 3, sleepTurns: 3 }; CONF(st); } });
  scene("N1 잠꼬대 깸+혼란(0.5)", { b: ["잠꼬대", "코골기"], prep: CONF });
  scene("N1 코골기 잠듦(정상)", { b: ["코골기", "잠꼬대"], prep: SLP });
  console.log("## ⑦ 반동");
  scene("⑦ 반동 턴", { b: ["아이언롤러", "잠꼬대"], prep: (st) => { st.b.volatile = { active: { recharge: { turnsRemaining: 1 } } }; } });
} finally { await server.close(); }
