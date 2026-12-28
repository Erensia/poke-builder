// 사용: 저장소 밖 폴더에서 npm i jsdom 뒤 node 9.1-T1-session-compare.mjs <poke-builder 폴더> — 같은 난수로 화면(BattleLogPage)을 실제로 마운트해 대전을 돌리고 저장값·배너를 출력한다
// 고치기 전·후 출력을 비교한다. SEEDS=1,2 로 시드를 바꾸고, MUT=ai|next 는 일부러 틀리게 해 비교가 차이를 잡는지 본다(고친 코드에서만)
import { createRequire } from "node:module"; import { createHash } from "node:crypto"; import path from "node:path"; import { pathToFileURL } from "node:url"; import { JSDOM } from "jsdom";
const root = path.resolve(process.argv[2]), MUT = process.env.MUT; const req = createRequire(root + "/package.json");
const { createServer } = await import(pathToFileURL(path.join(root, "node_modules/vite/dist/node/index.js")).href);
const dom = new JSDOM("<div id=r></div>", { url: "http://localhost/" });
for (const k of ["window", "document", "localStorage", "HTMLElement", "Element", "Node", "Event"]) globalThis[k] = k === "window" ? dom.window : dom.window[k];
dom.window.matchMedia = globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.ResizeObserver = globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame = (f) => setTimeout(f, 0); globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame = clearTimeout;
dom.window.Element.prototype.animate = () => ({ cancel() {}, finished: Promise.resolve(), addEventListener() {} }); dom.window.Element.prototype.scrollIntoView = () => {};
globalThis.IS_REACT_ACT_ENVIRONMENT = true; const T0 = 1.79e12; Date.now = () => T0;
let seed = 1; Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const plug = { name: "h", enforce: "pre", transform(c, id) {
  if (id.endsWith("/battleLog/BattleBoard.tsx")) return "export function BattleBoard(p){globalThis.__b=p;return null}";
  if (id.endsWith("/BattleLogPage.tsx")) return c.replace("const session = useBattleLogSession(mode);", "const session = useBattleLogSession(mode); globalThis.__s = session;").replace(MUT === "next" ? "runner.next()" : "\0", "runner.current");
  if (MUT === "ai" && id.endsWith("useBattleLogSession.ts")) return c.replace("aiLevel: runner?.aiLevel ?? null", "aiLevel: null");
 } };
const sv = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error", plugins: [plug] });
const React = req("react"), { act } = React, { createRoot } = req("react-dom/client");
const { BattleLogPage } = await sv.ssrLoadModule("/src/components/BattleLogPage.tsx"); const { chooseAiAction } = await sv.ssrLoadModule("/src/lib/battle/ai/index.ts"); const { SAMPLE_PARTIES } = await sv.ssrLoadModule("/src/lib/data.ts");
const s = () => globalThis.__s, b = () => globalThis.__b; let r;
const h = (x) => createHash("sha1").update(JSON.stringify(x ?? null)).digest("hex").slice(0, 10);
const ls = (k) => JSON.parse(localStorage.getItem("champions-party-sim." + k + ".v1")); const out = (...a) => console.log(...a);
const mount = async (mode) => { r = createRoot(document.getElementById("r")); await act(async () => r.render(React.createElement(BattleLogPage, { mode, key: mode }))); };
const unmount = async () => act(async () => r.unmount()); const tick = async (f) => { await act(async () => { f(); await new Promise((z) => setImmediate(z)); }); };
const opp = () => s().setup.b.map((c) => c.slot?.pokemonId).join(",");
async function startBattle() { await tick(() => s().handleProceed()); if (s().selecting) { for (const i of [0, 1, 2]) if (!s().selection.a.includes(i) && s().selection.a.length < 3) await tick(() => s().toggleSelection("a", i)); await tick(() => s().startBattleWith(s().selection)); } if (!s().battleState) throw Error("시작 실패"); }
async function play(max = 400) { for (let n = 0; n < max && !s().winner; n++) { const x = s();
  if (x.pendingPivot?.side === "a") await tick(() => x.resolvePivot(x.switchableIndices("a")[0]));
  else if (x.pendingForcedSwitch?.a) await tick(() => x.resolveForcedSwitch("a", x.switchableIndices("a")[0]));
  else { const d = x.isStruggling("a") ? null : chooseAiAction(x.battleState, "a", 0.5, { legalMoveIds: x.activeMoveIds("a").filter((m) => m && !x.moveRestrictionMessage("a", m)) }).action; // 사람 쪽은 평가식 AI가 대신 고른다
    const pick = !d ? null : d.kind === "switch" ? { kind: "switch", toIndex: d.toIndex } : { kind: "move", moveId: d.move.id }; await tick(() => x.setSelected((p) => ({ ...p, a: pick }))); await tick(() => s().playTurn()); } } }
const report = (t) => out(t, "| 승자", s().winner, "턴", s().log.at(-1)?.turnNumber, "| 로그", h(s().log), "| 배너", b().seriesNext?.label ?? "(대전 이어하기)", h(b().seriesNext?.note), "| 결과카드", !!b().resultExtra, "| 프런티어", h(ls("battle-frontier")), "연승", ls("battle-frontier")?.streak, "| 랭크", h(ls("battle-rank")), "승패", ls("battle-rank")?.state.wins, ls("battle-rank")?.state.losses, "| 학습", h(ls("ai-memory")), h(ls("ai-memory-rank")));
const mine = SAMPLE_PARTIES.find((p) => p.id === "real-m5-rank3"); let wins = {};
for (const sd of (process.env.SEEDS ?? "1,2,3,4").split(",").map(Number)) for (const kind of ["free", "frontier", "rank"]) {
  localStorage.clear(); seed = sd * 7919; if (kind === "rank" && sd % 2 === 0) { const { EMPTY_RANK_SAVE } = await sv.ssrLoadModule("/src/lib/battleRankSave.ts"); localStorage.setItem("champions-party-sim.battle-rank.v1", JSON.stringify({ ...EMPTY_RANK_SAVE, state: { ...EMPTY_RANK_SAVE.state, rating: 1700, maxRating: 1700 } })); }
  await mount(kind === "rank" ? "rank" : "free"); await tick(() => s().loadSample("a", mine));
  if (kind === "free") await tick(() => s().loadSample("b", SAMPLE_PARTIES[sd]));
  else await tick(() => { s().setFrontierSelection(null); s().loadSample("b", (kind === "rank" ? s().rank : s().series).start()); });
  for (let g = 1; g <= 3; g++) { await startBattle(); out(`시드${sd} ${kind} ${g}판 상대`, opp(), "선출", s().selection.a.join(""), "진행표시", ls("battle-frontier")?.pendingId, ls("battle-rank")?.pendingId); await play(); report("   끝"); wins[kind + s().winner] = (wins[kind + s().winner] ?? 0) + 1;
    await tick(() => (b().seriesNext ? b().seriesNext.onNext() : b().resetToSetup())); }
  await startBattle(); await play(2); const cut = !s().winner; await unmount(); await mount(kind === "rank" ? "free" : "rank"); out("   대전 중 다른 탭 이동 → 정산", cut, "| 프런티어", ls("battle-frontier")?.pendingId, ls("battle-frontier")?.streak, h(ls("battle-frontier")), "| 랭크", ls("battle-rank")?.pendingId, ls("battle-rank")?.history[0]?.result, h(ls("battle-rank"))); await unmount();
}
out("집계", JSON.stringify(wins)); await sv.close(); process.exit(0);
