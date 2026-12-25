// 8.6 A6 킹실드의 접촉 공격 하락이 일반 랭크 하락 규칙(방지·반사·오기·승기)을 따른다.
// 설계 `8.6-A6-킹실드반동설계.md` §3(15장면, 기대값은 Showdown `bbd68c4f`)·§5. a가 접촉기, b(킬가르도)가 킹실드.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const bite = "깨물어부수기";
  const run = ({ ab = "두꺼운지방", sp = "잠만보", ia = null, ib = null, atk = 0, move = bite, shield = "킹실드", guard = "킬가르도", guardAb = "배틀스위치", setup, bench = [] } = {}) => {
    const spare = () => mon("아머까오", ["광합성"], "프레셔", null, P0);
    let st = battle(
      [mon(sp, [move], ab, ia, P0), ...(bench.length ? bench.map((s) => mon(s, [move], null, null, P0)) : [spare()])],
      [mon(guard, [shield], guardAb, ib, P0), spare()],
    );
    st.a.stages = { ...st.a.stages, atk };
    setup?.(st);
    const out = rt.runTurn(st, { kind: "move", move: M(move) }, { kind: "move", move: M(shield) }, () => 0.5);
    st = out.nextState;
    const x = out.result.actions.find((e) => e.actor === "a");
    return { a: st.a, b: st.b, x, lines: x.protectContactLines };
  };
  const sh = (p) => Object.entries({ ...p.stages, ...p.accuracyStages }).filter(([, v]) => v).map(([k, v]) => k + (v > 0 ? "+" : "") + v).join(" ") || "-";
  const has = (p) => (p.currentItemId && !p.itemConsumed ? 1 : 0);
  const state = (r) => `${sh(r.a)} | ${sh(r.b)} | ${has(r.a)}${has(r.b)}`;
  const guard = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A6 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A6 ${name}`, false, `예외: ${e.message}`); }
  };

  const rows = [
    ["01 일반", {}, "atk-1 | - | 00"],
    ["02 클리어바디", { ab: "클리어바디" }, "- | - | 00"],
    ["03 하얀연기", { ab: "하얀연기" }, "- | - | 00"],
    ["04 괴력집게", { ab: "괴력집게" }, "- | - | 00"],
    ["05 플라워베일(풀)", { ab: "플라워베일", sp: "메가니움" }, "- | - | 00"],
    ["06 미러아머", { ab: "미러아머" }, "- | atk-1 | 00"],
    ["07 오기", { ab: "오기" }, "atk+1 | - | 00"],
    ["08 승기", { ab: "승기" }, "atk-1 spa+2 | - | 00"],
    ["09 심술꾸러기", { ab: "심술꾸러기" }, "atk+1 | - | 00"],
    ["10 날카로운눈", { ab: "날카로운눈" }, "atk-1 | - | 00"],
    ["11 하양허브", { ia: "하양허브" }, "- | - | 00"],
    ["12 킬가르도 흉내허브 + 오기", { ab: "오기", ib: "흉내허브" }, "atk+1 | atk+2 | 00"],
    ["13 공격 -6 오기", { ab: "오기", atk: -6 }, "atk-6 | - | 00"],
    ["14 공격 -6 미러아머", { ab: "미러아머", atk: -6 }, "atk-6 | - | 00"],
    ["15 공격 -6", { atk: -6 }, "atk-6 | - | 00"],
  ];
  for (const [name, opt, want] of rows) guard(name, want, () => state(run(opt)));

  guard("문구: 일반", ["잠만보는 접촉한 반동으로 공격이 떨어졌다!"], () => run().lines);
  guard("문구: 클리어바디", ["잠만보의 클리어바디! 공격이 떨어지지 않는다!"], () => run({ ab: "클리어바디" }).lines);
  guard("문구: 미러아머", ["잠만보의 미러아머! 능력을 떨어뜨리는 효과를 되받아쳤다!", "킬가르도의 공격이 떨어졌다!"], () => run({ ab: "미러아머" }).lines);
  guard("문구: 심술꾸러기", ["잠만보의 공격이 올라갔다!"], () => run({ ab: "심술꾸러기" }).lines);
  guard("문구: 이미 -6", ["잠만보의 공격은 더 떨어지지 않는다!"], () => run({ atk: -6 }).lines);
  guard("문구: 오기는 하락 줄 뒤 상승 줄", [2, "잠만보는 접촉한 반동으로 공격이 떨어졌다!"], () => {
    const { lines } = run({ ab: "오기" });
    return [lines.length, lines[0]];
  });

  const zoro = { sp: "조로아크", ab: "일루전", bench: ["대도각참"] };
  for (const atk of [0, -6]) {
    guard(`1·2: 위장한 조로아크 이름(공격 ${atk})`, [true, false], () => {
      const text = run({ ...zoro, atk }).lines.join(" ");
      return [text.includes("대도각참"), text.includes("조로아크")];
    });
  }
  guard("3: 끈적끈적네트의 위장한 조로아크 이름", [1, false], () => {
    let st = battle(
      [mon("잠만보", ["끈적끈적네트", "광합성"], null, null, P0), mon("아머까오", ["광합성"], "프레셔", null, P0)],
      [mon("잠만보", ["광합성"], null, null, P0), mon("조로아크", ["광합성"], "일루전", null, P0), mon("대도각참", ["광합성"], null, null, P0)],
    );
    const net = { kind: "move", move: M("끈적끈적네트") };
    st = rt.runTurn(st, net, { kind: "move", move: M("광합성") }, () => 0.5).nextState;
    const out = rt.runTurn(st, { kind: "move", move: M("광합성") }, { kind: "switch", toIndex: 1 }, () => 0.5);
    const lines = JSON.stringify(out.result).match(/[^"]*스피드가 떨어졌다[^"]*/g) ?? [];
    return [lines.length, lines.some((l) => l.includes("조로아크"))];
  });
  guard("4: 미러아머 반사를 킬가르도 하양허브가 복구", "- | - | 00", () => state(run({ ab: "미러아머", ib: "하양허브" })));
  guard("5: 승기+하양허브", "spa+2 | - | 00", () => state(run({ ab: "승기", ia: "하양허브" })));
  guard("6: 공격 +6 오기", ["atk+6 | - | 00", false], () => {
    const r = run({ ab: "오기", atk: 6 });
    return [state(r), r.lines.join(" ").includes("크게")];
  });
  guard("7: 오기의 더블어택은 1회", ["atk+1 | - | 00", 1], () => {
    const r = run({ ab: "오기", move: "더블어택" });
    return [state(r), r.lines.filter((l) => l.includes("떨어졌다")).length];
  });
  guard("8: 비접촉기는 변화·문구 없음", ["- | - | 00", null], () => {
    const r = run({ move: "지진" });
    return [state(r), r.lines ?? null];
  });
  guard("토치카: 공격 하락 줄 없음, 독", [null, "poison"], () => {
    const r = run({ shield: "토치카", guard: "더시마사리", guardAb: "재생력" });
    return [r.lines ?? null, r.x.protectContactInflictedStatus ?? null];
  });
  guard("니들가드: 가시만", [null, true], () => {
    const r = run({ shield: "니들가드", guard: "브리가론", guardAb: "방탄" });
    return [r.lines ?? null, (r.x.protectContactDamage ?? 0) > 0];
  });
  guard("관통드릴(8.3 B9): 뚫고 쳐도 하락", ["atk-1 | - | 00", 1], () => {
    const r = run({ ab: "관통드릴" });
    return [state(r), r.lines.length];
  });
}
