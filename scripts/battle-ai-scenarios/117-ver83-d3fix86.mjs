// 8.3 D3-fix-86 (E10-07 + 검수 R1~R6) 하드프레스 위력은 Showdown의 4096 고정소수점 식으로 계산한다 — 엔진(preHitEffects)과 매치업 평가기가 같은 함수를 부른다.
// SD: Math.floor(Math.floor((100*(100*floor(hp*4096/maxhp)) + 2047) / 4096) / 100) || 1. 설계 `8.3-D3-fix86-하드프레스설계.md` §3-A·§4. 기대값은 Showdown 실측.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const bp = await server.ssrLoadModule("/src/lib/battlePower.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const next = (o) => o.nextState ?? o.partialResult;
  const power = bp.targetHpRatioPowerValue;
  const sd = (h, m) => { const q = Math.floor((h * 4096) / m); return Math.floor(Math.floor((100 * (100 * q) + 2047) / 4096) / 100) || 1; };
  // 한카리아스가 상대(최대 HP가 다른 종)에게 쓴 하드프레스의 위력(평가기 hitPowers)·피해(엔진, 최대 난수·명중 +6)
  const A = () => mon("한카리아스", ["하드프레스"], "까칠한피부", null, P0);
  const engine = (sp, hp) => {
    const st = battle([A()], [mon(sp, ["잠꼬대"], "먹보", null, P0)]);
    st.b.currentHp = hp; st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
    const s = next(rt.runTurn(st, mv("하드프레스"), mv("잠꼬대"), () => 0.999));
    return hp - s.b.currentHp;
  };
  const evalPower = (sp, hp) => {
    const b = mon(sp, ["잠꼬대"], "먹보", null, P0), max = battle([A()], [b]).b.maxHp;
    return me.evaluateSlotMatchup(A().slot, data.getMove("하드프레스"), b.slot, { defenderHpFraction: hp / max })?.damageParts?.hitPowers?.[0];
  };

  guard("D3-fix86 1: 잠만보(235) HP 141 하드프레스 — 위력 59·피해 47 (현행 60·48)", () => eq([power(100, 141, 235), engine("잠만보", 141)], [59, 47]));
  guard("D3-fix86 2: HP 94·188(최대 235) — 위력 39·79, 피해 32·63 (현행 40·80, 33·64)", () => eq([power(100, 94, 235), power(100, 188, 235), engine("잠만보", 94), engine("잠만보", 188)], [39, 79, 32, 63]));
  guard("D3-fix86 3: 다른 최대 HP — 더시마사리(125) HP 20 / 대도각참(175) HP 105 / 아머까오(173) HP 109: 위력 15·59·62", () =>
    eq([power(100, 20, 125), power(100, 105, 175), power(100, 109, 173)], [15, 59, 62]));
  guard("D3-fix86 4: 만피 100·절반(118/235) 50·HP 1 → 1 (불변 대조)", () => eq([power(100, 235, 235), power(100, 118, 235), power(100, 1, 400)], [100, 50, 1]));
  guard("D3-fix86 5: 단위 전수 — 최대 HP 100·183·235·300·400의 모든 HP에서 SD 식과 일치", () => {
    for (const m of [100, 183, 235, 300, 400]) for (let h = 1; h <= m; h++) if (power(100, h, m) !== sd(h, m)) return `불일치 h=${h} m=${m}: ${power(100, h, m)} vs ${sd(h, m)}`;
    return true;
  });
  guard("D3-fix86 6: 평가기(R2) — 잠만보 HP 141 → 위력 59, HP 94 → 39 (현행 60·40)", () => eq([evalPower("잠만보", 141), evalPower("잠만보", 94)], [59, 39]));
  guard("D3-fix86 7: 평가기 단위 전수(R2) — 최대 HP 100~400의 모든 HP에서 평가기 위력 = 엔진 위력 함수(분모 1 분수 경로)", () => {
    for (let m = 100; m <= 400; m++) for (let h = 1; h <= m; h++) if (power(100, h / m, 1) !== power(100, h, m)) return `불일치 h=${h} m=${m}`;
    return true;
  });
}
