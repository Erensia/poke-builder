// node 8.6-A9-design-engine.mjs <poke-builder> <장면.cjs> <sd.json> [patch]  — a의 types(·추가 타입)를 Showdown과 비교
import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import path from "node:path";
const [root, scenes, sdPath, patch] = process.argv.slice(2);
const { S, A, B } = createRequire(import.meta.url)(path.resolve(scenes)); const sd = JSON.parse(readFileSync(sdPath, "utf8"));
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js"));
const rep = (code, a, b) => { if (!code.includes(a)) throw new Error("patch miss " + a); return code.replace(a, () => b); };
const plugin = { name: "a9", enforce: "pre", transform(code, id) {
  if (id.endsWith("battle/state.ts")) return rep(code.replace(/\r\n/g, "\n"), "if (before !== abilityId) fighter.slowStartTurnsLeft = undefined;", "if (before !== abilityId) fighter.slowStartTurnsLeft = fighter.proteanActivatedSinceSwitchIn = undefined;");
  if (!id.endsWith("battle/preHitEffects.ts")) return;
  code = code.replace(/\r\n/g, "\n");
  const from = code.indexOf("  if (\n    c.attackerAbility?.changesUserTypeToMoveType");
  const to = code.indexOf("  // 대검돌격(Move.glaiveRush): 실제로 이 기술을 쓰면");
  if (from < 0 || to < 0) throw new Error("patch miss block");
  code = code.slice(0, from) + `  if (!failsBeforePrepareHit(c)) applyProtean(c, c.effectiveMove);

` + code.slice(to);
  code = rep(code, "function recordUsageEffects(c: PreHitCtx) {", `function applyProtean(c: PreHitCtx, move: Move) {
  const type = move.type;
  if (!c.attackerAbility?.changesUserTypeToMoveType || !type || c.attacker.proteanActivatedSinceSwitchIn) return;
  if (c.attacker.types.length === 1 && c.attacker.types[0] === type) return;
  c.attacker.types = [type];
  c.attacker.addedType = undefined;
  c.attacker.proteanActivatedSinceSwitchIn = true;
  c.changedOwnTypeTo = type;
  c.changedOwnTypeAbilityName = c.attackerAbility.name;
}

function failsBeforePrepareHit(c: PreHitCtx): boolean {
  const m = c.effectiveMove;
  if (m.restSleep && restFailure(c.state, c.attacker, c.attackerAbility)) return true;
  if (m.counters && !c.attacker.damageTakenThisTurn?.[m.counters]) return true;
  const lastToAct = c.instructed ? !c.instructed.actionsRemain : c.movesSecond || c.defenderMove.id === "__switch_pass__";
  return !!m.protectEffect && m.protectEffect !== "destinyBond" && lastToAct;
}

function recordUsageEffects(c: PreHitCtx) {`);
  // 2턴 기술 준비 턴
  code = rep(code, "      c.attacker.chargingMoveId = c.move.id;\n      return { value: {", "      c.attacker.chargingMoveId = c.move.id;\n      applyProtean(c, c.move);\n      return { value: {\n        changedOwnTypeTo: c.changedOwnTypeTo,\n        changedOwnTypeAbilityName: c.changedOwnTypeAbilityName,");
  // 사이코필드
  code = rep(code, 'return { value: c.blocked("psychicFieldPriority") };', 'applyProtean(c, c.move);\n    return { value: c.blocked("psychicFieldPriority", 0, { changedOwnTypeTo: c.changedOwnTypeTo, changedOwnTypeAbilityName: c.changedOwnTypeAbilityName }) };');
  code = rep(code, "const blockedByPriority = () => ({ value: c.blocked(reason!) });", 'const blockedByPriority = () => { if (reason === "psychicFieldPriority") applyProtean(c, c.move); return { value: c.blocked(reason!, 0, { changedOwnTypeTo: c.changedOwnTypeTo, changedOwnTypeAbilityName: c.changedOwnTypeAbilityName }) }; };');
  return code.replace('import { computeTurnOrderSpeed', 'import { restFailure } from "./statusBlock";\nimport { computeTurnOrderSpeed');
} };
const EN = { Normal: "노말", Fire: "불꽃", Water: "물", Grass: "풀", Electric: "전기", Ice: "얼음", Fighting: "격투", Poison: "독", Ground: "땅", Flying: "비행", Psychic: "에스퍼", Bug: "벌레", Rock: "바위", Ghost: "고스트", Dragon: "드래곤", Dark: "악", Steel: "강철", Fairy: "페어리" };
const server = await createServer({ root, plugins: patch ? [plugin] : [], server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const diff = [], err = []; let n = 0;
  for (const s of S) {
    const want = sd[s.n];
    if (typeof want === "string") { err.push(`${s.n} SD ${want}`); continue; }
    const side = (p, ab, i) => { const m = [...new Set(s.t.map((t) => t[i]).filter((x) => x !== 1))]; if (!m.length) m.push("광합성"); if (i === 0 && s.n.startsWith("17")) m.push("무릎차기");
      const list = [[p, ab, m], ["아머까오", "프레셔", ["광합성"]]];
      return { slots: list.map(([p, ab, m]) => ({ pokemonId: data.getPokemon(p).id, moves: [...m, null, null, null, null].slice(0, 4), ability: ab, item: null, nature: null, points: pts })), movesList: list.map(([, , m]) => m.map((x) => data.getMove(x))) }; };
    try {
      let st = state.createBattleState({ a: side(s.a, A[s.a][2], 0), b: side(s.b, B[s.b][2], 1) });
      const got = [];
      st.b.maxHp = st.b.currentHp = 9999;
      for (let i = 0; i < want.length; i++) {
        const act = (m) => (m === 1 ? { kind: "switch", toIndex: 1 } : { kind: "move", move: data.getMove(m) });
        st = rt.runTurn(st, act(s.t[i][0]), act(s.t[i][1]), () => s.r).nextState;
        got.push(st.a.types.join("/"));
      }
      n++;
      const w = want.map((x) => x.split("/").map((t) => EN[t] ?? t).join("/"));
      if (JSON.stringify(got) !== JSON.stringify(w)) diff.push(`${s.n}\n    SD   ${w.join(" → ")}\n    엔진 ${got.join(" → ")}`);
    } catch (e) { err.push(`${s.n} 엔진 ${e.message.slice(0, 120)}`); }
  }
  console.log(`장면 ${n}, 다름 ${diff.length}, 오류 ${err.length}`);
  console.log(diff.join("\n")); console.log(err.join("\n"));
} finally { await server.close(); }
