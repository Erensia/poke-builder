// fix-77 검수 — 평가기(evaluateSlotMatchup·computeSoloOffensePower)·AI(estimateMoveHits)·공격 역산(inferAttack) 경로 확인
import { createServer } from "file:///home/claude/pb/node_modules/vite/dist/node/index.js";
const server = await createServer({ root: "/home/claude/pb", server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const df = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const md = await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const ai = await server.ssrLoadModule("/src/lib/attackInference.ts");
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const slot = (id, ab, item, moves = []) => ({ pokemonId: id, ability: ab, nature: null, points: pts, item, moves });
  const out = {};
  // 1) 평가기: 최대 난수 피해(잠만보 상대) — 실전 엔진(최대 난수)과 비교
  for (const [sp, ab, mv, item, weather] of [["피카츄","먹보","10만볼트","전기구슬"],["피카츄","먹보","10만볼트",null],["피카츄","먹보","아이언테일","전기구슬"],["피카츄","먹보","속임수","전기구슬"],["피카츄","먹보","바디프레스","전기구슬"],["피카츄","먹보","내던지기","전기구슬"],["피카츄","선파워","10만볼트","전기구슬","쾌청"],["한카리아스","먹보","아이언테일","전기구슬"]]) {
    const def = slot("잠만보", "먹보", null);
    const r = ev.evaluateSlotMatchup(slot(sp, ab, item), data.getMove(mv), def, weather ? { weather } : {});
    const dStats = data.getPokemon("잠만보").baseStats; const defStat = r?.damageParts ? Math.floor((2*dStats[r.damageParts.defenseKey]+31)*50/100)+5 : null;
    const rolls = r?.damageParts && defStat ? df.damageRollTotals(r.damageParts, defStat) : null;
    const solo = ev.computeSoloOffensePower(slot(sp, ab, item), data.getMove(mv), weather ? { weather } : {});
    out[`ev ${sp}/${ab}/${mv}/${item ?? "-"}${weather ? "/" + weather : ""}`] = { max: rolls ? Math.max(...rolls) : null, min: rolls ? Math.min(...rolls) : null, offense: r ? Math.round(r.offensePower) : null, solo: solo === null ? null : Math.round(solo) };
  }
  // 2) AI: 실전 상태에서 estimateMoveHits 기대 피해(잠만보 최대 HP 대비)
  for (const item of ["전기구슬", null]) {
    const A = slot("피카츄", "먹보", item, ["10만볼트", null, null, null]), D = slot("잠만보", "먹보", null, ["잠꼬대", null, null, null]);
    const st = state.createBattleState({ a: { slots: [A], movesList: [[data.getMove("10만볼트")]] }, b: { slots: [D], movesList: [[data.getMove("잠꼬대")]] } });
    const est = md.estimateMoveHits({ state: st, attacker: st.a, defender: st.b, defenderSide: st.sideB, attackerMovesSecond: false }, data.getMove("10만볼트"));
    out[`ai 피카츄/10만볼트/${item ?? "-"}`] = { damageFraction: +(est.damageFraction * st.b.maxHp).toFixed(2), maxHp: st.b.maxHp };
  }
  // 3) 공격 역산: 피카츄가 잠만보(내 쪽)에게 10만볼트 66 → 전기구슬 가정 유무
  const cand = ai.ATTACK_ITEM_CANDIDATES.map((i) => i.id);
  out["candidates has 전기구슬"] = cand.includes("전기구슬");
  const me = slot("잠만보", "먹보", null);
  const hp = 235;
  for (const item of ["전기구슬", null]) {
    for (const dmg of [66, 34]) {
      const r = ai.inferAttack({ attacker: slot("피카츄", "먹보", item), defender: me, observations: [{ move: data.getMove("10만볼트"), critical: false, hpBefore: hp, hpAfter: hp - dmg }] }, false);
      out[`inferAttack item=${item ?? "-"} dmg=${dmg}`] = r ? { status: r.status, spa: r.spa, realSpa: r.realSpa } : null;
    }
  }
  console.log(JSON.stringify(out, null, 1));
} finally { await server.close(); }
