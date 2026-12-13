// 8.3 D3-fix-71 (E8-70 + 검수 R1·R2) 마이티체인지 — 돌핀맨이 교체로 물러나면 히어로폼(공격 160 등·몸무게 97.4)이 되고 끝까지 유지된다.
// Showdown 965a535: zerotohero.onSwitchOut → formeChange('Palafin-Hero', permanent), 재등장 때 -activate 한 번. 기절은 SwitchOut이 없어 불변.
// 설계 `8.3-D3-fix71-마이티체인지설계.md` §4(시험 ①~⑫).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const sp = await server.ssrLoadModule("/src/lib/sprites.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const swi = (i) => ({ kind: "switch", toIndex: i });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const FILL = () => mon("잠만보", ["잠꼬대"], "두꺼운지방", null, P0);
  const PAL = (moves = ["아쿠아제트"], ab = "마이티체인지", item = null) => mon("돌핀맨", moves, ab, item, P0);
  const next = (o) => o.nextState ?? o.partialResult;
  const stats = (f) => [f.realStats.hp, f.realStats.atk, f.realStats.def, f.realStats.spa, f.realStats.spd, f.realStats.spe];
  const ZERO = [175, 90, 92, 73, 82, 120], HERO = [175, 180, 117, 126, 107, 120];
  // A편 [돌핀맨, 잠만보] — 한 턴 나갔다 한 턴 돌아온다. B는 가만히 있는다
  const trip = (palMon = PAL(), bMons = [FILL()], prep) => {
    const st0 = battle([palMon, FILL()], bMons); prep?.(st0);
    const o1 = rt.runTurn(st0, swi(1), IDLE, R(0.5)), s1 = next(o1);
    const o2 = rt.runTurn(s1, swi(0), IDLE, R(0.5)), s2 = next(o2);
    return { s1, s2, o1, o2 };
  };
  const dmgOf = (st, ac, bc = IDLE) => { const hp = st.b.currentHp; const s = next(rt.runTurn(st, ac, bc, R(0.5))); return hp - s.b.currentHp; };
  const heroLines = (o) => o.result.switches.flatMap((s) => s.entryMessages).filter((m) => m.includes("마이티체인지") || m.includes("변신하고 돌아왔다"));

  // ① 교체 왕복 뒤 실능이 히어로 값
  guard("D3-fix71 1: 돌핀맨 교체 왕복 — 물러나는 순간 실능 히어로(175/180/117/126/107/120) · 물러나기 전은 제로", () => {
    const st0 = battle([PAL(), FILL()], [FILL()]);
    const t = trip();
    return eq([stats(st0.a), stats(t.s2.a), t.s2.a.isHeroForm], [ZERO, HERO, true]);
  });
  // ② 아쿠아제트 27 → 54(공격 70→160, 위력·급소 없음)
  guard("D3-fix71 2: 아쿠아제트 교체 왕복 전 → 후 피해가 약 2배 / 교체 없이는 그대로", () => {
    const AJ = mv("아쿠아제트");
    const before = dmgOf(battle([PAL(), FILL()], [FILL()]), AJ), after = dmgOf(trip().s2, AJ), again = dmgOf(battle([PAL(), FILL()], [FILL()]), AJ);
    return after >= before * 1.9 && after <= before * 2.1 && again === before ? true : `전 ${before} 후 ${after} 재 ${again}`;
  });
  // ③ 스텔스록: 피해는 제로폼 그대로(21), 로그 순서 설치물 → 특성 발현 → 변신
  guard("D3-fix71 3: 스텔스록 위로 히어로 재등장 — HP 175→154(피해 21), 로그 순서 설치물 → 마이티체인지 → 변신하고 돌아왔다", () => {
    const t = trip(PAL(), [FILL()], (st) => { st.sideA.hazards = { ...(st.sideA.hazards ?? {}), stealthRock: true }; });
    const msgs = t.o2.result.switches.flatMap((s) => s.entryMessages);
    const iHaz = msgs.findIndex((m) => m.includes("스텔스록") || m.includes("뾰족한 바위")), iAb = msgs.findIndex((m) => m.includes("마이티체인지")), iEnd = msgs.findIndex((m) => m.includes("변신하고 돌아왔다"));
    return eq([t.s2.a.currentHp, iHaz >= 0 && iHaz < iAb && iAb < iEnd], [154, true]) === true ? true : `HP ${t.s2.a.currentHp} 순서 ${iHaz}/${iAb}/${iEnd} ${JSON.stringify(msgs)}`;
  });
  // ④ 퀵턴·울부짖기·탈출버튼으로 물러남
  guard("D3-fix71 4a: 상대가 울부짖기로 끌어냄 — 히어로", () => {
    const st0 = battle([PAL(), FILL()], [mon("잠만보", ["울부짖기"], "두꺼운지방", null, P0)]);
    const s = next(rt.runTurn(st0, IDLE, mv("울부짖기"), R(0.5)));
    return eq([s.sideA.activeIndex, s.sideA.party[0].isHeroForm === true], [1, true]);
  });
  guard("D3-fix71 4b: 퀵턴으로 직접 물러남 — 히어로", () => {
    const st0 = battle([PAL(["퀵턴"]), FILL()], [FILL()]);
    const o = rt.runTurn(st0, mv("퀵턴"), IDLE, R(0.5));
    const done = "awaitingSelfSwitch" in o ? rt.resumeTurn(o._ctx, 1) : o;
    const s = next(done);
    return eq([s.sideA.activeIndex, s.sideA.party[0].isHeroForm === true], [1, true]);
  });
  guard("D3-fix71 4c: 탈출버튼 — 히어로", () => {
    const st0 = battle([PAL(["잠꼬대"], "마이티체인지", "탈출버튼"), FILL()], [mon("잠만보", ["아이언헤드"], "두꺼운지방", null, P0)]);
    const o = rt.runTurn(st0, IDLE, mv("아이언헤드"), R(0.5));
    const done = "awaitingSelfSwitch" in o ? rt.resumeTurn(o._ctx, 1) : o;
    const s = next(done);
    return eq([s.sideA.activeIndex, s.sideA.party[0].isHeroForm === true], [1, true]);
  });
  // ⑤ 기절은 불변
  guard("D3-fix71 5: 기절한 돌핀맨은 교체로 들어온 뒤 부활해도 제로폼 — 기절 직후 isHeroForm 없음", () => {
    const st0 = battle([PAL(), FILL()], [mon("잠만보", ["지진"], "두꺼운지방", null, pts({ atk: 32 }))]);
    st0.a.currentHp = 1;
    const s1 = next(rt.runTurn(st0, IDLE, mv("지진"), R(0.5)));
    const fainted = s1.sideA.party[0];
    const s2 = next(rt.runTurn(s1, swi(1), IDLE, R(0.5)));
    return eq([fainted.currentHp, fainted.isHeroForm === true, stats(s2.sideA.party[0])], [0, false, ZERO]);
  });
  // ⑥ 거듭 교체해도 유지·재계산 없음 / ⑦ HP 불변 / ⑨ 로그는 처음 재등장 때 한 번만
  guard("D3-fix71 6·7·9: 두 번째 교체 왕복 — 유지(새 로그 없음), 현재·최대 HP 불변, 첫 재등장에서만 두 줄", () => {
    const st0 = battle([PAL(), FILL()], [FILL()]); st0.a.currentHp = 100;
    const o1 = rt.runTurn(st0, swi(1), IDLE, R(0.5)), o2 = rt.runTurn(next(o1), swi(0), IDLE, R(0.5)), s2 = next(o2);
    const o3 = rt.runTurn(s2, swi(1), IDLE, R(0.5)), o4 = rt.runTurn(next(o3), swi(0), IDLE, R(0.5)), s4 = next(o4);
    return eq([stats(s4.a), s4.a.currentHp, s4.a.maxHp, heroLines(o2).length, heroLines(o4).length, heroLines(o1).length], [HERO, 100, 175, 2, 0, 0]);
  });
  // ⑧ 헤비봄버: 위력 120(제로 60.2kg) → 100(히어로 97.4kg) / ⑧' AI 예측도 같은 몸무게
  guard("D3-fix71 8: 잠만보 헤비봄버 → 히어로 돌핀맨은 위력 100(제로 120) — 엔진 피해가 약 5/6", () => {
    const HB = mv("헤비봄버");
    const heavy = () => mon("잠만보", ["헤비봄버"], "두꺼운지방", null, pts({ atk: 32 }));
    const hit = (hero) => {
      const t = trip(PAL(["잠꼬대"]), [heavy()]);
      const st = t.s2; if (!hero) st.a.isHeroForm = false; // 같은 실능에서 몸무게만 제로로
      const hp = st.a.currentHp; const s = next(rt.runTurn(st, IDLE, HB, R(0.5))); return hp - s.a.currentHp;
    };
    const z = hit(false), h = hit(true), r = h / z;
    return r > 0.80 && r < 0.87 ? true : `제로몸무게 ${z} 히어로 ${h} 비 ${r.toFixed(3)}`;
  });
  guard("D3-fix71 8': AI 피해 예측(estimateMoveHits)도 히어로 몸무게(97.4)를 쓴다 — 제로 몸무게 대비 약 5/6", () => {
    const heavy = mon("잠만보", ["헤비봄버"], "두꺼운지방", null, pts({ atk: 32 }));
    const t = trip(PAL(["잠꼬대"]), [heavy]), st = t.s2;
    const est = (hero) => { st.a.isHeroForm = hero; return md.estimateMoveHits({ state: st, attacker: st.b, defender: st.a, defenderSide: st.sideA, attackerMovesSecond: false }, data.getMove("헤비봄버")).damageFraction; };
    const z = est(false), h = est(true), r = h / z;
    return r > 0.80 && r < 0.87 ? true : `제로 ${z} 히어로 ${h} 비 ${r.toFixed(3)}`;
  });
  // ⑩ 대조: 다른 특성 / 메타몽 변신
  guard("D3-fix71 10a: 마이티체인지가 아닌 특성의 돌핀맨은 교체해도 제로폼", () => eq([stats(trip(PAL(["아쿠아제트"], "두꺼운지방")).s2.a), trip(PAL(["아쿠아제트"], "두꺼운지방")).s2.a.isHeroForm === true], [ZERO, false]));
  guard("D3-fix71 10b: 메타몽(괴짜)이 제로 돌핀맨으로 변신한 뒤 교체해도 변화 없음", () => {
    const st0 = battle([mon("메타몽", ["변신"], "괴짜", null, P0), FILL()], [PAL(["잠꼬대"])]);
    const s1 = next(rt.runTurn(st0, mv("변신"), IDLE, R(0.5)));
    const s2 = next(rt.runTurn(s1, swi(1), IDLE, R(0.5))), s3 = next(rt.runTurn(s2, swi(0), IDLE, R(0.5)));
    return s3.a.isHeroForm === true ? "메타몽이 히어로폼이 됨" : true;
  });
  // ⑪ AI 평가가 벤치의 히어로 실능을 읽는다
  guard("D3-fix71 11: 벤치로 물러난 히어로 돌핀맨의 realStats가 히어로 값(AI 교체 후보 평가의 입력)", () => eq(stats(trip().s1.sideA.party[0]), HERO));
  // ⑫ 스프라이트
  guard("D3-fix71 12: 돌핀맨 스프라이트 — 기본 = 나이브폼, heroForm = 마이티폼, 히어로폼 데이터 없는 종은 기본", () => {
    const pal = data.getPokemon("돌핀맨"), dit = data.getPokemon("잠만보");
    return eq([sp.resolvePokemonSpriteUrl(pal), sp.resolvePokemonSpriteUrl(pal, { heroForm: true }), sp.resolvePokemonSpriteUrl(dit, { heroForm: true }) === sp.resolvePokemonSpriteUrl(dit)],
      ["/sprites/9세대/돌핀맨(나이브폼).webp", "/sprites/9세대/돌핀맨(마이티폼).webp", true]);
  });
}
