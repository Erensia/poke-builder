// 8.3 D3-fix-70 방어 쪽 배율을 Showdown 계산 단계에 맞춘다(E8-18②·E8-67·E8-69 + 검수 R1·R2·R3).
// 두꺼운지방류 = 공격 스탯 ×0.5, 건조피부 = 위력 ×1.25, 부자유친 둘째 타 = 기본 피해(+2 직후) ×0.25, 사이코쇼크는 방어 축으로 퍼코트류가 걸리고, 둘째 타엔 멀티스케일이 없다.
// 설계 `8.3-D3-fix70-방어단계설계.md` §4(시험 ①~⑬), 검수 `…-검수.md`. 기대값은 Showdown 계산 순서를 시험 안에서 직접 구한 값 + 검수 실측(B2·B3·B4·P1·P2).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const F = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const me = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const { modify4096 } = F;
  const fl = Math.floor;
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const FILL = () => mon("잠만보", ["잠꼬대"], "먹보", null, P0);
  // 한 턴: a가 기술을 쓰고 b는 잠꼬대(깨어 있어 실패). 난수 0.5 = 93%·급소 없음.
  const go = (a, b, am, { prep, mega = false } = {}) => {
    const st = battle([a, FILL()], [b, FILL()]); prep?.(st);
    const hp0 = st.b.currentHp;
    const o = rt.runTurn(st, mega ? { kind: "move", move: data.getMove(am), mega: true } : mv(am), IDLE, R(0.5));
    const s = o.nextState ?? o.partialResult;
    const act = (o.result.actions ?? []).find((x) => x.followUpHitDamage !== undefined);
    const total = hp0 - s.b.currentHp;
    return { st, o, total, second: act?.followUpHitDamage, first: act ? total - act.followUpHitDamage : total };
  };
  // Showdown 순서의 기준식. A·D는 랭크 0의 실능, power는 위력, 곱은 4096 체인.
  const ref = (A, D, power, { atk = 1, pow = 1, bulk = 1, bond = 1, stab = 1.5 } = {}) => {
    const A2 = atk === 1 ? A : modify4096(A, atk);
    const P2 = pow === 1 ? power : Math.max(1, modify4096(power, pow, "power"));
    const D2 = bulk === 1 ? D : modify4096(D, bulk);
    let d = fl(fl((22 * P2 * A2) / D2) / 50) + 2;
    if (bond !== 1) d = modify4096(d, bond);
    d = fl((d * 93) / 100);
    if (stab !== 1) d = modify4096(d, stab);
    return Math.max(1, d);
  };
  const SPA = Array.from({ length: 33 }, (_, i) => i);
  // 공격 스탯 포인트를 훑으며 엔진 피해가 기준식과 모두 같은지 본다 — 어긋나면 첫 불일치를 보인다.
  const sweep = (mkA, mkB, move, key, opts, atkKey = "spa") => {
    for (const p of SPA) {
      const r = go(mkA(pts({ [atkKey]: p })), mkB(), move);
      const want = ref(r.st.a.realStats[atkKey], r.st.b.realStats[key], data.getMove(move).power, opts);
      if (r.total !== want) return `${atkKey}=${p}(실능 ${r.st.a.realStats[atkKey]}) 엔진 ${r.total} 기준 ${want}`;
    }
    return true;
  };
  const Z = (id, moves, ab, item = null) => () => mon(id, moves, ab, item, pts({ hp: 32, def: 32, spd: 32 }));
  const CHARI = (ab = "맹화") => (p) => mon("리자몽", ["화염방사"], ab, null, p);

  // ① 두꺼운지방 — 화염방사(특수) 공격 스탯 ×0.5를 방어가 아니라 공격 스탯 단계에서
  guard("D3-fix70 1: 두꺼운지방 × 화염방사 — 공격 스탯 ×0.5 (Showdown 순서)", () => sweep(CHARI(), Z("잠만보", ["잠꼬대"], "두꺼운지방"), "화염방사", "spd", { atk: 0.5 }));
  // ②③④ 수포(불꽃 반감)·내열·정화의소금
  guard("D3-fix70 2: 수포(방어) × 화염방사", () => sweep(CHARI(), Z("잠만보", ["잠꼬대"], "수포"), "화염방사", "spd", { atk: 0.5 }));
  guard("D3-fix70 3: 내열 × 화염방사", () => sweep(CHARI(), Z("잠만보", ["잠꼬대"], "내열"), "화염방사", "spd", { atk: 0.5 }));
  guard("D3-fix70 4: 정화의소금 × 섀도볼(고스트)", () => sweep((p) => mon("팬텀", ["섀도볼"], "먹보", null, p), Z("망나뇽", ["잠꼬대"], "정화의소금"), "섀도볼", "spd", { atk: 0.5 }));
  // ⑤ 건조피부 — 위력 ×1.25. B2: 리자몽 → 독개굴 = 105(현행 106)
  guard("D3-fix70 5a: 건조피부 × 화염방사 — 위력 ×1.25 (Showdown 순서)", () => sweep(CHARI(), Z("독개굴", ["잠꼬대"], "건조피부"), "화염방사", "spd", { pow: 1.25 }));
  guard("D3-fix70 5b: B2 리자몽 화염방사 → 독개굴(건조피부) = 105", () => eq(go(mon("리자몽", ["화염방사"], "선파워", null, P0), mon("독개굴", ["잠꼬대"], "건조피부", null, P0), "화염방사").total, 105));
  // ⑥ 수포 공격측 물 ×2 — 값 불변(회귀)
  guard("D3-fix70 6: 수포(공격측) 물 기술 ×2 — 현행과 같은 값(회귀)", () => sweep((p) => mon("갸라도스", ["하이드로펌프"], "수포", null, p), Z("잠만보", ["잠꼬대"], "먹보"), "하이드로펌프", "spd", { atk: 2 }));
  // ⑦ 맹화(HP 1/3) + 두꺼운지방 — 한 체인 ×0.75
  const third = (s) => { s.a.currentHp = fl(s.a.maxHp / 3); };
  guard("D3-fix70 7: 맹화(HP 1/3) + 두꺼운지방 — 체인 ×0.75 한 번", () => {
    for (const p of SPA) {
      const r = go(CHARI()(pts({ spa: p })), Z("잠만보", ["잠꼬대"], "두꺼운지방")(), "화염방사", { prep: third });
      const want = ref(r.st.a.realStats.spa, r.st.b.realStats.spd, 90, { atk: 0.75 });
      if (r.total !== want) return `spa=${p} 엔진 ${r.total} 기준 ${want}`;
    }
    return true;
  });
  // ⑧ 일치 7종 회귀 — 퍼코트×물리(방어 ×2), 멀티스케일 풀피(최종 ×0.5)
  guard("D3-fix70 8a: 퍼코트 × 물리 기술 — 현행과 같음(방어 ×2)", () => {
    for (const p of [0, 8, 16]) {
      const r = go(mon("캥카", ["누르기"], "배짱", null, pts({ atk: p })), mon("트리미앙", ["잠꼬대"], "퍼코트", null, P0), "누르기");
      const want = ref(r.st.a.realStats.atk, r.st.b.realStats.def, 85, { bulk: 2, stab: 1.5 });
      if (r.total !== want) return `atk=${p} 엔진 ${r.total} 기준 ${want}`;
    }
    return true;
  });
  // ⑨ 맹화만 — 체인 도입이 값을 바꾸지 않는다
  guard("D3-fix70 9: 맹화(HP 1/3)만 — 공격 스탯 ×1.5 현행과 같음", () => {
    for (const p of SPA) {
      const r = go(CHARI()(pts({ spa: p })), Z("잠만보", ["잠꼬대"], "먹보")(), "화염방사", { prep: third });
      const want = ref(r.st.a.realStats.spa, r.st.b.realStats.spd, 90, { atk: 1.5 });
      if (r.total !== want) return `spa=${p} 엔진 ${r.total} 기준 ${want}`;
    }
    return true;
  });
  // ⑩ 틀깨기가 무시 — B3
  guard("D3-fix70 10: 틀깨기 한카리아스 불꽃엄니 → 잠만보(두꺼운지방) = 방어 특성 없을 때와 같다(48)", () => {
    const A = () => mon("한카리아스", ["불꽃엄니"], "틀깨기", null, P0);
    const a = go(A(), mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0), "불꽃엄니").total;
    const b = go(A(), mon("잠만보", ["잠꼬대"], "먹보", null, P0), "불꽃엄니").total;
    return eq([a, b], [48, 48]);
  });
  // ⑪ 부자유친 둘째 타 — P1(67+16), ⑪' P2 멀티스케일 풀피(33+16)
  const bond = (ab) => go(mon("캥카", ["누르기"], "배짱", "캥카나이트", P0), mon("망나뇽", ["잠꼬대"], ab, null, P0), "누르기", { mega: true });
  guard("D3-fix70 11: 부자유친 P1 — 메가캥카 누르기 → 망나뇽(정신력) 첫째 67 + 둘째 16", () => { const r = bond("정신력"); return eq([r.first, r.second], [67, 16]); });
  guard("D3-fix70 11b: 부자유친 P2 — 멀티스케일 풀피여도 둘째 타는 반감 없음(33 + 16)", () => { const r = bond("멀티스케일"); return eq([r.first, r.second], [33, 16]); });
  // ⑫ 평가기 ↔ 엔진: 평가기 damageParts의 합계가 엔진 피해와 같다(5종·부자유친)
  const evalTotal = (a, b, move, mega = false) => {
    const parts = me.evaluateSlotMatchup(a.slot, data.getMove(move), b.slot, mega ? { mega: true } : {})?.damageParts;
    if (!parts) return undefined;
    const s2 = battle([a, FILL()], [b, FILL()]);
    return F.integerTotalDamage(parts, s2.b.realStats[parts.defenseKey], 0.93);
  };
  const same = (a, b, move, mega = false) => { const e = go(a, b, move, { mega }).total, v = evalTotal(a, b, move, mega); return v === e ? true : `엔진 ${e} 평가기 ${v}`; };
  guard("D3-fix70 12a: 평가기 = 엔진 — 두꺼운지방(공격 스탯)", () => same(mon("리자몽", ["화염방사"], "맹화", null, pts({ spa: 7 })), mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0), "화염방사"));
  guard("D3-fix70 12b: 평가기 = 엔진 — 건조피부(위력)", () => same(mon("리자몽", ["화염방사"], "맹화", null, pts({ spa: 7 })), mon("독개굴", ["잠꼬대"], "건조피부", null, P0), "화염방사"));
  guard("D3-fix70 12c: 평가기 = 엔진 — 부자유친 둘째 타", () => same(mon("캥카", ["누르기"], "부자유친", null, P0), mon("망나뇽", ["잠꼬대"], "정신력", null, P0), "누르기"));
  // ⑬ R2 사이코쇼크 × 퍼코트·이상한비늘·풀모피 — B4 = 48(현행 94), 대조: 사이코키네시스는 그대로
  const psy = (ab, move = "사이코쇼크", prep) => go(mon("에브이", [move], "싱크로", null, pts({ spa: 32 })), mon("트리미앙", ["잠꼬대"], ab, null, P0), move, { prep }).total;
  guard("D3-fix70 13a: R2 사이코쇼크 → 퍼코트는 방어 ×2로 받는다(특수기여도) — 퍼코트 없을 때의 반 이하", () => {
    const plain = psy("먹보"), fur = psy("퍼코트");
    return fur < plain * 0.6 ? true : `퍼코트 ${fur} 일반 ${plain}`;
  });
  guard("D3-fix70 13b: R2 사이코쇼크 → 이상한비늘(상태이상) 방어 ×1.5", () => {
    const set = (s) => { s.b.status.condition = "burn"; };
    const plain = psy("먹보", "사이코쇼크", set), sc = psy("이상한비늘", "사이코쇼크", set);
    return sc < plain * 0.8 ? true : `비늘 ${sc} 일반 ${plain}`;
  });
  guard("D3-fix70 13c: R2 사이코키네시스(진짜 특수기)는 퍼코트가 걸리지 않는다 — 대조", () => eq(psy("퍼코트", "사이코키네시스"), psy("먹보", "사이코키네시스")));
  guard("D3-fix70 13d: B4 에브이(특공 150) 사이코쇼크 → 트리미앙(퍼코트) — 기준식(방어 ×2)과 같다", () => {
    const r = go(mon("에브이", ["사이코쇼크"], "싱크로", null, P0), mon("트리미앙", ["잠꼬대"], "퍼코트", null, P0), "사이코쇼크");
    const want = ref(r.st.a.realStats.spa, r.st.b.realStats.def, 80, { bulk: 2, stab: 1.5 });
    return eq(r.total, want);
  });
}
