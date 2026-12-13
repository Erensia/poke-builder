// SD(965a535) vs 엔진 장면 비교 도구. 사용: node cmp.mjs <SD 빌드> <저장소> <장면 파일.mjs> [장면 id 부분일치]
// 장면 파일은 export default [{ id, a:[mon...], b:[mon...], turns:[[aChoice,bChoice,...]], sd?:(battle)=>void, en?:(state,E)=>void }].
// mon = { s:[ko,en], a:[ko,en], item?:[ko,en], moves:[[ko,en]...], hp?:비율, status?:"slp"|... }. choice = "m1".."m4" | "s2"(교체) | "d"(기본). 최대 난수·급소 없음.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT, FILE, ONLY] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const scenes = (await import(pathToFileURL(FILE).href)).default;

const team = (m) => `${m.s[1]}${m.item ? " @ " + m.item[1] : ""}\nAbility: ${m.a[1]}\nLevel: 50\nEVs: 0 HP\n${m.moves.map((x) => "- " + x[1]).join("\n")}`;
const ABBR = (s) => s.replace(/p[12]a: /g, "").replace(/\|\[from\][^|]*/g, "").replace(/\|\d+\/\d+[^|]*/, "");
const KEEP = /^\|(move|-fail|-immune|cant|-activate|-boost|-unboost|-ability|-enditem|-item|-heal|-damage|-status|-start|-end|-miss|-hint|switch|faint|-sidestart|-weather|-fieldstart|-block|-transform)\|/;

function runSD(sc) {
  const b = new Battle({ formatid: "gen9championsbssregmc", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { team: Teams.import(sc.a.map(team).join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import(sc.b.map(team).join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d;
  b.randomChance = sc.miss ? (n, m) => (n === 1 && (m === 24 || m === 8) ? false : n >= 100) : (n, m) => !(n === 1 && (m === 24 || m === 8));
  for (const [side, list] of [[b.p1, sc.a], [b.p2, sc.b]]) list.forEach((m, i) => { const p = side.pokemon[i]; if (m.hp) p.sethp(Math.max(1, Math.floor(p.maxhp * m.hp))); if (m.status) p.setStatus(m.status); });
  sc.sd?.(b);
  const out = [];
  const ch = (c) => (c === "d" ? "default" : c.startsWith("m") ? `move ${c.slice(1)}` : `switch ${c.slice(1).split("/")[0]}`);
  for (const [ca, cb] of sc.turns) {
    const n0 = b.log.length;
    b.makeChoices(ch(ca), ch(cb));
    for (let g = 0; b.requestState === "switch" && g < 3; g++) {
      const need = [b.p1, b.p2].map((s) => !!s.activeRequest?.forceSwitch);
      b.makeChoices(need[0] ? "switch 2" : "default", need[1] ? "switch 2" : "default");
    }
    const f = (p) => `${p.species.name}${p.transformed ? "(T)" : ""}${p.illusion ? "(ill:" + p.illusion.species.name + ")" : ""} ${p.hp}/${p.maxhp}${p.status ? " " + p.status : ""}${p.item ? " @" + p.item : ""}${Object.entries(p.boosts).filter(([, v]) => v).map(([k, v]) => ` ${k}${v > 0 ? "+" : ""}${v}`).join("")} pp${p.moveSlots.map((m) => m.pp).join(",")}`;
    out.push(`a[${f(b.p1.active[0])}] b[${f(b.p2.active[0])}] :: ${b.log.slice(n0).filter((l) => KEEP.test(l)).map(ABBR).join(" ")}`);
  }
  return out;
}

const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const E = { data: await server.ssrLoadModule("/src/lib/data.ts"), state: await server.ssrLoadModule("/src/lib/battle/state.ts"), rt: await server.ssrLoadModule("/src/lib/battle/runTurn.ts"), sw: await server.ssrLoadModule("/src/lib/battle/switching.ts") };

function runEN(sc) {
  const mk = (m) => ({ slot: { pokemonId: m.s[0], moves: [...m.moves.map((x) => x[0]), null, null, null, null].slice(0, 4), ability: m.a[0], item: m.item?.[0] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: m.moves.map((x) => E.data.getMove(x[0])), src: m });
  const A = sc.a.map(mk), D = sc.b.map(mk);
  for (const m of [...A, ...D]) if (m.moves.some((x) => !x)) throw new Error("기술 데이터 없음 " + m.slot.moves);
  const rnd = () => 0.999;
  let st = E.state.createBattleState({ a: { slots: A.map((m) => m.slot), movesList: A.map((m) => m.moves) }, b: { slots: D.map((m) => m.slot), movesList: D.map((m) => m.moves) } }, rnd);
  for (const [side, list] of [["sideA", sc.a], ["sideB", sc.b]]) list.forEach((m, i) => { const f = st[side].party[i]; if (m.hp) f.currentHp = Math.max(1, Math.floor(f.maxHp * m.hp)); if (m.status === "slp") f.status = { condition: "sleep", turnsElapsed: 0 }; });
  sc.en?.(st, E);
  const who = (side) => (side.party ? side.party[side.activeIndex] : side);
  const act = (list, side, c, st2) => {
    if (c === "d") return { kind: "move", move: list[0].moves[0] };
    if (c.startsWith("s")) return { kind: "switch", toIndex: Number(c.slice(1).split("/").pop()) - 1 };
    const f = who(st2[side === "a" ? "sideA" : "sideB"]);
    const idx = Number(c.slice(1)) - 1;
    const id = f.slot.moves[idx];
    return { kind: "move", move: (side === "a" ? A : D)[st2[side === "a" ? "sideA" : "sideB"].activeIndex].moves.find((x) => x.id === id) ?? E.data.getMove(id) };
  };
  const out = [];
  for (const [ca, cb] of sc.turns) {
    if (!sc.miss) { st.a.accuracyStages.accuracy = 6; st.b.accuracyStages.accuracy = 6; }
    let o = E.rt.runTurn(st, act(A, "a", ca, st), act(D, "b", cb, st), rnd);
    for (let g = 0; ("awaitingSelfSwitch" in o || o.forcedSwitch) && g < 4; g++) {
      if ("awaitingSelfSwitch" in o) o = E.rt.resumeTurn(o._ctx, 1);
      else {
        let s2 = o.nextState;
        for (const k of ["a", "b"]) if (o.forcedSwitch?.[k]) s2 = E.sw.applySwitch(s2, k, s2[k === "a" ? "sideA" : "sideB"].party.findIndex((f, i) => i !== s2[k === "a" ? "sideA" : "sideB"].activeIndex && f.currentHp > 0)).nextState;
        o = { nextState: s2, result: o.result };
      }
    }
    st = o.nextState;
    const f = (p) => `${p.slot.pokemonId}${p.transformed ? "→" + p.transformedIntoPokemonId : ""}${p.illusionAs ? "(일루전:" + p.illusionAs + ")" : ""} ${p.currentHp}/${p.maxHp}${p.status?.condition && p.status.condition !== "none" ? " " + p.status.condition : ""}${p.currentItemId ? " @" + p.currentItemId : ""}${Object.entries(p.stages).filter(([, v]) => v).map(([k, v]) => ` ${k}${v > 0 ? "+" : ""}${v}`).join("")} pp${p.slot.moves.filter(Boolean).map((m) => p.remainingPp?.[m]).join(",")}`;
    const acts = (o.result?.actions ?? []).map((x) => `${x.actor}:${x.move?.name}${x.sleepTalkCalledMoveName ? "(잠꼬대)" : ""}${x.copycatCalledMoveName ? "(흉내)" : ""}${x.blockedReason ? "[" + x.blockedReason + (x.moveRestrictionKind ? ":" + x.moveRestrictionKind : "") + "]" : x.hit === false ? "[빗나감/무효]" : ""}${x.damage ? "(" + x.damage + ")" : ""}`);
    out.push(`a[${f(who(st.sideA))}] b[${f(who(st.sideB))}] :: ${acts.join(" ")}` + (process.env.MSG ? "\n      msg: " + JSON.stringify([...(st.entryAnnouncements ?? []).splice(0), ...(o.result?.switches ?? []).map((w) => w.side + ":" + w.outPokemonId + ">" + w.inPokemonId + " " + (w.entryMessages ?? []).join("/"))]) : ""));
  }
  return out;
}

for (const sc of scenes) {
  if (ONLY && !sc.id.includes(ONLY)) continue;
  console.log(`\n## ${sc.id}`);
  let sd, en;
  try { sd = runSD(sc); } catch (e) { sd = ["ERR " + e.stack.split("\n").slice(0, 2).join(" ")]; }
  try { en = runEN(sc); } catch (e) { en = ["ERR " + e.stack.split("\n").slice(0, 3).join(" ")]; }
  sd.forEach((l, i) => console.log(`  T${i + 1} SD ${l}`));
  en.forEach((l, i) => console.log(`  T${i + 1} EN ${l}`));
}
await server.close();
