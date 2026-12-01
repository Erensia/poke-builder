// fix-68 검수 엔진 프로브(일회용)
import { createServer } from "vite";
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sme = await server.ssrLoadModule("/src/lib/battle/ai/statusMoveEffects.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const P0 = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mon = (id, moves, ab) => ({ slot: { pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability: ab, item: null, nature: null, points: P0 }, moves: moves.map((m) => data.getMove(m)) });
  const FILL = () => mon("잠만보", ["잠꼬대"], "먹보");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const lines = (act, an, dn) => renderToStaticMarkup(React.createElement(AML.ActionLines, { action: act, actorName: an, defenderName: dn, headDamage: 0, headDamagePercent: 0 })).replace(/<\/div>/g, "\n").replace(/<[^>]+>/g, "").split("\n").map((x) => x.trim()).filter(Boolean);
  const run = (id, A, B, plan, { prep, rnd = 0.5 } = {}) => {
    let st = state.createBattleState({ a: { slots: [A.slot, FILL().slot], movesList: [A.moves, FILL().moves] }, b: { slots: [B.slot, FILL().slot], movesList: [B.moves, FILL().moves] } });
    prep?.(st);
    const out = [];
    for (const [ac, bc] of plan) {
      const pp0 = st.a.remainingPp?.[data.getMove(ac).id];
      const o = rt.runTurn(st, mv(ac), mv(bc), () => rnd);
      st = o.nextState ?? o.partialResult;
      for (const act of o.result.actions) {
        const an = act.actor === "a" ? A.slot.pokemonId : B.slot.pokemonId, dn = act.actor === "a" ? B.slot.pokemonId : A.slot.pokemonId;
        out.push(`[${act.actor}] ` + lines(act, an, dn).join(" / "));
      }
      out.push(`   PP−${pp0 - st.a.remainingPp?.[data.getMove(ac).id]}`);
    }
    console.log(`## ${id}\n  ${out.join("\n  ")}\n  => a ${st.a.status.condition ?? "-"} [${st.a.types}] / b ${st.b.status.condition ?? "-"} [${st.b.types}] spe ${st.b.stages.spe} sub ${st.b.substituteHp ?? "-"}`);
  };
  const GAR = (mvs, ab = "까칠한피부") => mon("한카리아스", mvs, ab), SN = (mvs, ab = "방진") => mon("잠만보", mvs, ab);
  run("P1 수면가루 vs 방진", GAR(["수면가루"]), SN(["잠꼬대"]), [["수면가루", "잠꼬대"]]);
  run("P2 독가루 vs 방진", GAR(["독가루"]), SN(["잠꼬대"]), [["독가루", "잠꼬대"]]);
  run("P3 마법가루 vs 방진", GAR(["마법가루"]), SN(["잠꼬대"]), [["마법가루", "잠꼬대"]]);
  run("P3c 마법가루 vs 대조", GAR(["마법가루"]), SN(["잠꼬대"], "먹보"), [["마법가루", "잠꼬대"]]);
  run("P4 방진 사용자 수면가루 → 매직미러", SN(["수면가루"]), mon("에브이", ["잠꼬대"], "매직미러"), [["수면가루", "잠꼬대"]]);
  run("P5 풀 타입 + 방진", GAR(["수면가루"]), SN(["잠꼬대"]), [["수면가루", "잠꼬대"]], { prep: (s) => { s.b.types = ["풀"]; } });
  run("P5g 풀(라플레시아) 대조", GAR(["수면가루"]), mon("라플레시아", ["잠꼬대"], "엽록소"), [["수면가루", "잠꼬대"]]);
  run("P6 분노가루 vs 방진", GAR(["분노가루"]), SN(["잠꼬대"]), [["분노가루", "잠꼬대"]]);
  run("P6b 분노가루 vs 풀", GAR(["분노가루"]), mon("라플레시아", ["잠꼬대"], "엽록소"), [["분노가루", "잠꼬대"]]);
  run("P7 방진 + 방어", GAR(["수면가루"]), SN(["방어"]), [["수면가루", "방어"]]);
  run("P8 방진 + 대타", GAR(["수면가루"]), SN(["잠꼬대"]), [["수면가루", "잠꼬대"]], { prep: (s) => { s.b.substituteHp = 30; } });
  run("P8c 풀 + 대타", GAR(["수면가루"]), mon("라플레시아", ["잠꼬대"], "엽록소"), [["수면가루", "잠꼬대"]], { prep: (s) => { s.b.substituteHp = 30; } });
  run("P10 틀깨기 vs 방진", GAR(["수면가루"], "틀깨기"), SN(["잠꼬대"]), [["수면가루", "잠꼬대"]]);
  run("P11 풀 타입 매직미러 ← 수면가루", GAR(["수면가루"]), mon("에브이", ["잠꼬대"], "매직미러"), [["수면가루", "잠꼬대"]], { prep: (s) => { s.b.types = ["풀"]; } });
  run("P12 짓궂은마음 → 악 + 방진", mon("엘풍", ["수면가루"], "짓궂은마음"), SN(["잠꼬대"]), [["수면가루", "잠꼬대"]], { prep: (s) => { s.b.types = ["악"]; } });
  run("P13 명중 실패 난수(0.999) vs 방진", GAR(["수면가루"]), SN(["잠꼬대"]), [["수면가루", "잠꼬대"]], { rnd: 0.999 });
  run("P9 포자 vs 방진 공격자(rnd 0)", SN(["아이언헤드"]), mon("라플레시아", ["잠꼬대"], "포자"), [["아이언헤드", "잠꼬대"]], { rnd: 0 });
  run("P9c 포자 vs 대조(rnd 0)", SN(["아이언헤드"], "먹보"), mon("라플레시아", ["잠꼬대"], "포자"), [["아이언헤드", "잠꼬대"]], { rnd: 0 });
  // AI 판정
  const st = state.createBattleState({ a: { slots: [GAR(["수면가루"]).slot], movesList: [GAR(["수면가루"]).moves] }, b: { slots: [SN(["잠꼬대"]).slot], movesList: [SN(["잠꼬대"]).moves] } });
  const st2 = state.createBattleState({ a: { slots: [GAR(["수면가루"], "틀깨기").slot], movesList: [GAR(["수면가루"]).moves] }, b: { slots: [SN(["잠꼬대"]).slot], movesList: [SN(["잠꼬대"]).moves] } });
  console.log("## P14 AI effectMoveFails 수면가루 → 방진 / 틀깨기 사용자", sme.effectMoveFails(st, "a", data.getMove("수면가루")), sme.effectMoveFails(st2, "a", data.getMove("수면가루")));
} finally { await server.close(); }
