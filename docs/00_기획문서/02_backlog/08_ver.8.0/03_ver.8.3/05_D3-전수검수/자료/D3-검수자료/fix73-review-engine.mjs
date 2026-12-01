// node fx73-en.mjs — 엔진 쪽
import { createServer } from "file:///home/claude/src/pb/node_modules/vite/dist/node/index.js";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { S } = require(process.env.SCEN || "./fx73-scen.cjs");
const root = process.env.PB || "/home/claude/src/pb";
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const mon = (m) => ({ slot: { pokemonId: m.sp[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.ab[0], item: m.item ? m.item[0] : null, nature: null, points: pts() }, moves: m.moves.map((x) => { const v = data.getMove(x[0]); if (!v) throw new Error("기술 없음 " + x[0]); return v; }) });
  const res = {};
  for (const sc of S) {
    const A = sc.a.map(mon), D = sc.d.map(mon);
    const turns = [];
    let st;
    const cmd = (c, side, list) => c === "s" ? { kind: "switch", toIndex: st[side].activeIndex === 0 ? 1 : 0 } : typeof c === "number" ? { kind: "move", move: list[st[side].activeIndex].moves[c] } : { kind: "move", move: list[st[side].activeIndex].moves[c.m], mega: !!c.mega };
    try {
      st = state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } });
      st.a.accuracyStages = { accuracy: 6, evasion: 0 }; st.b.accuracyStages = { accuracy: 6, evasion: 0 };
      if (sc.sun) { st.weather = "쾌청"; st.weatherTurnsRemaining = 5; }
      if (sc.aHp) st.a.currentHp = sc.aHp;
      for (const [ac, dc] of sc.plan) {
        const o = rt.runTurn(st, cmd(ac, "sideA", A), cmd(dc, "sideB", D), () => 0.999);
        st = o.nextState ?? o.partialResult;
        const r = o.result ?? o;
        const eot = (r.endOfTurn ?? []).filter((e) => e.abilityWeatherDamage || e.statusDamage || e.burnDamage || e.fainted).map((e) => `${e.actor}:${e.abilityWeatherDamageAbilityName ?? ""}${e.abilityWeatherDamage ?? ""}${e.fainted ? "(기절)" : ""}${Object.keys(e).filter((k) => /Damage$/.test(k) && k !== "abilityWeatherDamage").map((k) => " " + k + "=" + e[k]).join("")}`);
        const ab = (f) => data.getAbility(f.effectiveAbilityId ?? f.slot.ability)?.name;
        const nm = (f) => f.megaForm ?? f.activeMegaForm ?? f.slot.activeMegaForm ?? f.slot.pokemonId;
        turns.push({ a: `${nm(st.a)}(${ab(st.a)}) ${st.a.currentHp}/${st.a.maxHp}`, d: `${nm(st.b)}(${ab(st.b)}) ${st.b.currentHp}/${st.b.maxHp}`, w: st.weather ?? "-", eot });
      }
    } catch (e) { turns.push({ err: String(e.stack).slice(0, 300) }); }
    res[sc.id] = turns;
  }
  console.log(JSON.stringify(res));
} finally { await server.close(); }
