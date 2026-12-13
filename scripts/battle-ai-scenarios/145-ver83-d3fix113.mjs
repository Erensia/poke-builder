// 8.3 D3-fix-113 — 비축하기는 "능력이 바뀐 횟수"를 세어 되돌린다(S19), 포자는 가루 면역 검사 뒤 한 번 굴려 잠듦 11·마비 10·독 9%(S16),
// 회복봉인 × 씨뿌리기 × 해감액은 속도 순서(S11), 스킨 특성 회귀(S18). 설계 `8.3-D3-fix113-소규모규칙정합5건설계.md` §5, 장면은 검수(Showdown 965a535 실측).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());

  // S19: a가 plan대로 기술 사용, b는 기술 0번 또는 plan의 두 번째 값
  const stock = ([an, aa], aMoves, plan, p = {}) => {
    const A = mon(an, aMoves, aa, null, pts()), B = mon(p.b?.[0] ?? "잠만보", p.b?.[2] ?? ["명상"], p.b?.[1] ?? "두꺼운지방", null, pts());
    let st = battle([A, spare()], [B, spare()]);
    if (p.def !== undefined) { st.a.stages.def = p.def; st.a.stages.spd = p.spd; }
    for (const [i, j] of plan) st = rt.runTurn(st, { kind: "move", move: A.moves[i] }, { kind: "move", move: B.moves[j ?? 0] }, () => 0.5).nextState;
    return [st.a.stages.def, st.a.stages.spd];
  };
  const EEV = ["에브이", "싱크로"];
  eq("D3-fix113 1(S19-1): 방어 +6·특방 +5, 비축 ×2 → 토해내기 — +6·+5", stock(EEV, ["비축하기", "토해내기"], [[0], [0], [1]], { def: 6, spd: 5 }), [6, 5]);
  eq("D3-fix113 1(S19-2): 같은 장면 꿀꺽 — +6·+5", stock(EEV, ["비축하기", "꿀꺽"], [[0], [0], [1]], { def: 6, spd: 5 }), [6, 5]);
  eq("D3-fix113 2(S19-3): 단순 방어 +5, 비축 ×1 → 토해내기 — +4·0", stock(["에브이", "단순"], ["비축하기", "토해내기"], [[0], [1]], { def: 5, spd: 0 }), [4, 0]);
  eq("D3-fix113 2(S19-4): 심술꾸러기 비축 ×2 → 토해내기 — 0·0", stock(["에브이", "심술꾸러기"], ["비축하기", "토해내기"], [[0], [0], [1]]), [0, 0]);
  eq("D3-fix113 2(S19-5): 비축 ×2 → 상대 심플빔 → 토해내기 — −2·−2",
    stock(EEV, ["비축하기", "토해내기", "칼춤"], [[0, 1], [0, 1], [2, 0], [1, 1]], { b: ["다부니", "천진", ["심플빔", "명상"]] }), [-2, -2]);
  eq("D3-fix113 3(S19-7): 방어·특방 +6, 비축 ×1 → 토해내기 — +6·+6", stock(EEV, ["비축하기", "토해내기"], [[0], [1]], { def: 6, spd: 6 }), [6, 6]);

  // S16: 포자(라플레시아)에 막치기로 접촉. 난수 r 한 값으로 고정 — 0~99 한 번 굴려 <11 잠듦, <21 마비, <30 독
  const hitSpore = (r, attacker = ["한카리아스", null], ability = "포자") => {
    let calls = 0;
    const A = mon(attacker[0], ["막치기"], attacker[1], null, pts()), B = mon("라플레시아", ["칼춤"], ability, null, pts({ hp: 32, def: 32 }));
    const st = battle([A, spare()], [B, spare()]);
    const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => { calls++; return r; });
    return { status: o.nextState.a.status?.condition ?? null, calls };
  };
  eq("D3-fix113 4(S16): 포자 경계 0·0.1099·0.11·0.2099·0.21·0.2999·0.30 — 잠듦·잠듦·마비·마비·독·독·없음",
    [0, 0.1099, 0.11, 0.2099, 0.21, 0.2999, 0.3].map((r) => hitSpore(r).status), ["sleep", "sleep", "paralysis", "paralysis", "poison", "poison", null]);
  // 풀 공격자(메가니움)는 가루 면역이라 포자 난수를 쓰지 않는다 — 포자가 아닌 라플레시아와 난수 호출 수가 같다
  eq("D3-fix113 5(S16): 풀 공격자가 포자에 접촉 — 포자 난수 미소비", hitSpore(0.99, ["메가니움", null]).calls === hitSpore(0.99, ["메가니움", null], "엽록소").calls, true);

  // S11: 씨 뿌린 쪽(a)이 회복봉인, 씨 맞은 쪽(b) 꿀꺽몬 해감액 — 해감액은 속도 순서로 회복봉인보다 먼저일 때만
  const seed = (an, aa) => {
    const A = mon(an, ["칼춤"], aa, null, pts()), B = mon("꿀꺽몬", ["칼춤"], "해감액", null, pts());
    const st = battle([A, spare()], [B, spare()]);
    st.b.volatile = { active: { ...st.b.volatile.active, leechSeed: { turnsRemaining: 999 } } };
    st.a.volatile = { active: { ...st.a.volatile.active, healBlock: { turnsRemaining: 9 } } };
    const n = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.5).nextState;
    return n.a.maxHp - n.a.currentHp;
  };
  // 해감액 피해 = 빨아들인 양(꿀꺽몬 최대 HP의 1/8, 검수 실측 21)
  const drained = Math.floor(battle([spare()], [mon("꿀꺽몬", ["칼춤"], "해감액", null, pts())]).b.maxHp / 8);
  eq("D3-fix113 6(S11): 씨 뿌린 쪽 빠름(이상해꽃) — 해감액 피해 없음 / 느림(잠만보) — 빨아들인 양(21)만큼 피해", [seed("이상해꽃", "엽록소"), seed("잠만보", "두꺼운지방"), drained], [0, 21, 21]);

  // S18 회귀: 스킨 특성 — 방어 특성은 변환한 타입, 공격 특성 ×1.2는 유지
  const voice = (an, aa, def) => {
    const A = mon(an, ["하이퍼보이스"], aa, null, pts()), B = mon("잠만보", ["칼춤"], def, null, pts());
    return rt.runTurn(battle([A, spare()], [B, spare()]), { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999).result.actions.find((x) => x.actor === "a").damage;
  };
  eq("D3-fix113 7(S18): 프리즈스킨 하이퍼보이스 → 두꺼운지방 34 / 페어리스킨 → 싱크로 82", [voice("아마루르가", "프리즈스킨", "두꺼운지방"), voice("가디안", "페어리스킨", "싱크로")], [34, 82]);
}
