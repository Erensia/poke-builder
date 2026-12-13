// 8.3 D3-fix-111 — 내던지기는 던진 도구의 위력·피해(타입 강화·생명의구슬·달인의띠)·급소(초점렌즈)·명중(광각·포커스렌즈) 배율을 받는다. 피해 뒤 효과(반동·조개껍질방울)는 없다.
// 설계 `8.3-D3-fix111-내던지기도구배율설계.md` §2, 장면은 §0·검수 Y1~Y9(Showdown 965a535 실측, 최대 난수). a = 에브이(내던지기).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

  const run = (item, p = {}) => {
    const A = mon("에브이", ["내던지기"], "싱크로", item, pts());
    const B = p.foe === "에브이" ? mon("에브이", ["명상"], "싱크로", null, pts()) : mon("잠만보", [p.foeMove ?? "명상"], "두꺼운지방", null, pts());
    const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());
    let st = battle([A, spare()], [B, spare()]);
    if (p.hp) st.a.currentHp = Math.floor(st.a.maxHp * p.hp);
    const acts = [];
    for (let i = 0; i < (p.turns ?? 1); i++) {
      if (p.evasion) st.b.accuracyStages.evasion = p.evasion; else st.a.accuracyStages.accuracy = 6;
      const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, p.rnd ?? (() => 0.999));
      st = o.nextState;
      acts.push(o.result.actions.find((x) => x.actor === "a"));
    }
    return { st, act: acts[0], acts };
  };
  const dmg = (item, p) => run(item, p).act.damage;

  eq("D3-fix111 1: 휘어진스푼 / 검은안경 / 생명의구슬 — 15 / 17 / 19", [dmg("휘어진스푼"), dmg("검은안경"), dmg("생명의구슬")], [15, 17, 19]);
  const orb = run("생명의구슬");
  eq("D3-fix111 2: 생명의구슬 반동 없음", orb.st.a.currentHp === orb.st.a.maxHp, true);
  const twice = run("생명의구슬", { turns: 2 });
  eq("D3-fix111 3: 던진 도구는 소모 — 다음 턴 내던지기 실패", [twice.st.a.currentItemId ?? null, twice.acts[1].damage ?? 0], [null, 0]);
  eq("D3-fix111 4: 달인의띠 → 에브이(악 2배) — 14", dmg("달인의띠", { foe: "에브이" }), 14);
  const bell = run("조개껍질방울", { hp: 0.5 });
  eq("D3-fix111 5: 조개껍질방울을 던짐(HP 절반) — 회복 없음", bell.st.a.currentHp === Math.floor(bell.st.a.maxHp * 0.5), true);
  // 급소: 난수 0.1 — 랭크 0(1/24 ≈ 0.042)이면 안 뜨고, +1(1/8 = 0.125)이면 뜬다
  eq("D3-fix111 6: 초점렌즈를 던짐 — 급소 랭크 +1 / 휘어진스푼 대조 — 급소 없음",
    [run("초점렌즈", { rnd: () => 0.1 }).act.critical, run("휘어진스푼", { rnd: () => 0.1 }).act.critical], [true, false]);
  // 명중: 상대 회피 +1(75%), 난수 0.8 — 광각렌즈 82%·포커스렌즈(늦게 행동) 90%면 맞고, 보정 없으면 빗나간다
  const acc = (item, foeMove) => run(item, { evasion: 1, rnd: () => 0.8, foeMove }).act.hit;
  eq("D3-fix111 7: 광각렌즈를 던짐(회피 +1) — 82%로 명중 / 휘어진스푼 대조 75% 빗나감", [acc("광각렌즈"), acc("휘어진스푼")], [true, false]);
  eq("D3-fix111 8: 포커스렌즈를 던짐(늦게 행동) — 90%로 명중", acc("포커스렌즈", "전광석화"), true);
  const barb = run("독바늘");
  // 위력 70 대조: 용의이빨(드래곤 강화 — 악 기술이라 배율 없음)과 같은 피해
  eq("D3-fix111 9: 독바늘을 던짐 — 위력 70, 독 강화 없음(악 기술), 독 부여", [barb.act.damage === dmg("용의이빨"), barb.act.damage > dmg("휘어진스푼"), barb.st.b.status?.condition], [true, true, "poison"]);
}
