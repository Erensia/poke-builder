// 8.5 R1 — S18(moveTypeIn이 스킨 변환 전 타입을 봄) 재평가: 스킨 4종 × moveTypeIn을 쓰는 방어 특성 전수. node r1-skin.mjs <SD 빌드> <저장소>
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const KO = {}; for (const m of fs.readFileSync(SDDIR + "/data/text/ko/abilities.ts", "utf8").matchAll(/^\t(\w+): \{\n\t\tname: "([^"]+)"/gm)) KO[m[2]] = m[1];
const abil = JSON.parse(fs.readFileSync(ROOT + "/src/data/abilities.json", "utf8"));
const defs = abil.filter((a) => JSON.stringify(a).includes("moveTypeIn")).map((a) => a.name).filter((n) => KO[n]);
const skins = ["페어리스킨", "스카이스킨", "프리즈스킨", "드래곤스킨", "일렉트릭스킨"].filter((n) => KO[n] && abil.some((a) => a.name === n));
const Z = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const idName = (id) => { const x = new (createRequire(import.meta.url)(SDDIR + "/dist/sim").Dex.constructor)(); return id; };
const cap = (id) => createRequire(import.meta.url)(SDDIR + "/dist/sim").Dex.abilities.get(id).name;
function sd(a, d, mv) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (sp, ab, m) => [{ name: sp, species: sp, ability: cap(KO[ab] ?? ab), item: "", moves: [m], level: 50, evs: Z, nature: "Serious" }];
  b.randomChance = (n, q) => (q === 100 ? n >= 50 : false); b.randomizer = (x) => x;
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? 99 : rnd(m, n));
  b.setPlayer("p1", { team: t("Snorlax", a, mv) }); b.setPlayer("p2", { team: t("Umbreon", d, "Iron Defense") }); if (b.requestState === "teampreview") b.makeChoices("team 1", "team 1");
  b.makeChoices("move 1", "move 1"); return b.p2.active[0].hp;
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L = (x) => server.ssrLoadModule("/src/lib/" + x);
const data = await L("data.ts"), state = await L("battle/state.ts"), rt = await L("battle/runTurn.ts");
function en(a, d, mv) {
  const side = (sp, ab, m) => ({ slots: [{ pokemonId: sp, moves: [m, null, null, null], ability: ab, item: null, nature: null, points: Z }], movesList: [[data.getMove(m)]] });
  let st = state.createBattleState({ a: side("잠만보", a, mv), b: side("블래키", d, "철벽") });
  for (const q of [st.a, st.b]) q.accuracyStages = { ...q.accuracyStages, accuracy: 6 };
  return rt.runTurn(st, { kind: "move", move: data.getMove(mv) }, { kind: "move", move: data.getMove("철벽") }, () => 0.999).nextState.b.currentHp;
}
const bad = []; let n = 0;
for (const s of skins) for (const d of defs) for (const [mv, mvEn] of [["기가임팩트", "Giga Impact"]]) { n++; let x, y; try { x = sd(s, d, mvEn); } catch (e) { x = "SD오류 " + e.message; } try { y = en(s, d, mv); } catch (e) { y = "엔진오류 " + e.message; } if (x !== y) bad.push(`${s} → ${d}: SD ${x} / 엔진 ${y}`); }
console.log("스킨", skins.join(), "| 방어 특성", defs.length, "| 장면", n, "| 불일치", bad.length); bad.forEach((l) => console.log(" ×", l));
await server.close(); process.exit(0);
