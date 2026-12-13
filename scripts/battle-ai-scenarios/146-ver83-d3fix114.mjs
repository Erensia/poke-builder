// 8.3 D3-fix-114 — 연속기·부자유친 도중에도 HP 열매를 먹는다(Showdown 타마다 Update). 공격측 열매 포함, 위기회피 정책·회복봉인 보존은 유지.
// 다단 기술은 열매 기록을 그 타 레코드(hits[i].berries)에 붙여 화면이 타 사이에 찍는다(D3), 부자유친은 행동 단위 필드.
// 설계 `8.3-D3-fix114-연속기도중열매발동설계.md` §2, 장면은 검수 R1~R9(Showdown 965a535 실측, 최대 난수).
export default async function ({ server, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const spare = () => mon("잠만보", ["칼춤"], "두꺼운지방", null, pts());

  // a = 공격(기술 하나), b = 상대(기술 하나). hp는 최대 HP 비율
  const run = ([an, aa, ai], move, [bn, ba, bi, bMove], p = {}) => {
    const A = mon(an, [move], aa, ai ?? null, pts()), B = mon(bn, [bMove ?? "명상"], ba, bi ?? null, pts());
    const st = battle([A, spare()], [B, spare()]);
    if (p.aHp) st.a.currentHp = Math.floor(st.a.maxHp * p.aHp);
    if (p.bHp) st.b.currentHp = Math.floor(st.b.maxHp * p.bHp);
    if (p.atk) st.a.stages.atk = p.atk;
    if (p.healBlock) st.b.volatile = { active: { ...st.b.volatile.active, healBlock: { turnsRemaining: 9 } } };
    st.a.accuracyStages.accuracy = 6;
    const o = rt.runTurn(st, { kind: "move", move: A.moves[0] }, { kind: "move", move: B.moves[0] }, () => 0.999);
    const n = o.nextState ?? o.partialResult?.state ?? o._ctx?.state;
    const act = (o.result ?? o.partialResult)?.actions?.find((x) => x.actor === "a");
    return { o, n, act };
  };
  const LAX = (item, move) => ["잠만보", "두꺼운지방", item, move];
  const EEV = ["에브이", "싱크로"];
  const hp = (r) => r.n.b.currentHp;

  const r1 = run(EEV, "더블어택", LAX("자뭉열매"), { bHp: 0.51, atk: 6 });
  const r9 = run(EEV, "더블어택", LAX(null), { bHp: 0.51, atk: 6 });
  eq("D3-fix114 1(R1·R9): 더블어택 +6 → 잠만보 51% — 자뭉열매면 1타 뒤 먹고 51 생존 / 열매 없으면 기절", [hp(r1), hp(r9)], [51, 0]);
  eq("D3-fix114 2(R2): 오랭열매 — 3 생존", hp(run(EEV, "더블어택", LAX("오랭열매"), { bHp: 0.51, atk: 6 })), 3);
  const r3 = run(["에브이", "스킬링크", "자뭉열매"], "스위프뺨치기", LAX("울퉁불퉁멧"), { aHp: 0.6 });
  eq("D3-fix114 3(R3): 공격측 자뭉(60%) 스위프뺨치기 5타 → 울퉁불퉁멧 — 공격측 4 생존, 5타", [r3.n.a.currentHp, r3.act.hitCount], [4, 5]);
  const r8 = run(["캥카", "부자유친"], "누르기", LAX("자뭉열매"), { bHp: 0.55, atk: 1 });
  eq("D3-fix114 4(R8): 부자유친 캥카 누르기 +1 → 잠만보 55% — 44 생존, 열매는 행동 단위 필드", [hp(r8), r8.act.defenderBerryHealItemName ?? null], [44, "자뭉열매"]);
  const r5 = run(EEV, "트리플악셀", LAX("자뭉열매"), { bHp: 0.6, atk: 6 });
  eq("D3-fix114 5(R5): 트리플악셀 3타 +6 → 잠만보 60% — 89, 3타", [hp(r5), r5.act.hitCount], [89, 3]);
  const r4 = run(EEV, "더블어택", ["갑주무사", "위기회피", "자뭉열매", "칼춤"], { bHp: 0.6, atk: 2 });
  eq("D3-fix114 6(R4): 위기회피 갑주무사 + 자뭉 ← 더블어택 — 열매 안 먹고 위기회피(정책 유지)", [r4.n.b.currentItemId ?? null, !!r4.act.triggersDefenderEmergencyExit], ["자뭉열매", true]);
  const hb = run(EEV, "더블어택", LAX("자뭉열매"), { bHp: 0.51, atk: 6, healBlock: true });
  eq("D3-fix114 7: 회복봉인 중 다단 — 열매 보존, 기절", [hb.n.b.currentItemId ?? null, hp(hb)], ["자뭉열매", 0]);

  // D3 표시: 다단 기술은 그 타 레코드에 열매 기록, 행동 단위 필드는 비움(중복 표시 방지)
  eq("D3-fix114 8(R1): 1타 레코드에 방어측 자뭉 58, 행동 단위 필드 없음",
    [r1.act.hits?.[0]?.berries ?? null, r1.act.defenderBerryHealAmount ?? 0], [[{ side: "defender", itemName: "자뭉열매", amount: 58 }], 0]);
  const r3hit = (r3.act.hits ?? []).findIndex((h) => h.berries?.some((b) => b.side === "attacker"));
  eq("D3-fix114 8(R3): 공격측 열매가 그 타 레코드에, 행동 단위 필드 없음", [r3hit >= 0, r3.act.attackerBerryHealAmount ?? 0], [true, 0]);
}
