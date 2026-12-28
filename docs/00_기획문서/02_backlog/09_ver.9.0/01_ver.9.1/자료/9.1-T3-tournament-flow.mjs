// 사용: 저장소 밖 폴더에서 npm i jsdom 뒤 node 9.1-T3-tournament-flow.mjs <poke-builder 폴더>
// 세션이 tournament·runner·startTournament·resumeTournament·setAiOpponent를 돌려주는 이름이어야 한다. 이름이 다르면 아래 호출만 고친다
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

const mine = SAMPLE_PARTIES.find((p) => p.id === "real-m5-rank3"); const TK="battle-tournament"; const st=(t)=>{const x=s(),v=ls(TK);out(t,"| active",x.tournament.active,"단계",x.runner?.aiLevel??null,"AI상대",x.aiOpponent,"| wins",v?.run?.wins,"lost",v?.run?.lost,"playing",v?.run?.playing,"도전/우승",v?.entries,v?.titles)};
const cnt={};
for (const sd of [1,2,3,4,5,6]) { localStorage.clear(); seed=sd*104729; await mount("free"); await tick(()=>s().setAiOpponent(false)); await tick(()=>s().loadSample("a",mine)); await tick(()=>s().startTournament()); st("시드"+sd+" 시작");
 for(let g=0;g<3;g++){ await startBattle(); const o=opp(); await play(); st("  "+(g+1)+"판 "+s().winner); out("    배너",b().seriesNext?.label); const more=s().tournament.active; const pre=opp(); await tick(()=>b().seriesNext.onNext()); if(!more)break; if(opp()===pre)out("    !!상대 그대로");
  if(g===0){await unmount();await mount("rank");await unmount();await mount("free");await tick(()=>s().resumeTournament());st("  이어하기");out("    내 파티 복원",JSON.stringify(s().setup.a.map(c=>c.slot))===JSON.stringify(mine.slots));} }
 const w=ls(TK).run; cnt[w.wins+(w.lost?"승 탈락":"승 우승")]=(cnt[w.wins+(w.lost?"승 탈락":"승 우승")]??0)+1;
 await tick(()=>s().setAiOpponent(true)); await startBattle(); await play(); out("  이후 자유 대전 배너",b().seriesNext?.label??"(대전 이어하기)", "대회 저장 그대로", JSON.stringify(ls(TK).run)===JSON.stringify(w)); await unmount(); }
// 저장본 2승에서 결승
localStorage.clear(); let wins=0; for(let sd=11;sd<17;sd++){seed=sd*104729;localStorage.clear();await mount("free");await tick(()=>s().loadSample("a",mine));await tick(()=>s().startTournament());await unmount();const v=ls(TK);v.run.wins=2;localStorage.setItem("champions-party-sim."+TK+".v1",JSON.stringify(v));await mount("free");await tick(()=>s().resumeTournament());const lv=s().runner.aiLevel;await startBattle();await play();out("결승 단계",lv,"승자",s().winner,"배너",b().seriesNext?.label,"우승횟수",ls(TK).titles);await unmount();}
await sv.close();process.exit(0);
