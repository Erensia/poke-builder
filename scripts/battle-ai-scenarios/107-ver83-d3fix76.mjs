// 8.3 D3-fix-76 (E9-02·E9-01 + 검수 R1~R5) 카리열매 — 노말 기술이면 상성과 무관하게 반감·소모(면역은 제외), 대타가 맞을 때는 반감 열매 전부 무발동, 기적의씨 던지기 위력 30.
// Showdown chilanberry.onSourceModifyDamage(typeMod 조건 없음, 대타 가드 있음)·occaberry 등(typeMod > 0). 설계 `8.3-D3-fix76-카리열매설계.md` §4(시험 ①~⑬).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const dd = await server.ssrLoadModule("/src/lib/data.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const A = (move, ab = "까칠한피부", sp = "한카리아스", item = null) => mon(sp, [move], ab, item, P0);
  const T = (sp, item, ab = "먹보", moves = ["잠꼬대"]) => mon(sp, moves, ab, item, P0);
  // 한 턴: a가 move, b는 잠꼬대 → { 피해(수비 손실), 열매 소모 여부 }
  const hit = (a, b, move, bAct = IDLE, rng = 0.999) => {
    const st = battle([a], [b]); const hp0 = st.b.currentHp; const had = st.b.currentItemId ?? null;
    const s = next(rt.runTurn(st, mv(move), bAct, R(rng)));
    return { dmg: hp0 - s.b.currentHp, kept: had !== null && (s.b.currentItemId ?? null) === had, sub: s.b.substituteHp, st: s };
  };
  const CH = "카리열매";

  guard("D3-fix76 1: 하이퍼보이스 → 잠만보(카리열매) — 대조(열매 없음)의 1/2·소모", () => {
    const h = hit(A("하이퍼보이스"), T("잠만보", CH), "하이퍼보이스"), c = hit(A("하이퍼보이스"), T("잠만보", null), "하이퍼보이스");
    return eq([h.dmg * 2 === c.dmg || h.dmg * 2 === c.dmg + 1 || h.dmg * 2 === c.dmg - 1, h.kept], [true, false]) === true ? true : `열매 ${h.dmg} 대조 ${c.dmg} 유지 ${h.kept}`;
  });
  guard("D3-fix76 2: 노말이 반감되는 상대(아머까오·보스로라)도 반감·소모", () => {
    return ["아머까오", "보스로라"].map((sp) => {
      const h = hit(A("하이퍼보이스"), T(sp, CH), "하이퍼보이스"), c = hit(A("하이퍼보이스"), T(sp, null), "하이퍼보이스");
      return !h.kept && Math.abs(h.dmg * 2 - c.dmg) <= 1 ? true : `${sp}: 열매 ${h.dmg} 대조 ${c.dmg} 유지 ${h.kept}`;
    }).find((r) => r !== true) ?? true;
  });
  guard("D3-fix76 3: 노말이 면역인 팬텀 — 피해 0, 열매 소모 없음(면역 가드 필수)", () => { const h = hit(A("하이퍼보이스"), T("팬텀", CH), "하이퍼보이스"); return eq([h.dmg, h.kept], [0, true]); });
  guard("D3-fix76 3b: 배짱 하이퍼보이스 → 팬텀 — 발동·소모", () => {
    const h = hit(A("하이퍼보이스", "배짱"), T("팬텀", CH), "하이퍼보이스"), c = hit(A("하이퍼보이스", "배짱"), T("팬텀", null), "하이퍼보이스");
    return !h.kept && h.dmg > 0 && Math.abs(h.dmg * 2 - c.dmg) <= 1 ? true : `열매 ${h.dmg} 대조 ${c.dmg} 유지 ${h.kept}`;
  });
  guard("D3-fix76 4: 노말이 아닌 기술(지진) → 카리열매 보유자 — 무발동·피해 불변", () => {
    const h = hit(A("지진"), T("잠만보", CH), "지진"), c = hit(A("지진"), T("잠만보", null), "지진"); return eq([h.dmg === c.dmg, h.kept], [true, true]);
  });
  guard("D3-fix76 5: 다단히트(더블어택) — 첫 타만 반감·소모", () => {
    const h = hit(A("더블어택"), T("잠만보", CH), "더블어택", IDLE, 0.5), c = hit(A("더블어택"), T("잠만보", null), "더블어택", IDLE, 0.5);
    return !h.kept && h.dmg < c.dmg && h.dmg > c.dmg / 2 ? true : `열매 ${h.dmg} 대조 ${c.dmg} 유지 ${h.kept}`;
  });
  guard("D3-fix76 6: 대타를 낀 보유자에게 객기 — 열매 유지, 대타 피해는 대조와 같다", () => {
    const sub = (item) => { const st = battle([A("객기")], [T("잠만보", item)]); st.b.substituteHp = 58; const s = next(rt.runTurn(st, mv("객기"), IDLE, R(0.999))); return { sub: s.b.substituteHp, kept: (s.b.currentItemId ?? null) === (item ?? null) }; };
    const h = sub(CH), c = sub(null); return eq([h.sub, h.kept], [c.sub, true]);
  });
  guard("D3-fix76 6b: 대타를 뚫는 소리 기술(하이퍼보이스)은 본체에 맞아 발동·소모", () => {
    const st = battle([A("하이퍼보이스")], [T("잠만보", CH)]); st.b.substituteHp = 58; const hp0 = st.b.currentHp;
    const s = next(rt.runTurn(st, mv("하이퍼보이스"), IDLE, R(0.999)));
    return s.b.currentHp < hp0 && (s.b.currentItemId ?? null) === null ? true : `HP ${hp0}→${s.b.currentHp} 도구 ${s.b.currentItemId}`;
  });
  guard("D3-fix76 7: 페어리스킨 하이퍼보이스(페어리가 됨) — 카리열매 무발동", () => {
    const h = hit(A("하이퍼보이스", "페어리스킨"), T("잠만보", CH), "하이퍼보이스"); return h.kept ? true : "열매 소모됨";
  });
  guard("D3-fix76 8: 다른 17종(오카열매) — 약점 화염방사 반감·소모, 비약점은 무발동", () => {
    const w = hit(A("화염방사"), T("메타그로스", "오카열매"), "화염방사"), n = hit(A("하이퍼보이스"), T("메타그로스", "오카열매"), "하이퍼보이스");
    return !w.kept && n.kept ? true : `약점 유지 ${w.kept} 비약점 유지 ${n.kept}`;
  });
  guard("D3-fix76 8b: 오카열매 + 대타 → 화염방사 — 대타가 맞으면 열매 유지(R1, 17종 공통)", () => {
    const st = battle([A("화염방사")], [T("메타그로스", "오카열매")]); st.b.substituteHp = 58;
    const s = next(rt.runTurn(st, mv("화염방사"), IDLE, R(0.999))); return eq(s.b.currentItemId ?? null, "오카열매");
  });
  guard("D3-fix76 9: 실전 소모 — 노말 기술(하이퍼보이스)은 카리열매를 먹고, 지진은 먹지 않는다(평가기도 같은 getBerryDefenseResult를 쓴다)", () => {
    const f = (b, mvName) => { const st = battle([A(mvName)], [T(b, CH)]); const s2 = next(rt.runTurn(st, mv(mvName), IDLE, R(0.999))); return (s2.b.currentItemId ?? null); };
    return eq([f("잠만보", "하이퍼보이스"), f("잠만보", "지진")], [null, CH]);
  });
  guard("D3-fix76 10: 기적의씨 던지기 위력 30, 다른 도구(카리열매 등) 불변", () => eq([dd.getItem("기적의씨")?.flingPower, dd.getItem("카리열매")?.flingPower], [30, 10]));
  guard("D3-fix76 11: 긴장감 공격자 — 열매 무발동", () => { const h = hit(A("하이퍼보이스", "긴장감"), T("잠만보", CH), "하이퍼보이스"); return h.kept ? true : "열매 소모됨"; });
  guard("D3-fix76 12: 분노의앞니·죽기살기 — 고정 피해라 무발동", () => {
    const f = (m) => hit(A(m), T("잠만보", CH), m).kept;
    return eq([f("분노의앞니"), f("죽기살기")], [true, true]);
  });
  guard("D3-fix76 13: 숙성 보유자 — 노말 피해 1/4·소모", () => {
    const h = hit(A("하이퍼보이스"), T("잠만보", CH, "숙성"), "하이퍼보이스"), c = hit(A("하이퍼보이스"), T("잠만보", null, "숙성"), "하이퍼보이스");
    return !h.kept && Math.abs(h.dmg * 4 - c.dmg) <= 3 ? true : `열매 ${h.dmg} 대조 ${c.dmg} 유지 ${h.kept}`;
  });
}
