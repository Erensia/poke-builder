// 8.5 B9 설계 — 죽기살기 Showdown(bbd68c4f) vs 엔진 장면 대조. 저장소 루트에서: node b9-design-scenes.mjs <SD 빌드> <저장소>
// 상태(HP·대타)를 직접 넣고 a가 죽기살기, b가 지정 기술을 1턴 쓴 뒤를 비교한다.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Teams } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const SP = { 엘풍: "Whimsicott", 캥카: "Kangaskhan", 잠만보: "Snorlax", 팬텀: "Gengar", 따라큐: "Mimikyu", 한카리아스: "Garchomp", 갑주무사: "Golisopod", 브리두라스: "Archaludon", 무장조: "Skarmory", 할비롱: "Drampa" };
const AB = { 짓궂은마음: "Prankster", 틈새포착: "Infiltrator", 배짱: "Scrappy", 부자유친: "Parental Bond", 먹보: "Gluttony", 저주받은바디: "Cursed Body", 탈: "Disguise", 까칠한피부: "Rough Skin", 위기회피: "Emergency Exit", 지구력: "Stamina", 깨어진갑옷: "Weak Armor", 발끈: "Berserk" };
const IT = { 울퉁불퉁멧: "Rocky Helmet", 레드카드: "Red Card", 탈출버튼: "Eject Button", 자뭉열매: "Sitrus Berry", 생명의구슬: "Life Orb", 조개껍질방울: "Shell Bell" };
const MV = { 죽기살기: "Endeavor", 칼춤: "Swords Dance", 방어: "Protect", 카운터: "Counter" };
const U = { sp: "엘풍", ab: "짓궂은마음" }, LAX = { sp: "잠만보", ab: "먹보" };
// aHp/dHp = 턴 시작 HP, sub = b 대타 HP
const S = [
  ["1 대타가 피해보다 크면 대타만 깎임", U, LAX, { aHp: 100, dHp: 120, sub: 40 }],
  ["2 대타가 피해보다 작으면 깨지고 본체는 그대로", U, LAX, { aHp: 30, dHp: 150, sub: 40 }],
  ["3 대타 뒤 본체 HP가 내 HP 이하면 실패", U, LAX, { aHp: 100, dHp: 90, sub: 40 }],
  ["4 틈새포착은 대타를 지나 본체", { sp: "엘풍", ab: "틈새포착" }, LAX, { aHp: 30, dHp: 150, sub: 40 }],
  ["5 대타 없음(기존 동작)", U, LAX, { aHp: 30, dHp: 150 }],
  ["6 고스트는 무효", U, { sp: "팬텀", ab: "저주받은바디" }, { aHp: 30 }],
  ["7 배짱은 고스트에게 통함", { sp: "캥카", ab: "배짱" }, { sp: "팬텀", ab: "저주받은바디" }, { aHp: 30 }],
  ["8 방어", U, LAX, { aHp: 30, dm: "방어" }],
  ["9 탈", U, { sp: "따라큐", ab: "탈" }, { aHp: 20 }],
  ["9b 노말 무효 탈(배짱)", { sp: "캥카", ab: "배짱" }, { sp: "따라큐", ab: "탈" }, { aHp: 20 }],
  ["10 까칠한피부", U, { sp: "한카리아스", ab: "까칠한피부" }, { aHp: 40 }],
  ["11 울퉁불퉁멧", U, { ...LAX, item: "울퉁불퉁멧" }, { aHp: 40 }],
  ["12 대타 + 울퉁불퉁멧", U, { ...LAX, item: "울퉁불퉁멧" }, { aHp: 40, sub: 40 }],
  ["13 지구력", U, { sp: "브리두라스", ab: "지구력" }, { aHp: 30 }],
  ["14 깨어진갑옷", U, { sp: "무장조", ab: "깨어진갑옷" }, { aHp: 30 }],
  ["15 위기회피", U, { sp: "갑주무사", ab: "위기회피" }, { aHp: 30 }],
  ["16 레드카드", U, { ...LAX, item: "레드카드" }, { aHp: 30 }],
  ["17 탈출버튼", U, { ...LAX, item: "탈출버튼" }, { aHp: 30 }],
  ["18 자뭉열매", U, { ...LAX, item: "자뭉열매" }, { aHp: 30 }],
  ["19 카운터로 되받기", U, LAX, { aHp: 90, dm: "카운터" }],
  ["20 부자유친은 한 번만", { sp: "캥카", ab: "부자유친" }, LAX, { aHp: 30, dHp: 150 }],
  ["21 생명의구슬 반동", { ...U, item: "생명의구슬" }, LAX, { aHp: 40 }],
  ["22 조개껍질방울 회복", { ...U, item: "조개껍질방울" }, LAX, { aHp: 40 }],
  ["23 발끈", U, { sp: "할비롱", ab: "발끈" }, { aHp: 30 }],
  ["24 대타 없이 상대 HP가 더 적으면 실패", U, LAX, { aHp: 100, dHp: 90 }],
];
const bench = { sp: "잠만보", ab: "먹보" };
function sd([, A, D, p]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x, mv) => `${SP[x.sp]}${x.item ? " @ " + IT[x.item] : ""}\nAbility: ${AB[x.ab]}\nLevel: 50\n- ${MV[mv]}\n- ${MV["칼춤"]}`;
  b.setPlayer("p1", { team: Teams.import([t(A, "죽기살기"), t(bench, "칼춤")].join("\n\n")) });
  b.setPlayer("p2", { team: Teams.import([t(D, p.dm ?? "칼춤"), t(bench, "칼춤")].join("\n\n")) });
  if (b.requestState === "teampreview") b.makeChoices("default", "default");
  b.randomizer = (d) => d; b.randomChance = (n, d) => !(n === 1 && (d === 24 || d === 8 || d === 10));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (p.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = p.sub; }
  if (p.aHp) a.sethp(p.aHp);
  if (p.dHp) d.sethp(p.dHp);
  b.makeChoices("move 1", "move 1");
  for (let i = 0; i < 3 && b.requestState === "switch"; i++) { for (const s of b.sides) if (s.activeRequest?.forceSwitch) s.choose("switch 2"); if (b.allChoicesDone()) b.commitChoices(); }
  const out = (x) => b.sides[x === a ? 0 : 1].active[0] !== x;
  return { aHp: a.hp, dHp: d.hp, sub: out(d) ? null : d.volatiles.substitute?.hp ?? null, dDef: out(d) ? "-" : d.boosts.def, dSpe: out(d) ? "-" : d.boosts.spe, dOut: out(d), aOut: out(a), item: D.item ? !d.item : false, spa: out(d) ? "-" : d.boosts.spa, fail: a.moveLastTurnResult === false };
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const data = await server.ssrLoadModule("/src/lib/data.ts"), state = await server.ssrLoadModule("/src/lib/battle/state.ts"), rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts"), mf = await server.ssrLoadModule("/src/lib/battle/moveFailure.ts");
function en([, A, D, p]) {
  const mk = (x, mv) => { if (!data.getPokemon(x.sp) || (x.item && !data.getItem(x.item)) || (x.ab && !data.getAbility(x.ab))) throw Error("데이터 " + x.sp + x.item + x.ab); return { slot: { pokemonId: x.sp, moves: [mv, "칼춤", null, null], ability: x.ab, item: x.item ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: [data.getMove(mv), data.getMove("칼춤")] }; };
  const As = [mk(A, "죽기살기"), mk(bench, "칼춤")], Ds = [mk(D, p.dm ?? "칼춤"), mk(bench, "칼춤")];
  const side = (l) => ({ slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) });
  let st = state.createBattleState({ a: side(As), b: side(Ds) });
  if (p.sub) st.b.substituteHp = p.sub;
  if (p.aHp) st.a.currentHp = p.aHp;
  if (p.dHp) st.b.currentHp = p.dHp;
  st.a.accuracyStages.accuracy = 6;
  let o = rt.runTurn(st, { kind: "move", move: data.getMove("죽기살기") }, { kind: "move", move: data.getMove(p.dm ?? "칼춤") }, () => 0.999);
  const first = o.result;
  for (let i = 0; i < 3 && o.awaitingSelfSwitch; i++) o = rt.resumeTurn(o._ctx, 1);
  if (!o.result.actions.some((x) => x.actor === "a")) o.result.actions.push(...first.actions);
  st = o.nextState;
  const a = st.sideA.party[0], d = st.sideB.party[0], aOut = st.sideA.activeIndex !== 0, dOut = st.sideB.activeIndex !== 0;
  return { aHp: a.currentHp, dHp: d.currentHp, sub: dOut ? null : d.substituteHp ?? null, dDef: dOut ? "-" : d.stages.def, dSpe: dOut ? "-" : d.stages.spe, dOut, aOut, item: D.item ? d.itemConsumed || !d.currentItemId : false, spa: dOut ? "-" : d.stages.spa, fail: mf.actionFailed(o.result.actions.find((x) => x.actor === "a")) };
}
let bad = 0;
for (const sc of S) {
  const s = sd(sc), e = en(sc);
  const diff = Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(e[k]));
  if (diff.length) bad++;
  console.log(`${diff.length ? "×" : "○"} ${sc[0]} | SD a=${s.aHp} d=${s.dHp} sub=${s.sub}` + (diff.length ? " | " + diff.map((k) => `${k}: SD ${s[k]} 엔진 ${e[k]}`).join(", ") : ""));
}
console.log("불일치", bad, "/", S.length);
await server.close();
process.exit(0);
