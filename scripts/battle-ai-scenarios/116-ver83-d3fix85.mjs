// 8.3 D3-fix-85 (E10-06 + 검수 R1~R6) 기사회생·바둥바둥의 위력은 HP 48분할(픽셀) 구간표로 정한다 — Showdown floor(hp*48/maxhp)(최소 1) → <2:200 <5:150 <10:100 <17:80 <33:40 아니면 20.
// 퍼센트 구간표(현행)는 HP 19·37·38·126~128(최대 HP 183)처럼 경계 근처에서 한 단계 어긋난다. `+ 1e-9` 보정은 두지 않는다(사용자 결정). 설계 `8.3-D3-fix85-기사회생구간설계.md` §3-A·§4.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const bp = await server.ssrLoadModule("/src/lib/battlePower.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const next = (o) => o.nextState ?? o.partialResult;
  const power = bp.reversalPowerFromHp;
  const sd = (h, m) => { const r = Math.max(Math.floor((h * 48) / m), 1); return r < 2 ? 200 : r < 5 ? 150 : r < 10 ? 100 : r < 17 ? 80 : r < 33 ? 40 : 20; };
  // 한카리아스(183)가 HP h로 잠만보에게 쓴 피해(최대 난수·명중 +6) — 위력이 같으면 피해가 같다
  const dmg = (move, h) => {
    const st = battle([mon("한카리아스", [move], "까칠한피부", null, P0)], [mon("잠만보", ["잠꼬대"], "먹보", null, P0)]);
    st.a.currentHp = h; st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 };
    const s = next(rt.runTurn(st, mv(move), mv("잠꼬대"), () => 0.999));
    return st.b.currentHp - s.b.currentHp;
  };
  const MAX = 183;

  for (const move of ["기사회생", "바둥바둥"]) {
    guard(`D3-fix85 1(${move}): HP 19(=11과 같은 150)·37·38(=25와 같은 100)·126~128(=풀피와 같은 20)`, () => {
      const full = dmg(move, MAX);
      return eq([dmg(move, 19) === dmg(move, 11), dmg(move, 37) === dmg(move, 25), dmg(move, 38) === dmg(move, 25), dmg(move, 126) === full, dmg(move, 127) === full, dmg(move, 128) === full], [true, true, true, true, true, true]);
    });
  }
  guard("D3-fix85 2: 경계가 같은 HP(1·7·8·20·39·64·65·125) 위력은 그대로 — 200·200·150·100·80·80·40·40(불변 대조)", () => eq([1, 7, 8, 20, 39, 64, 65, 125].map((h) => power(h, MAX)), [200, 200, 150, 100, 80, 80, 40, 40]));
  guard("D3-fix85 3: reversalPowerFromHp(k, 48) — k = 1·2·4·5·9·10·16·17·32·33", () => eq([1, 2, 4, 5, 9, 10, 16, 17, 32, 33].map((k) => power(k, 48)), [200, 150, 150, 100, 100, 80, 80, 40, 40, 20]));
  guard("D3-fix85 4: 분수 경로 reversalPowerFromHp(k/48, 1) — 정수 경로와 같다(현행은 33/48만 실패)", () => eq([1, 2, 4, 5, 9, 10, 16, 17, 32, 33].map((k) => power(k / 48, 1)), [200, 150, 150, 100, 100, 80, 80, 40, 40, 20]));
  guard("D3-fix85 5: 분수 경로 전수 — 최대 HP 100~400의 모든 h에서 power(h/m, 1) === power(h, m) (보정 없이도 오차 없음)", () => {
    for (let m = 100; m <= 400; m++) for (let h = 1; h <= m; h++) if (power(h / m, 1) !== power(h, m)) return `불일치 h=${h} m=${m}`;
    return true;
  });
  guard("D3-fix85 6: 최대 HP 100·235·400 전 구간이 Showdown 식과 일치(235의 HP 83: 40 → 80 포함)", () => {
    for (const m of [100, 235, 400]) for (let h = 1; h <= m; h++) if (power(h, m) !== sd(h, m)) return `불일치 h=${h} m=${m}: ${power(h, m)} vs ${sd(h, m)}`;
    return eq(power(83, 235), 80);
  });
  guard("D3-fix85 7: 매치업(분수) 69·70% → 위력 20, 68% → 40(현행 69·70%는 40)", () => eq([power(0.69, 1), power(0.7, 1), power(0.68, 1)], [20, 20, 40]));
}
