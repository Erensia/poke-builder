// 8.3 D3-fix-64 (E8-56 + 검수 R1~R6) 짓궂은마음으로 우선도가 붙은 변화기는 악 타입에게 통하지 않는다 — 기술 전체가 실패(blockedReason "pranksterImmune").
// Showdown 965a535: hit step = TryHit(방어류·매직미러·황금몸·방음·방탄·흡수) → 타입 면역 → 가루 → 짓궂은마음 → 명중 → … → 대타.
//   잠꼬대·흉내쟁이가 부른 기술도 표식을 이어받는다(476행). 반사된 기술은 표식이 꺼진다. 실패로 친다(분함의발구르기 2배)·PP는 낸다.
// 설계 `8.3-D3-fix64-짓궂은마음악타입설계.md` §4(시험 ①~⑱), 검수 `…-검수.md`(S1~S12·R1~R6).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const fe = await server.ssrLoadModule("/src/lib/fieldEffects.ts");
  const AML = await server.ssrLoadModule("/src/components/turnLog/ActionMainLine.tsx");
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts(); // 포인트 0 — Showdown Lv50 EV 0과 같은 실능
  const FILL = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const ST = mv("잠꼬대");
  const R = (v) => () => v;
  const W = (moves, ab = "짓궂은마음") => mon("엘풍", moves, ab, null, P0);
  const LP = (moves = ["잠꼬대"], ab = "유연") => mon("레파르다스", moves, ab, null, P0);
  const SN = (moves = ["잠꼬대"]) => mon("잠만보", moves, "두꺼운지방", null, P0);
  const slp = (s) => { s.a.status = { condition: "sleep", sleepTurnsRemaining: 3 }; };
  // a가 ac, b가 bc를 한 턴 실행 → a 행동 로그·다음 상태. 난수 기본 0.5(명중, 상태이상 무작위 없음)
  const turn = (A, B, ac, bc = ST, { rnd = R(0.5), prep } = {}) => {
    const st0 = battle([A, FILL()], [B, FILL()]); prep?.(st0);
    const pp0 = st0.a.remainingPp?.[ac.move.id], bhp0 = st0.b.currentHp;
    const o = rt.runTurn(st0, ac, bc, rnd);
    const st = o.nextState ?? o.partialResult;
    const act = o.result.actions.find((x) => x.actor === "a");
    return { st, act, o, reason: act?.blockedReason ?? null, pp: pp0 !== undefined ? pp0 - st.a.remainingPp[ac.move.id] : null, bdmg: bhp0 - st.b.currentHp, bstatus: st.b.status.condition, astatus: st.a.status.condition };
  };
  const BLOCK = "pranksterImmune";

  // ① 도깨비불 → 레파르다스(악): 기술 전체 실패, 화상 없음, PP 1 감소 (현행: 화상)
  guard("D3-fix64 1: 엘풍 도깨비불 → 악 타입 — pranksterImmune·화상 없음·PP −1", () => {
    const r = turn(W(["도깨비불"]), LP(), mv("도깨비불"));
    return eq([r.reason, r.bstatus, r.pp], [BLOCK, null, 1]);
  });
  // ②③ 대조
  guard("D3-fix64 2: 짓궂은마음이 아닌 사용자(엽록소) → 악 타입 — 화상(대조)", () => {
    const r = turn(W(["도깨비불"], "엽록소"), LP(), mv("도깨비불")); return eq([r.reason, r.bstatus], [null, "burn"]);
  });
  guard("D3-fix64 3: 짓궂은마음 → 비악(잠만보) — 화상(대조)", () => {
    const r = turn(W(["도깨비불"]), SN(), mv("도깨비불")); return eq([r.reason, r.bstatus], [null, "burn"]);
  });
  // ④ 반사된 기술은 표식이 꺼진다 — 악·짓궂은마음 사용자가 매직미러 상대에게 쓰면 반사돼 사용자가 화상(회귀)
  guard("D3-fix64 4: 악·짓궂은마음 → 매직미러(에브이) — 반사돼 사용자 화상", () => {
    const r = turn(LP(["도깨비불"], "짓궂은마음"), mon("에브이", ["잠꼬대"], "매직미러", null, P0), mv("도깨비불"));
    return eq([r.reason, r.astatus, r.bstatus], [null, "burn", null]);
  });
  // ④' 악 타입이면서 매직미러 — 반사(TryHit)가 먼저라 원래 사용자가 효과를 받는다
  guard("D3-fix64 4': 엘풍 → 악·매직미러(메가앱솔 대용) — 반사가 먼저, 엘풍 화상", () => {
    const r = turn(W(["도깨비불"]), mon("앱솔", ["잠꼬대"], "매직미러", null, P0), mv("도깨비불"), ST, { prep: (s) => { s.b.types = ["악"]; } });
    return eq([r.reason, r.astatus, r.bstatus], [null, "burn", null]);
  });
  guard("D3-fix64 4'b: 오롱털 → 악·매직미러 — 반사돼 오롱털 화상", () => {
    const r = turn(mon("오롱털", ["도깨비불"], "짓궂은마음", null, P0), mon("앱솔", ["잠꼬대"], "매직미러", null, P0), mv("도깨비불"), ST, { prep: (s) => { s.b.types = ["악"]; } });
    return eq([r.reason, r.astatus], [null, "burn"]);
  });
  // ⑤ 상대 포켓몬 대상 변화기는 막히고, 자기·설치 대상은 통과한다
  for (const name of ["씨뿌리기", "앙코르", "도발"]) {
    guard(`D3-fix64 5: ${name} → 악 타입 — 막힘`, () => eq(turn(W([name]), LP(), mv(name)).reason, BLOCK));
  }
  guard("D3-fix64 5: 대타출동(자기 대상)은 통과", () => {
    const r = turn(W(["대타출동"]), LP(), mv("대타출동")); return eq([r.reason, r.st.a.substituteHp !== undefined], [null, true]);
  });
  guard("D3-fix64 5: 압정뿌리기(설치기)는 통과 — 상대 편 압정 1겹", () => {
    const r = turn(W(["압정뿌리기"]), LP(), mv("압정뿌리기")); return eq([r.reason, r.st.sideB.hazards.spikesLayers], [null, 1]);
  });
  // ⑥ 방어가 먼저(TryHit) — 방어 줄만, blockedReason 없음
  guard("D3-fix64 6: 방어한 악 타입 — 방어로 막힘만, pranksterImmune 아님", () => {
    const r = turn(W(["도깨비불"]), LP(["방어"]), mv("도깨비불"), mv("방어"));
    return eq([r.reason, r.act.blockedByProtectMoveName, r.bstatus], [null, "방어", null]);
  });
  // ⑦ 대타보다 먼저 — 대타 HP 그대로, 대타 실패 줄 없음
  guard("D3-fix64 7: 대타 세운 악 타입 — pranksterImmune만, 대타 HP 그대로·대타 실패 줄 없음", () => {
    const r = turn(W(["도깨비불"]), LP(), mv("도깨비불"), ST, { prep: (s) => { s.b.substituteHp = 30; } });
    return eq([r.reason, r.st.b.substituteHp, r.act.blockedBySubstituteMoveName ?? null], [BLOCK, 30, null]);
  });
  // ⑧ 우선도 합산 회귀 — 짓궂은마음 변화기가 더 빠른 상대보다 먼저
  guard("D3-fix64 8: 우선도 회귀 — 느린 오롱털 도발이 한카리아스 지진보다 선공", () => {
    const r = turn(mon("오롱털", ["도발"], "짓궂은마음", null, P0), mon("한카리아스", ["지진"], "까칠한피부", null, P0), mv("도발"), mv("지진"));
    return eq([r.o.result.actions[0].actor, r.reason], ["a", null]);
  });
  // ⑨ 대상 판정 함수 — 포켓몬 대상은 true, 자기·필드·설치·전체 대상은 false (설계 §3-3)
  guard("D3-fix64 9: targetsFoePokemon — 포켓몬 대상 true, 필드·설치·전체 대상 false", () => {
    const att = { types: ["노말"] };
    const yes = ["도깨비불", "도발", "앙코르", "씨뿌리기", "울부짖기", "날려버리기", "뒤집어엎기", "변신", "자기암시", "가드스왑", "스킬스왑", "트릭", "치유파동", "달콤한향기", "록온", "문어굳히기"];
    const no = ["스텔스록", "독압정", "압정뿌리기", "순풍", "리플렉터", "비바라기", "쾌청", "트릭룸", "멸망의노래", "흑안개", "대타출동"];
    const bad = [...yes.filter((n) => !fe.targetsFoePokemon(data.getMove(n), att)), ...no.filter((n) => fe.targetsFoePokemon(data.getMove(n), att))];
    const curseGhost = fe.targetsFoePokemon(data.getMove("저주"), { types: ["고스트"] }), curseNormal = fe.targetsFoePokemon(data.getMove("저주"), { types: ["노말"] });
    return eq([bad, curseGhost, curseNormal], [[], true, false]);
  });
  // ⑨' 전수 감사 — 대상 집합(targetsFoePokemon)의 변화기 전부를 짓궂은마음 엘풍이 레파르다스(악)에게 쓰면 기술 전체가 막힌다
  //   (새어 나감 0). 기준: 사용 조건·무효로 일찍 끝나는 기술은 제외하고 pranksterImmune이 아닌 기술 이름을 모은다.
  guard("D3-fix64 9': 대상 집합 변화기 전부 — 악 타입에게 pranksterImmune(새어 나감 0)", () => {
    const leaks = [];
    for (const m of data.MOVES) {
      if (m.category !== "status" || !fe.targetsFoePokemon(m, { types: ["풀", "페어리"] })) continue; // 엘풍 타입 — 고스트 저주는 대상이 아니다
      const r = turn(W([m.id]), LP(), mv(m.id));
      if (r.reason !== BLOCK) leaks.push(`${m.id}:${r.reason}`);
    }
    return eq(leaks, []);
  });
  // ⑩ 잠꼬대가 부른 기술도 표식을 이어받는다 — 공격기 포함
  guard("D3-fix64 10: 잠꼬대 → 문포스 → 악 타입 — 피해 0·pranksterImmune", () => {
    const r = turn(W(["잠꼬대", "문포스"]), LP(), mv("잠꼬대"), ST, { prep: slp }); return eq([r.reason, r.bdmg], [BLOCK, 0]);
  });
  guard("D3-fix64 10: 잠꼬대 → 문포스 → 잠만보 — 피해(대조)", () => {
    const r = turn(W(["잠꼬대", "문포스"]), SN(), mv("잠꼬대"), ST, { prep: slp }); return eq([r.reason, r.bdmg > 0], [null, true]);
  });
  guard("D3-fix64 10: 잠꼬대 → 도깨비불 → 악 / 잠만보 — 막힘 / 화상", () => {
    const x = turn(W(["잠꼬대", "도깨비불"]), LP(), mv("잠꼬대"), ST, { prep: slp });
    const y = turn(W(["잠꼬대", "도깨비불"]), SN(), mv("잠꼬대"), ST, { prep: slp });
    return eq([x.reason, x.bstatus, y.reason, y.bstatus], [BLOCK, null, null, "burn"]);
  });
  // ⑩' 흉내쟁이(엔진의 따라 쓰기 — Showdown Copycat)가 도깨비불을 따라 씀
  guard("D3-fix64 10': 흉내쟁이 → 도깨비불 → 악 / 잠만보 — 막힘 / 화상", () => {
    const prep = (s) => { s.lastMoveUsedId = data.getMove("도깨비불").id; };
    const x = turn(W(["흉내쟁이"]), LP(), mv("흉내쟁이"), ST, { prep });
    const y = turn(W(["흉내쟁이"]), SN(), mv("흉내쟁이"), ST, { prep });
    return eq([x.reason, x.bstatus, y.reason, y.bstatus], [BLOCK, null, null, "burn"]);
  });
  // ⑪ 강제 교체·뒤집어엎기·변신 막힘 / 설치기·전체 대상 통과
  for (const name of ["울부짖기", "날려버리기", "뒤집어엎기", "변신"]) {
    guard(`D3-fix64 11: ${name} → 악 타입 — 막힘(교체·변신 없음)`, () => {
      const r = turn(W([name]), LP(), mv(name));
      return eq([r.reason, r.st.b.slot.pokemonId, r.st.a.transformedInto ?? null], [BLOCK, "레파르다스", null]);
    });
  }
  guard("D3-fix64 11: 스텔스록·멸망의노래는 통과", () => {
    const x = turn(W(["스텔스록"]), LP(), mv("스텔스록")), y = turn(W(["멸망의노래"]), LP(), mv("멸망의노래"));
    return eq([x.reason, x.st.sideB.hazards.stealthRock, y.reason], [null, true, null]);
  });
  // ⑫ 고스트 저주 — 사용자 HP 소비 없음·저주 없음
  guard("D3-fix64 12: 다크펫(고스트) 저주 → 악 타입 — 막힘·HP 소비 없음·저주 없음", () => {
    const r = turn(mon("다크펫", ["저주"], "짓궂은마음", null, P0), LP(), mv("저주"));
    return eq([r.reason, r.st.a.currentHp === r.st.a.maxHp, !!r.st.b.volatile?.active?.curse], [BLOCK, true, false]);
  });
  // ⑬ 추억의선물 — 막히면 사용자가 기절하지 않는다
  guard("D3-fix64 13: 추억의선물 → 악 타입 — 막힘·사용자 기절 없음", () => {
    const r = turn(W(["추억의선물"]), LP(), mv("추억의선물")); return eq([r.reason, r.st.a.currentHp > 0], [BLOCK, true]);
  });
  // ⑭ 명중보다 먼저 — 명중 실패값 난수에도 빗나감이 아니라 pranksterImmune
  guard("D3-fix64 14: 씨뿌리기(90) → 악 타입, 난수 0.95 — 빗나감이 아니라 pranksterImmune", () => {
    const r = turn(W(["씨뿌리기"]), LP(), mv("씨뿌리기"), ST, { rnd: R(0.95) }); return eq([r.reason, r.act.hit], [BLOCK, false]);
  });
  // ⑮ 타입 면역이 먼저 — 땅·악에게 전기자석파는 타입 무효(pranksterImmune 아님)
  guard("D3-fix64 15: 전기자석파 → 악비아르(땅·악) — 타입 무효가 먼저", () => eq(turn(W(["전기자석파"]), mon("악비아르", ["잠꼬대"], "위협", null, P0), mv("전기자석파")).reason, null));
  // ⑯ 안개제거 — 막히면 설치물이 남는다
  guard("D3-fix64 16: 안개제거 → 악 타입 — 막힘·상대 편이 건 압정 그대로", () => {
    const r = turn(W(["안개제거"]), LP(), mv("안개제거"), ST, { prep: (s) => { s.sideA.hazards = { ...s.sideA.hazards, spikesLayers: 1 }; } });
    return eq([r.reason, r.st.sideA.hazards.spikesLayers], [BLOCK, 1]);
  });
  // ⑰ 메가진화 턴에도 짓궂은마음이 붙는다 — 더 빠른 악 타입보다 선공해 막힘
  guard("D3-fix64 17: 다크펫 메가진화 턴 도발 → 악 타입 — 선공·막힘", () => {
    const A = mon("다크펫", ["도발"], null, "다크펫나이트", P0);
    const r = turn(A, LP(["잠꼬대"]), { ...mv("도발"), mega: true });
    return eq([r.o.result.actions[0].actor, r.reason], ["a", BLOCK]);
  });
  // ⑱ 실패로 친다 — 막힌 다음 턴 분함의발구르기는 2배. 같은 방어측(레파르다스)에게 도발이 성공한 경우(엽록소)와 피해를 비교
  guard("D3-fix64 18: 막힌 다음 턴 분함의발구르기 — 도발이 성공한 다음 턴의 약 2배", () => {
    const nextTurnDmg = (ab) => {
      const st0 = battle([W(["도발", "분함의발구르기", "잠꼬대"], ab), FILL()], [LP(), FILL()]);
      const o1 = rt.runTurn(st0, mv("도발"), ST, R(0.999)); const s1 = o1.nextState ?? o1.partialResult;
      const hp = s1.b.currentHp;
      const o2 = rt.runTurn(s1, mv("분함의발구르기"), ST, R(0.999)); const s2 = o2.nextState ?? o2.partialResult;
      return hp - s2.b.currentHp;
    };
    const blocked = nextTurnDmg("짓궂은마음"), ok = nextTurnDmg("엽록소");
    return ok > 0 && blocked >= ok * 1.9 ? true : `막힌 뒤 ${blocked} / 성공한 뒤 ${ok}`;
  });
  // ⑲ 화면 확인 대체(8.3 D3-fix-64) — 로그 컴포넌트(ActionLines)를 서버 렌더해 줄 문구·중복 없음을 검사한다(검수 SSR 렌더와 같은 방식)
  const lines = (r, aName, dName) => {
    const el = React.createElement(AML.ActionLines, { action: r.act, actorName: aName, defenderName: dName, headDamage: 0, headDamagePercent: 0 });
    return renderToStaticMarkup(el).replace(/<\/div>/g, "\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").split("\n").map((x) => x.trim()).filter(Boolean);
  };
  guard("D3-fix64 19a: 로그 — 악 타입에게 막히면 한 줄(기술 줄 끝)·\"실패했다\"·빗나감 줄 없음", () => {
    return eq(lines(turn(W(["씨뿌리기"]), LP(), mv("씨뿌리기")), "엘풍", "레파르다스"), ["엘풍의 씨뿌리기 — 레파르다스는 악타입이라 씨뿌리기는 통하지 않는다!"]);
  });
  guard("D3-fix64 19b: 로그 — 조사 \"은/는\"이 받침에 맞는다(도발·앙코르)", () => {
    return eq([lines(turn(W(["도발"]), LP(), mv("도발")), "엘풍", "레파르다스")[0], lines(turn(W(["앙코르"]), LP(), mv("앙코르")), "엘풍", "레파르다스")[0]],
      ["엘풍의 도발 — 레파르다스는 악타입이라 도발은 통하지 않는다!", "엘풍의 앙코르 — 레파르다스는 악타입이라 앙코르는 통하지 않는다!"]);
  });
  guard("D3-fix64 19c: 로그 — 방어한 악 타입은 방어 줄만, 대타 세운 악 타입은 짓궂은마음 줄만", () => {
    const x = lines(turn(W(["도깨비불"]), LP(["방어"]), mv("도깨비불"), mv("방어")), "엘풍", "레파르다스");
    const y = lines(turn(W(["도깨비불"]), LP(), mv("도깨비불"), ST, { prep: (st) => { st.b.substituteHp = 30; } }), "엘풍", "레파르다스");
    return eq([x.some((t) => t.includes("악타입이라")), x.some((t) => t.includes("방어")), y.length, y.some((t) => t.includes("악타입이라")), y.some((t) => t.includes("실패했다"))], [false, true, 1, true, false]);
  });
  guard("D3-fix64 19d: 로그 — 잠꼬대가 부른 기술도 한 줄에 (잠꼬대로 냈다!) 표기", () => {
    const l = lines(turn(W(["잠꼬대", "문포스"]), LP(), mv("잠꼬대"), ST, { prep: slp }), "엘풍", "레파르다스");
    return eq(l, ["엘풍의 문포스 (잠꼬대로 냈다!) — 레파르다스는 악타입이라 문포스는 통하지 않는다!"]);
  });
  guard("D3-fix64 19e: 로그 — 비악 상대·반사는 짓궂은마음 줄이 없다(회귀)", () => {
    const x = lines(turn(W(["도깨비불"]), SN(), mv("도깨비불")), "엘풍", "잠만보");
    const y = lines(turn(LP(["도깨비불"], "짓궂은마음"), mon("에브이", ["잠꼬대"], "매직미러", null, P0), mv("도깨비불")), "레파르다스", "에브이");
    return eq([x.some((t) => t.includes("악타입이라")), y.some((t) => t.includes("악타입이라"))], [false, false]);
  });
}
