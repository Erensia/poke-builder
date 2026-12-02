// fix-84 검수 엔진 쪽 실행기(E10-a e10a2-en.mjs + aName·교체 대기·행동 결과 필드). PROJ=<프로젝트> 원본: E8 ⑥·E8-b 엔진 쪽 실행기(일회용). 장면 파일과 같은 폴더(자료/D3-덤프파일)에서 .mjs로 복사해 `node`로 실행(`SCEN=./e8b6-scen.cjs`·`E8TABLE=<대응표 경로>`) — vite 경로는 이 PC 기준이라 바꿔 쓴다. 출력 JSON을 e8a6-cmp.cjs <sd.json> <en.json>에 넣는다.
// E10-a 엔진 쪽 실행기(양측 명중 +6) — node e8a6-en.mjs ; stdout = JSON {fp, res}
import { createServer } from "file:///home/claude/pb/node_modules/vite/dist/node/index.js";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { S } = require(process.env.SCEN || "./e10a2-scen.cjs");
const server = await createServer({ root: process.env.PROJ || "/home/claude/pb", server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => data.getMove(x[0])), asleep: m.asleep, half: m.half });
  const fp = {};
  for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) for (const mv of m.moves) {
    const x = data.getMove(mv[0]);
    fp[mv[0]] = x ? { type: x.type, power: x.power ?? 0, acc: x.accuracy ?? true, pri: x.priority ?? 0, cat: x.category } : { missing: mv[0] };
  }
  const missing = [];
  for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) {
    if (!data.getPokemon(m.sp[0])) missing.push("포켓몬 " + m.sp[0]);
    if (m.ab && !data.getAbility(m.ab[0])) missing.push("특성 " + m.ab[0]);
    if (m.item && !data.getItem(m.item[0])) missing.push("도구 " + m.item[0]);
  }
  fp.__missing = [...new Set(missing)];
  const res = {};
  const nz = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  const hz = (h) => ({ sp: h.spikesLayers, ts: h.toxicSpikesLayers, sr: !!h.stealthRock, web: !!h.stickyWeb });
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    let st;
    const turns = [];
    try {
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 };
      if (sc.dhp) st.b.currentHp = Math.floor(st.b.maxHp * sc.dhp);
      if (sc.weather) { st.weather = sc.weather[0]; st.weatherTurnsRemaining = 5; }
      if (sc.dstatus) st.b.status = { condition: sc.dstatus[0], turnsElapsed: sc.dstatus[0] === 'badly-poisoned' ? 1 : 0 };
      if (sc.terrain) { st.field = sc.terrain[0]; st.fieldTurnsRemaining = 5; }
      if (A[0].asleep) st.a.status = { condition: "sleep", sleepTurnsRemaining: 3 };
      if (sc.ahpAbs) st.a.currentHp = sc.ahpAbs;
      if (sc.dhpAbs) st.b.currentHp = sc.dhpAbs;
      if (sc.ahp) st.a.currentHp = Math.floor(st.a.maxHp * sc.ahp);
      if (A[0].half) st.a.currentHp = Math.floor(st.a.maxHp / 2);
      for (const [ac, dc] of sc.plan) {
        const a0 = st.a.currentHp, d0 = st.b.currentHp, dn = st.b.slot.pokemonId;
        const aCmd = typeof ac === "number" ? { kind: "move", move: A[st.sideA ? st.sideA.activeIndex : 0].moves[ac] } : { kind: "switch", toIndex: st.sideA.activeIndex === 0 ? 1 : 0 };
        const dCmd = dc === "s1" ? { kind: "switch", toIndex: st.sideB.activeIndex === 0 ? 1 : 0 } : { kind: "move", move: D[st.sideB ? st.sideB.activeIndex : 0].moves[dc] };
        const o = rt.runTurn(st, aCmd, dCmd, () => (sc.rnd ?? 0.999));
        st = o.nextState ?? o.partialResult;
        const R = o.result ?? o.partialResult; const act = (R?.actions ?? []).find((x) => x.actor === 'a' || x.actorKey === 'a' || x.side === 'a');
        const stg = (f) => nz({ atk: f.stages.atk, def: f.stages.def, spa: f.stages.spa, spd: f.stages.spd, spe: f.stages.spe, accuracy: f.accuracyStages.accuracy === 6 ? 0 : f.accuracyStages.accuracy, evasion: f.accuracyStages.evasion });
        turns.push({ dName: st.b.slot.pokemonId, dLost: dn === st.b.slot.pokemonId ? d0 - st.b.currentHp : null, dHp: st.b.currentHp, aLost: a0 - st.a.currentHp, dStatus: st.b.status.condition, aStatus: st.a.status.condition, dBoosts: stg(st.b), aBoosts: stg(st.a), aTypes: [...st.a.types].sort().join(','), dTypes: [...st.b.types].sort().join(','), aTrans: !!st.a.transformed, aAbChanged: (st.a.effectiveAbilityId ?? null) !== (A[0].slot.ability ?? null) && st.a.slot.pokemonId === A[0].slot.pokemonId, dAbChanged: (st.b.effectiveAbilityId ?? null) !== (st.b.slot.ability ?? null), aItem: st.a.currentItemId ?? null, dItem: st.b.currentItemId ?? null, dVolN: Object.keys(st.b.volatile?.active ?? {}).length, dHaz: hz(st.sideB.hazards), aHaz: hz(st.sideA.hazards), gravity: st.gravityTurnsRemaining !== undefined, terrain: st.field ?? null, aName: st.a.slot.pokemonId, swReq: o.awaitingSelfSwitch ? o.awaitingSelfSwitch.side : null, hits: act ? (act.hitCount ?? null) : null, hitSub: act?.hitSubstitute ?? null, subBroke: act?.substituteBroke ?? null });
      }
    } catch (e) { turns.push({ err: String(e.message).slice(0, 100) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify({ fp, res }));
} finally { await server.close(); }
