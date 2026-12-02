// fix-87 검수 보조(엔진 단독): ⑦ 필중·교체 뒤 일반 명중, ⑩ AI 예측 = 엔진 피해, 교체·기절 교체에서 minimized 해제
// 실행: PROJ=<저장소> node fix87-review-extra.mjs  (임시 패치 적용 상태에서)
const PROJ = process.env.PROJ || "/home/claude/src/poke-builder";
const { createServer } = await import(`file://${PROJ}/node_modules/vite/dist/node/index.js`);
const server = await createServer({ root: PROJ, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sw = await server.ssrLoadModule("/src/lib/battle/switching.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const slot = (id, moves, ability = "먹보") => ({ pokemonId: id, moves: [...moves, null, null, null, null].slice(0, 4), ability, item: null, nature: null, points: pts() });
  const mk = (a, b) => state.createBattleState({ a: { slots: a.map(([id, mv]) => slot(id, mv)), movesList: a.map(([, mv]) => mv.map(data.getMove)) }, b: { slots: b.map(([id, mv]) => slot(id, mv)), movesList: b.map(([, mv]) => mv.map(data.getMove)) } });
  const mv = (n) => ({ kind: "move", move: data.getMove(n) });
  const swc = (i) => ({ kind: "switch", toIndex: i });
  const step = (st, a, b, r = 0.999) => { let o = rt.runTurn(st, a, b, () => r); return o.nextState ?? o.partialResult; };
  const out = [];
  // ⑦ 필중: 드래곤다이브(명중 75) — 명중 랭크 보정 없이 난수 0.99(빗나갈 값)
  for (const [tag, plan] of [["작아지기 직후", ["작아지기"]], ["작아지기→교체→복귀", ["작아지기", "S", "S"]], ["작아지기 없음", ["잠꼬대"]]]) {
    let st = mk([["한카리아스", ["잠꼬대", "드래곤다이브"]]], [["잠만보", ["작아지기", "잠꼬대"]], ["잠만보", ["잠꼬대"]]]);
    for (const p of plan) st = step(st, mv("잠꼬대"), p === "S" ? swc(st.sideB.activeIndex === 0 ? 1 : 0) : mv(p));
    const hp = st.b.currentHp, eva = st.b.accuracyStages.evasion, min = st.b.minimized;
    st = step(st, mv("드래곤다이브"), mv("잠꼬대"), 0.99);
    out.push({ 검사: "⑦ " + tag, 회피: eva, minimized: !!min, 피해: hp - st.b.currentHp });
  }
  // 교체·기절 교체 해제(performSwitch 공통 초기화)
  { const st = mk([["한카리아스", ["잠꼬대"]]], [["잠만보", ["작아지기"]], ["잠만보", ["잠꼬대"]]]);
    st.b.minimized = true; const before = st.sideB.party[0];
    const r = sw.applySwitch(st, "b", 1, { voluntary: true }); out.push({ 검사: "교체(applySwitch)", 나간쪽: r.nextState.sideB.party[0].minimized ?? null });
    const st2 = mk([["한카리아스", ["잠꼬대"]]], [["잠만보", ["작아지기"]], ["잠만보", ["잠꼬대"]]]);
    st2.b.minimized = true; st2.b.currentHp = 0;
    const r2 = sw.applySwitch(st2, "b", 1); out.push({ 검사: "기절 교체(applySwitch voluntary false)", 나간쪽: r2.nextState.sideB.party[0].minimized ?? null });
    const st3 = mk([["한카리아스", ["잠꼬대"]]], [["잠만보", ["작아지기"]], ["잠만보", ["잠꼬대"]]]);
    st3.b.minimized = true;
    const r3 = sw.applySwitch(st3, "b", 1, { passBaton: true }); out.push({ 검사: "배턴터치(applySwitch passBaton)", 들어온쪽: r3.nextState.b.minimized ?? null, 나간쪽: r3.nextState.sideB.party[0].minimized ?? null }); }
  // ⑩ AI 예측(최대 난수 쪽 상한) vs 엔진 실제(난수 0.999 = 최대)
  for (const [atk, move, def] of [["한카리아스", "누르기", "잠만보"], ["잠만보", "헤비봄버", "샤미드"], ["잠만보", "히트스탬프", "대도각참"], ["한카리아스", "썬더다이브", "잠만보"]]) for (const m of [true, false]) {
    let st = mk([[atk, [move]]], [[def, ["잠꼬대"]]]);
    st.accuracy = undefined; st.a.accuracyStages = { accuracy: 6, evasion: 0 };
    if (m) st.b.minimized = true;
    const est = md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove(move));
    const hp = st.b.currentHp, maxHp = st.b.maxHp;
    const n = step(st, mv(move), mv("잠꼬대"));
    out.push({ 검사: `⑩ ${atk} ${move} → ${def}${m ? " (작아지기)" : ""}`, 엔진: hp - n.b.currentHp, AI최대: est?.maxDamage ?? Math.round((est?.damageFractionMax ?? est?.damageFraction ?? 0) * maxHp), AI: JSON.stringify(est && Object.fromEntries(Object.entries(est).filter(([k, v]) => typeof v === "number"))).slice(0, 160) });
  }
  console.table(out);
} finally { await server.close(); }
