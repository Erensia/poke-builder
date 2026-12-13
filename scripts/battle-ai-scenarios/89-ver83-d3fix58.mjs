// 8.3 D3-fix-58 (E8-49·50 + 검수 R1~R4) 공격측이 접촉/피격 반응(정전기·불꽃몸·독가시·포자)을 접지+미스트필드·공격측 편 신비의부적으로 막고,
// 공격측 회복 열매가 반응·부리캐논·토치카 상태이상을 "걸린 그 타 안에서" 치료한다(다단히트는 타마다, 반응 유래 싱크로 복사도 그 타 안).
// 설계 `8.3-D3-fix58-공격측반응차단-열매치료설계.md` §4, 검수 `…-검수.md`(Showdown 장면 `fix58-c.cjs`·`fix58-extra.cjs`·`fix58-extra2.cjs`).
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const NOP = "잠꼬대";
  const rnd = () => 0;
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const BENCH = () => mon("잠만보", [NOP]);
  const aOf = (o) => o.result.actions.find((x) => x.actor === "a");
  // a가 am, b가 bm을 쓴다. a·b 한 마리씩 + 예비.
  const go = ({ aId = "잠만보", aItem = null, aAb = "두꺼운지방", bId = "잠만보", bAb = "두꺼운지방", bItem = null, bMoves = [NOP], am, bm = NOP, prep }) => {
    const st = battle([mon(aId, [am, NOP], aAb, aItem), BENCH()], [mon(bId, bMoves, bAb, bItem), BENCH()]);
    prep?.(st);
    const o = rt.runTurn(st, mv(am), mv(bm), rnd);
    const ns = o.nextState ?? o.partialResult;
    return { st: ns, act: aOf(o), o };
  };
  const cond = (f) => f.status.condition ?? null;
  const withRandomStatuses = (list, fn) => { // 포자: 난수 0이 첫 후보를 고르므로 후보를 한 종으로 좁혀 장면을 고정한다
    const t = data.getAbility("포자").hitTrigger; const saved = t.inflictsRandomStatusOnAttacker;
    t.inflictsRandomStatusOnAttacker = list;
    try { return fn(); } finally { t.inflictsRandomStatusOnAttacker = saved; }
  };
  const REACT = [["정전기", "paralysis"], ["불꽃몸", "burn"], ["독가시", "poison"]];

  // ── E8-49 공격측 필드·신비의부적 차단
  for (const [ab, want] of REACT) {
    guard(`D3-fix58 1: 접지 공격측 + 미스트필드 + ${ab} — 상태이상 없음`, () => eq(cond(go({ bAb: ab, am: "아이언헤드", prep: (s) => { s.field = "미스트필드"; } }).st.a), null));
    guard(`D3-fix58 3: 공격측 편 신비의부적 + ${ab} — 상태이상 없음`, () => eq(cond(go({ bAb: ab, am: "아이언헤드", prep: (s) => { s.sideA.safeguardTurnsRemaining = 5; } }).st.a), null));
    guard(`D3-fix58 4: 방어측 편 신비의부적은 무관 — ${ab}이(가) ${want}`, () => eq(cond(go({ bAb: ab, am: "아이언헤드", prep: (s) => { s.sideB.safeguardTurnsRemaining = 5; } }).st.a), want));
  }
  guard("D3-fix58 2: 비접지(비행) 공격측은 미스트필드여도 정전기 마비", () => eq(cond(go({ aId: "아머까오", bAb: "정전기", am: "아이언헤드", prep: (s) => { s.field = "미스트필드"; } }).st.a), "paralysis"));
  guard("D3-fix58 3b: 포자(마비) + 공격측 편 신비의부적 — 없음", () => withRandomStatuses([["paralysis", 30]], () => eq(cond(go({ bAb: "포자", am: "아이언헤드", prep: (s) => { s.sideA.safeguardTurnsRemaining = 5; } }).st.a), null)));
  guard("D3-fix58 5: 틈새포착 공격측도 반응은 뚫지 못한다(신비의부적)", () => eq(cond(go({ aAb: "틈새포착", bAb: "정전기", am: "아이언헤드", prep: (s) => { s.sideA.safeguardTurnsRemaining = 5; } }).st.a), null));
  guard("D3-fix58 6: 일렉트릭필드 — 포자 잠듦은 막히고, 마비는 걸린다", () => {
    const prep = (s) => { s.field = "일렉트릭필드"; };
    const slp = withRandomStatuses([["sleep", 30]], () => cond(go({ bAb: "포자", am: "아이언헤드", prep }).st.a));
    const par = withRandomStatuses([["paralysis", 30]], () => cond(go({ bAb: "포자", am: "아이언헤드", prep }).st.a));
    return eq([slp, par], [null, "paralysis"]);
  });
  guard("D3-fix58 7: (회귀) 부리캐논·토치카 + 공격측 편 신비의부적/미스트필드 — 상태이상 없음", () => {
    const beak = (prep) => cond(go({ bId: "왕큰부리", bMoves: ["부리캐논", NOP], am: "전광석화", bm: "부리캐논", prep }).st.a);
    const prot = (prep) => cond(go({ bMoves: ["토치카", NOP], am: "아이언헤드", bm: "토치카", prep }).st.a);
    const sg = (s) => { s.sideA.safeguardTurnsRemaining = 5; }, mist = (s) => { s.field = "미스트필드"; };
    return eq([beak(sg), beak(mist), prot(sg), prot(mist)], [null, null, null, null]);
  });

  // ── E8-50 공격측 회복 열매 — 그 타 안 치료
  const BERRY = [["정전기", "리샘열매"], ["정전기", "버치열매"], ["불꽃몸", "리샘열매"], ["불꽃몸", "복분열매"], ["독가시", "리샘열매"], ["독가시", "복슝열매"]];
  for (const [ab, item] of BERRY) {
    guard(`D3-fix58 8: ${ab} + 공격측 ${item} — 치료·소모·로그`, () => {
      const { st, act } = go({ aItem: item, bAb: ab, am: "아이언헤드" });
      return eq([cond(st.a), st.a.itemConsumed === true, act.reactionStatusCuredItemName], [null, true, item]);
    });
  }
  guard("D3-fix58 8b: 포자(잠듦) + 유루열매 — 치료·소모", () => withRandomStatuses([["sleep", 30]], () => {
    const { st, act } = go({ aItem: "유루열매", bAb: "포자", am: "아이언헤드" });
    return eq([cond(st.a), st.a.itemConsumed === true, act.reactionStatusCuredItemName], [null, true, "유루열매"]);
  }));
  guard("D3-fix58 9: 부리캐논 화상 + 리샘열매 — 치료·소모", () => {
    const { st, act } = go({ aItem: "리샘열매", bId: "왕큰부리", bMoves: ["부리캐논", NOP], am: "전광석화", bm: "부리캐논" });
    return eq([cond(st.a), st.a.itemConsumed === true, act.reactionStatusCuredItemName], [null, true, "리샘열매"]);
  });
  guard("D3-fix58 10: 토치카 독 + 리샘열매 — 치료·소모", () => {
    const { st, act } = go({ aItem: "리샘열매", bMoves: ["토치카", NOP], am: "아이언헤드", bm: "토치카" });
    return eq([cond(st.a), st.a.itemConsumed === true, act.reactionStatusCuredItemName], [null, true, "리샘열매"]);
  });
  guard("D3-fix58 11: 방어측 긴장감 — 열매를 못 먹어 독 유지·열매 남음", () => {
    const { st } = go({ aItem: "리샘열매", bAb: "긴장감", bMoves: ["토치카", NOP], am: "아이언헤드", bm: "토치카" });
    return eq([cond(st.a), st.a.itemConsumed === true], ["poison", false]);
  });
  guard("D3-fix58 12: 싱크로 공격측 + 리샘열매 + 정전기 — 방어측 마비 복사 후 공격측만 치료", () => {
    const { st } = go({ aAb: "싱크로", aItem: "리샘열매", bAb: "정전기", am: "아이언헤드" });
    return eq([cond(st.a), cond(st.b), st.a.itemConsumed === true], [null, "paralysis", true]);
  });
  guard("D3-fix58 13: 다른 상태이상용 열매(복분 + 정전기 마비)는 무변화", () => {
    const { st } = go({ aItem: "복분열매", bAb: "정전기", am: "아이언헤드" });
    return eq([cond(st.a), st.a.itemConsumed === true], ["paralysis", false]);
  });

  // ── 다단히트·교체 (검수 R2·R3)
  guard("D3-fix58 15: 더블어택 + 정전기 + 리샘열매 — 1타 마비→치료, 2타 재마비 → 행동 끝 마비·열매 없음, 치료 로그는 1타에만", () => {
    const { st, act } = go({ aItem: "리샘열매", bAb: "정전기", am: "더블어택" });
    const ev = act.hits?.map((h) => h.abilityEvent?.curedItemName ?? null);
    return eq([cond(st.a), st.a.itemConsumed === true, ev], ["paralysis", true, ["리샘열매", null]]);
  });
  guard("D3-fix58 16: 유턴 + 정전기 + 리샘열매 — 교체 전 치료·소모(벤치 포켓몬이 상태이상 없음·열매 없음)", () => {
    const st = battle([mon("핫삼", ["유턴"], null, "리샘열매"), mon("메타그로스", ["칼춤"])], [mon("잠만보", [NOP], "정전기"), BENCH()]);
    let out = rt.runTurn(st, mv("유턴"), mv(NOP), rnd);
    for (let g = 0; "awaitingSelfSwitch" in out && g < 5; g++) out = rt.resumeTurn(out._ctx, 1);
    const ns = out.nextState ?? out.partialResult;
    const left = ns.sideA.party[0], now = ns.sideA.party[ns.sideA.activeIndex];
    return eq([left.status.condition ?? null, left.itemConsumed === true, now.status.condition ?? null], [null, true, null]);
  });
  guard("D3-fix58 17: 방어측 정전기 + 레드카드, 공격측 리샘열매 — 치료·소모 후 강제 교체(벤치 포켓몬 상태이상 없음)", () => {
    const st = battle([mon("잠만보", ["아이언헤드"], null, "리샘열매"), BENCH()], [mon("잠만보", [NOP], "정전기", "레드카드"), BENCH()]);
    const o = rt.runTurn(st, mv("아이언헤드"), mv(NOP), rnd);
    const ns = o.nextState ?? o.partialResult;
    const left = ns.sideA.party[0];
    return eq([left.status.condition ?? null, left.itemConsumed === true, o.result.switches.length >= 1], [null, true, true]);
  });
  guard("D3-fix58 18: 싱크로 공격측 + 정전기 + 리샘열매 + 다단 — 복사는 그 타 안에서 한 번, 행동 끝에 다시 처리되지 않는다", () => {
    const { st, act } = go({ aAb: "싱크로", aItem: "리샘열매", bAb: "정전기", am: "더블어택" });
    const syncs = (act.hits ?? []).filter((h) => h.abilityEvent?.sync).length;
    return eq([cond(st.b), syncs, act.synchronizedOnDefender?.status], ["paralysis", 1, "paralysis"]);
  });
  const hits = (item) => go({ aItem: item, bAb: "불꽃몸", am: "더블어택" }).act.hits.map((h) => h.damage);
  guard("D3-fix58 19: 더블어택 + 불꽃몸 1타 화상 — 복분열매가 있으면 2타 정상 위력, 없으면 절반", () => {
    const cured = hits("복분열매"), none = hits(null);
    return cured[1] >= cured[0] * 0.9 && none[1] <= none[0] * 0.6 ? true : `열매 ${cured} / 없음 ${none}`;
  });
  guard("D3-fix58 20: 더블어택 vs 부리캐논 — 1타 화상→치료, 2타 재화상 → 행동 끝 화상·열매 없음, 2타는 정상 위력", () => {
    const { st, act } = go({ aItem: "리샘열매", bId: "왕큰부리", bMoves: ["부리캐논", NOP], am: "더블어택", bm: "부리캐논" });
    const d = act.hits.map((h) => h.damage);
    return cond(st.a) === "burn" && st.a.itemConsumed === true && d.length === 2 && d[1] >= d[0] * 0.9 ? true : `상태 ${cond(st.a)} 소모 ${st.a.itemConsumed} 타 ${d}`;
  });
}
