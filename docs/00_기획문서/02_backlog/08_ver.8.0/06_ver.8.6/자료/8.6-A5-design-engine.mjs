import { pathToFileURL } from "node:url"; import { createRequire } from "node:module"; import { readFileSync } from "node:fs"; import path from "node:path";
const [root, scenes, patch] = process.argv.slice(2); const { S } = createRequire(import.meta.url)(path.resolve(scenes));
const { createServer } = await import(pathToFileURL(root + "/node_modules/vite/dist/node/index.js"));
const rep = (code, a, b) => { if (!code.includes(a)) throw new Error("patch miss " + a); return code.replace(a, () => b); };
const plugin = { name: "a5", enforce: "pre", transform(code, id) {
  if (!id.endsWith("battle/mirroredEffects.ts")) return;
  code = code.replace(/\r\n/g, "\n");
  // 1) 확률을 굴려 통과한 항목만 적용
  code = rep(code, "  const defenderAccuracyBeforeChange = c.defender.accuracyStages.accuracy;\n", "");
  code = rep(code, `applyMoveAccuracyEvasionChanges(c.attacker.accuracyStages, contraryMoveFor(c.effectiveMove, c.attacker), "self"`, `applyMoveAccuracyEvasionChanges(c.attacker.accuracyStages, contraryMoveFor({ ...c.effectiveMove, statChanges: c.rolledStatChanges }, c.attacker), "self"`);
  code = rep(code, `contraryMoveFor(c.effectiveMove, c.defender, c.defenderAbility), "opponent", {\n        userTypes: c.attacker.types,\n      });\n  // 날카로운눈`, `contraryMoveFor({ ...c.effectiveMove, statChanges: c.rolledStatChanges }, c.defender, c.defenderAbility), "opponent", {\n        userTypes: c.attacker.types,\n      });\n  // 날카로운눈`);
  code = rep(code, `  if (c.defenderAbility?.blocksOpponentAccuracyDrops && c.defender.accuracyStages.accuracy < defenderAccuracyBeforeChange) {\n    c.defender.accuracyStages = { ...c.defender.accuracyStages, accuracy: defenderAccuracyBeforeChange };\n  }\n`, "");
  // 2) 차단·반사
  code = rep(code, "  // 막말내뱉기 교체(fix-108", `  const attackerAccBeforeReflect = c.attacker.accuracyStages;
  const blocksAll = blockedStats?.length === 5;
  for (const key of ["accuracy", "evasion"] as const) {
    const before = c.defenderAccuracyStagesBeforeChange[key];
    const drop = before - c.defender.accuracyStages[key];
    if (drop <= 0) continue;
    const keen = key === "accuracy" && c.defenderAbility?.blocksOpponentAccuracyDrops;
    if (reflects) {
      c.defender.accuracyStages = { ...c.defender.accuracyStages, [key]: before };
      const a = abilityOf(c.attacker);
      if (statDropBlockStatsOf(c.attacker, a)?.length === 5 || (key === "accuracy" && a?.blocksOpponentAccuracyDrops)) continue;
      const was = c.attacker.accuracyStages[key];
      c.attacker.accuracyStages = { ...c.attacker.accuracyStages, [key]: Math.max(-6, Math.min(6, was + contraryDelta(c.attacker, -drop))) };
      if (was > c.attacker.accuracyStages[key]) { c.reflectedStatDropAbilityName = c.defenderAbility!.name; c.reflectedStatDrops.push({ stat: key as any, delta: was - c.attacker.accuracyStages[key] }); }
    } else if (blocksAll || keen) c.defender.accuracyStages = { ...c.defender.accuracyStages, [key]: before };
  }
  // 막말내뱉기 교체(fix-108`);
  code = rep(code, "countLoweredStats(c.attackerStagesAfterOwnChange, c.attacker.stages)", "countLoweredStats(c.attackerStagesAfterOwnChange, c.attacker.stages, attackerAccBeforeReflect, c.attacker.accuracyStages)");
  return code;
} };
const server = await createServer({ root, plugins: patch ? [plugin] : [], server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pokemon = JSON.parse(readFileSync(root + "/src/data/pokemon.json", "utf8"));
  const pid = (n) => pokemon.find((p) => p.name === n).id;
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const out = {};
  for (const [n, A, B, m, r] of S) {
    const side = (x, mv) => { const list = [[x, mv], [{ sp: ["아머까오"], ab: ["프레셔"] }, "광합성"]];
      return { slots: list.map(([p, v]) => ({ pokemonId: pid(p.sp[0]), moves: [v, null, null, null], ability: p.ab[0], item: null, nature: null, points: pts })), movesList: list.map(([, v]) => [data.getMove(v)]) }; };
    let st = state.createBattleState({ a: side(A, m[0]), b: side(B, "광합성") });
    st = rt.runTurn(st, { kind: "move", move: data.getMove(m[0]) }, { kind: "move", move: data.getMove("광합성") }, () => r).nextState;
    const K = { accuracy: "accuracy", evasion: "evasion" };
    const sh = (p) => Object.entries({ ...p.stages, ...p.accuracyStages }).filter(([, v]) => v).map(([k, v]) => (K[k] ?? k) + (v > 0 ? "+" : "") + v).join(" ") || "-";
    out[n] = sh(st.a) + " | " + sh(st.b);
  }
  console.log(JSON.stringify(out));
} finally { await server.close(); }
