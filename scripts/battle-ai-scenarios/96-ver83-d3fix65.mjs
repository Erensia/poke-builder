// 8.3 D3-fix-65 (E8-58·59·60 + 검수 R1~R6) 테크니션은 위력 변동 후 위력으로 판정(솔라빔 반감 앞), -스킨은 웨더볼·대지의파동을 바꾸지 않고,
// 천진은 명중·회피 랭크도 무시하며, 날카로운눈·발광은 음수 회피까지 무시한다. Showdown 965a535 실측(검수서 §1) 기준.
// 설계 `8.3-D3-fix65-특성배율정합설계.md` §4, 검수 `…-검수.md`. 상대 특성은 두꺼운지방 반올림 차이를 피하려고 정전기(테크니션 장면) 등을 쓴다.
export default async function ({ server, data, check }) {
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const hc = await server.ssrLoadModule("/src/lib/battle/hitChance.ts");
  const am = await server.ssrLoadModule("/src/lib/abilityModifiers.ts");
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (id, moves, ability, item = null) => ({ pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item, nature: null, points: pts() });
  const mon = (id, moves, ability = null, item = null) => ({ slot: slot(id, moves, ability, item), moves: moves.map((m) => data.getMove(m)) });
  const battle = (A, B) => state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: B.map((m) => m.slot), movesList: B.map((m) => m.moves) } });
  const mv = (x, extra = {}) => ({ kind: "move", move: data.getMove(x), ...extra });
  const FILL = mon("잠만보", ["잠꼬대"], "두꺼운지방");

  // ── 테크니션 배틀 장면(검수서 §1-1) — 핫삼 테크니션 ÷ 대조(벌레의알림) 피해. fire = 발동(×1.5, 비율 1.2 이상) / none = 미발동(같은 피해)
  const dmg = (ab, ko, o) => {
    const dmv = o.dmv?.[0] || "잠꼬대";
    let st = battle([mon("핫삼", [ko], ab, o.item?.[0] ?? null), FILL], [mon(o.d?.[0] || "잠만보", [dmv], "정전기", o.ditem?.[0] ?? null), FILL]);
    if (o.boost) st.a.stages.atk = o.boost; if (o.dspe) st.b.stages.spe = o.dspe; if (o.ddef) st.b.stages.def = o.ddef;
    if (o.hp1) st.a.currentHp = 1; if (o.dhalf) st.b.currentHp = Math.floor(st.b.maxHp / 2);
    if (o.dpar) st.b.status = { condition: "paralysis", turnsElapsed: 0 }; if (o.dpsn) st.b.status = { condition: "poison", turnsElapsed: 0 }; if (o.abrn) st.a.status = { condition: "burn", turnsElapsed: 0 };
    if (o.field) { st.field = o.field[0]; st.fieldTurnsRemaining = 5; } if (o.weather) { st.weather = o.weather[0]; st.weatherTurnsRemaining = 5; }
    let total = 0;
    for (let t = 0; t < (o.item2 ? 2 : 1); t++) {
      const out = rt.runTurn(st, mv(ko), mv(dmv), () => (o.rnd ?? 0.999)); st = out.nextState ?? out.partialResult;
      const act = out.result.actions?.find((x) => x.actor === "a"); if (t === (o.item2 ? 1 : 0)) total = act?.damage ?? 0;
    }
    return total;
  };
  const LEFT = ["먹다남은음식"], PIKA = ["피카츄"];
  const S = [
    // [시험 이름, 기술, 조건, 기대]
    ["① 애크러뱃 도구 없음(55→110)", "애크러뱃", {}, "none"],
    ["② 애크러뱃 도구 있음(55)", "애크러뱃", { item: LEFT }, "fire"],
    ["③ 승부굳히기 상대가 먼저 반동(120)", "승부굳히기", { d: PIKA, dmv: ["이판사판태클"] }, "none"],
    ["③' 승부굳히기 기본(60)", "승부굳히기", {}, "fire"],
    ["③ 보복 후공(100)", "보복", { d: PIKA }, "none"],
    ["③' 보복 선공(50)", "보복", {}, "fire"],
    ["③ 돌림노래 상대가 먼저(120)", "돌림노래", { d: PIKA, dmv: ["돌림노래"] }, "none"],
    ["③' 돌림노래 단독(60)", "돌림노래", {}, "fire"],
    ["③ 어시스트파워 +3(80)", "어시스트파워", { boost: 3 }, "none"],
    ["③' 어시스트파워 0(20)", "어시스트파워", {}, "fire"],
    ["③' 어시스트파워 +2(60)", "어시스트파워", { boost: 2 }, "fire"],
    ["④ 집단구타(파티 2)", "집단구타", {}, "fire"],
    ["④ 일렉트릭볼 잠만보(60)", "일렉트릭볼", {}, "fire"],
    ["④ 일렉트릭볼 피카츄(40)", "일렉트릭볼", { d: PIKA }, "fire"],
    ["④' 일렉트릭볼 상대 스피드 −6(150)", "일렉트릭볼", { dspe: -6 }, "none"],
    ["④ 기사회생 만피(20)", "기사회생", {}, "fire"],
    ["④' 기사회생 HP 1(200)", "기사회생", { hp1: true }, "none"],
    ["④ 바둥바둥 만피(20)", "바둥바둥", {}, "fire"],
    ["④' 바둥바둥 HP 1(200)", "바둥바둥", { hp1: true }, "none"],
    ["④ 내던지기 먹다남은음식(10)", "내던지기", { item: LEFT }, "fire"],
    ["④' 내던지기 검은철구(130)", "내던지기", { item: ["검은철구"] }, "none"],
    ["④ 풀묶기 피카츄(20)", "풀묶기", { d: PIKA }, "fire"],
    ["④' 풀묶기 잠만보(120)", "풀묶기", {}, "none"],
    ["④ 안다리걸기 피카츄(20)", "안다리걸기", { d: PIKA }, "fire"],
    ["④' 안다리걸기 잠만보(120)", "안다리걸기", {}, "none"],
    ["④ 하드프레스 상대 반피(50)", "하드프레스", { dhalf: true }, "fire"],
    ["④' 하드프레스 상대 만피(100)", "하드프레스", {}, "none"],
    ["⑤' 찍찍베기 타당 20", "찍찍베기", { ddef: 6, rnd: 0.3 }, "fire"],
    ["⑤' 병상첨병(130)", "병상첨병", { dpar: true, d: ["리자몽"] }, "none"],
    ["⑤' 베놈쇼크(130)", "베놈쇼크", { dpsn: true }, "none"],
    ["⑤' 객기 자신 화상(140)", "객기", { abrn: true }, "none"],
    ["⑤' 탁쳐서떨구기 상대 도구(97)", "탁쳐서떨구기", { ditem: LEFT }, "none"],
    ["⑤' 분풀이(75)", "분풀이", {}, "none"],
    ["⑤' 분함의발구르기(75)", "분함의발구르기", {}, "none"],
    ["⑤' 라이징볼트 일렉트릭필드(140)", "라이징볼트", { field: ["일렉트릭필드"] }, "none"],
    ["⑤' 와이드포스 사이코필드(120)", "와이드포스", { field: ["사이코필드"] }, "none"],
    ["⑤ 솔라빔 비(120→60, 반감은 테크니션 뒤)", "솔라빔", { weather: ["비"], item2: true }, "none"],
    ["⑤' 웨더볼 날씨 없음(50)", "웨더볼", {}, "fire"],
    ["⑤' 웨더볼 비(100)", "웨더볼", { weather: ["비"] }, "none"],
  ];
  for (const [name, ko, o, want] of S) {
    guard(`D3-fix65 ${name} — 배틀 테크니션 ${want === "fire" ? "발동(×1.5)" : "미발동"}`, () => {
      const t = dmg("테크니션", ko, o), c = dmg("벌레의알림", ko, o);
      if (!(c > 0)) return `대조 피해 ${c}`;
      return want === "fire" ? (t / c >= 1.2 ? true : `테크 ${t} / 대조 ${c} — 미발동`) : (t === c ? true : `테크 ${t} / 대조 ${c} — 발동`);
    });
  }

  // ── 평가기(계산기 화면·AI 데미지 예측): 솔라빔 반감은 테크니션보다 뒤 — evaluateSlotMatchup·computeSoloOffensePower 두 곳(R2). 나머지는 이미 일치(회귀)
  const evRaw = (ab, mvName, def, opt, item) => ev.evaluateSlotMatchup(slot("핫삼", [mvName], ab, item), data.getMove(mvName), slot(def, ["잠꼬대"], "정전기"), opt)?.rawOffensePower ?? 0;
  guard("D3-fix65 5: 평가기 솔라빔 비 — 테크니션 미발동(evaluateSlotMatchup)", () => {
    const t = evRaw("테크니션", "솔라빔", "잠만보", { weather: "비" }, null), c = evRaw("벌레의알림", "솔라빔", "잠만보", { weather: "비" }, null);
    return t === c && c > 0 ? true : `테크 ${t} / 대조 ${c}`;
  });
  guard("D3-fix65 5: 평가기 솔라빔 비 — 테크니션 미발동(computeSoloOffensePower)", () => {
    const f = (ab) => ev.computeSoloOffensePower(slot("핫삼", ["솔라빔"], ab), data.getMove("솔라빔"), { weather: "비" });
    return f("테크니션") === f("벌레의알림") && f("벌레의알림") > 0 ? true : `테크 ${f("테크니션")} / 대조 ${f("벌레의알림")}`;
  });
  guard("D3-fix65 5: 솔라빔 쾌청·날씨 없음은 정상 위력(평가기 두 곳 120 > 60이라 미발동 유지)", () => {
    const f = (ab, w) => ev.computeSoloOffensePower(slot("핫삼", ["솔라빔"], ab), data.getMove("솔라빔"), w ? { weather: w } : {});
    return eq([f("테크니션") === f("벌레의알림"), f("테크니션", "쾌청") === f("벌레의알림", "쾌청")], [true, true]);
  });
  const evRows = [
    ["애크러뱃 도구 없음", "애크러뱃", "잠만보", {}, null, "none"], ["애크러뱃 도구 있음", "애크러뱃", "잠만보", {}, "먹다남은음식", "fire"],
    ["풀묶기 vs 피카츄", "풀묶기", "피카츄", {}, null, "fire"], ["일렉트릭볼 vs 잠만보", "일렉트릭볼", "잠만보", {}, null, "fire"],
    ["내던지기 먹다남은음식", "내던지기", "잠만보", {}, "먹다남은음식", "fire"], ["하드프레스 반피", "하드프레스", "잠만보", { defenderHpFraction: 0.5 }, null, "fire"],
    ["어시스트파워 +3", "어시스트파워", "잠만보", { attackerStages: { atk: 3, def: 0, spa: 0, spd: 0, spe: 0 } }, null, "none"],
    ["보복 후공", "보복", "잠만보", { attackerMovesLast: true }, null, "none"],
  ];
  for (const [label, m, d, opt, item, want] of evRows) {
    guard(`D3-fix65 6: 평가기 = 배틀 — ${label} ${want === "fire" ? "발동" : "미발동"}(AI 예측과 엔진 일치)`, () => {
      const t = evRaw("테크니션", m, d, opt, item), c = evRaw("벌레의알림", m, d, opt, item);
      return want === "fire" ? (t / c >= 1.2 ? true : `${t}/${c}`) : (Math.abs(t / c - 1) < 0.02 ? true : `${t}/${c}`);
    });
  }

  // ── -스킨 × 웨더볼(R3): 변환 없음 → 노말 그대로·×1.2 없음. 대조는 같은 종·변환 없는 특성
  const wbDmg = (sp, ab, item, mega, w, mvName = "웨더볼") => {
    let st = battle([mon(sp, [mvName], ab, item), FILL], [mon("잠만보", ["잠꼬대"], "두꺼운지방"), FILL]);
    if (w) { st.weather = w; st.weatherTurnsRemaining = 5; }
    const o = rt.runTurn(st, mv(mvName, { mega }), mv("잠꼬대"), () => 0.999);
    return o.result.actions.find((x) => x.actor === "a").damage;
  };
  for (const [sp, ab, , item, mega, want] of [["님피아", "페어리스킨", "헤롱헤롱바디", null, false, 24], ["아마루르가", "프리즈스킨", "눈퍼뜨리기", null, false, 22], ["파비코리", "자연회복", "자연회복", "파비코리나이트", true, 24], ["얼음귀신", "정신력", "정신력", "얼음귀신나이트", true, 25]]) {
    guard(`D3-fix65 7: ${sp}${mega ? "(메가 턴)" : ""} 웨더볼 날씨 없음 — 노말 그대로·×1.2 없음(${want})`, () => eq(wbDmg(sp, ab, item, mega, null), want));
  }
  guard("D3-fix65 7': 님피아 웨더볼 쾌청 = 변환 없는 대조와 같음(불꽃, 회귀) / 하이퍼보이스는 여전히 변환(대조보다 큼)", () => {
    const a = wbDmg("님피아", "페어리스킨", null, false, "쾌청"), b = wbDmg("님피아", "헤롱헤롱바디", null, false, "쾌청");
    const c = wbDmg("님피아", "페어리스킨", null, false, null, "하이퍼보이스"), d = wbDmg("님피아", "헤롱헤롱바디", null, false, null, "하이퍼보이스");
    return eq([a === b, c > d], [true, true]);
  });
  guard("D3-fix65 8: 평가기 님피아 웨더볼 날씨 없음 = 변환 없는 대조와 같은 위력(화면 수치)", () => {
    const f = (ab) => ev.evaluateSlotMatchup(slot("님피아", ["웨더볼"], ab), data.getMove("웨더볼"), slot("잠만보", ["잠꼬대"], "정전기"), {})?.rawOffensePower ?? 0;
    return f("페어리스킨") === f("헤롱헤롱바디") && f("헤롱헤롱바디") > 0 ? true : `${f("페어리스킨")} / ${f("헤롱헤롱바디")}`;
  });

  // ── 천진·날카로운눈·발광 × 명중(R4·R5) — computeBattleHitChance(엔진·AI 공유). 값은 %
  const sl = (id, ab) => ({ pokemonId: id, moves: ["문포스", null, null, null], ability: ab, item: null, nature: null, points: pts() });
  const hit = (aAb, dAb, aAcc, dEva, mvName = "문포스") => {
    const st = state.createBattleState({ a: { slots: [sl("픽시", aAb)], movesList: [[data.getMove(mvName)]] }, b: { slots: [sl("픽시", dAb)], movesList: [[data.getMove(mvName)]] } });
    st.a.accuracyStages = { accuracy: aAcc, evasion: 0 }; st.b.accuracyStages = { accuracy: 0, evasion: dEva };
    const A = data.getAbility(aAb), D = am.resolveEffectiveDefenderAbility(A, data.getAbility(dAb));
    const r = hc.computeBattleHitChance({ state: st, attacker: st.a, defender: st.b, move: data.getMove(mvName), attackerAbility: A, defenderAbility: D, attackerItem: undefined, defenderItem: undefined, attackerMovesSecond: false });
    return r === null ? "필중" : Math.round(r * 100);
  };
  const H = [
    ["9 천진 사용자 vs 회피 +6", "천진", "매직가드", 0, 6, "문포스", 100],
    ["9' 천진 사용자 폭풍 vs 회피 −2", "천진", "매직가드", 0, -2, "폭풍", 70],
    ["9'' 천진 사용자, 자기 명중 +2·상대 회피 +6", "천진", "매직가드", 2, 6, "문포스", 100],
    ["10 천진 방어자 vs 사용자 명중 −6", "매직가드", "천진", -6, 0, "문포스", 100],
    ["10' 천진 방어자, 사용자 명중 +6·방어자 자신의 회피 +2(자기 회피는 남는다)", "매직가드", "천진", 6, 2, "문포스", 60],
    ["10'' 천진 방어자, 사용자 틀깨기 명중 −6(breakable)", "틀깨기", "천진", -6, 0, "문포스", 33],
    ["10''' 양쪽 천진, 명중 +3·회피 +3", "천진", "천진", 3, 3, "문포스", 100],
    ["11 대조(매직가드) 회피 +6", "매직가드", "매직가드", 0, 6, "문포스", 33],
    ["11' 대조(매직가드) 회피 −6", "매직가드", "매직가드", 0, -6, "문포스", 100],
    ["12 날카로운눈 폭풍 vs 회피 −2", "날카로운눈", "매직가드", 0, -2, "폭풍", 70],
    ["12' 날카로운눈 폭풍 vs 회피 −1", "날카로운눈", "매직가드", 0, -1, "폭풍", 70],
    ["12'' 날카로운눈 폭풍 vs 회피 +2", "날카로운눈", "매직가드", 0, 2, "폭풍", 70],
  ];
  for (const [name, a, d, x, y, m, want] of H) guard(`D3-fix65 ${name} — 명중률 ${want}%`, () => eq(hit(a, d, x, y, m), want));
}
