// 8.5 R1 — M-D로 도달이 생긴 항목(구애류·돌격조끼·구슬·변색 등)을 SD와 엔진에서 같은 장면으로 대조. node r1-scenes.mjs <SD 빌드> <저장소>. 명중·비급소·데미지 최대 고정.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const EN = { 잠만보: "Snorlax", 켈리몬: "Kecleon", 블래키: "Umbreon", 한카리아스: "Garchomp", 먹보: "Gluttony", 변색: "Color Change", 우격다짐: "Sheer Force", 근성: "Guts", 독치료: "Poison Heal", 매직가드: "Magic Guard", 구애머리띠: "Choice Band", 구애안경: "Choice Specs", 돌격조끼: "Assault Vest", 맹독구슬: "Toxic Orb", 화염구슬: "Flame Orb", 약점보험: "Weakness Policy", 흉내허브: "Mirror Herb", 주눅구슬: "Adrenaline Orb", 생명의구슬: "Life Orb",
  흉내쟁이: "Mimic", 솔라빔: "Solar Beam", 트릭: "Trick", 바꿔치기: "Switcheroo", 도둑질: "Thief", 탁쳐서떨구기: "Knock Off", "10만볼트": "Thunderbolt", 불꽃펀치: "Fire Punch", 지진: "Earthquake", 칼춤: "Swords Dance", 도발: "Taunt", 철벽: "Iron Defense", 파도타기: "Surf", 용의춤: "Dragon Dance", 기가임팩트: "Giga Impact", 인파이트: "Close Combat", 오물폭탄: "Sludge Bomb", 열풍: "Heat Wave", 사이코쇼크: "Psyshock", 방어: "Protect", 앙코르: "Encore", 속임수: "Trick", 베어가르기: "Night Slash", 화염방사: "Flamethrower", 전기자석파: "Thunder Wave", 독침: "Poison Sting", 불대문자: "Fire Blast", 박치기: "Headbutt", 베어물기: "Bite", 사이코키네시스: "Psychic", 테크니션: "Technician", 더블어택: "Double Hit", 더블윙: "Dual Wingbeat", 씨기관총: "Bullet Seed", 바늘미사일: "Pin Missile", 찍찍베기: "Population Bomb", 트리플악셀: "Triple Axel", 스케일샷: "Scale Shot" };
const e = (k) => EN[k] ?? (() => { throw Error("표에 없음 " + k); })();
const P = (sp, ab, mv, item = "") => ({ sp, ab, mv, item });
const Z = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const S = [
  ["테크니션 더블어택", P("잠만보", "테크니션", ["더블어택"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["더블어택(대조)", P("잠만보", "먹보", ["더블어택"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  ["테크니션 더블윙", P("잠만보", "테크니션", ["더블윙"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["더블윙(대조)", P("잠만보", "먹보", ["더블윙"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  ["테크니션 씨기관총", P("잠만보", "테크니션", ["씨기관총"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["씨기관총(대조)", P("잠만보", "먹보", ["씨기관총"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  ["테크니션 바늘미사일", P("잠만보", "테크니션", ["바늘미사일"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["바늘미사일(대조)", P("잠만보", "먹보", ["바늘미사일"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  ["테크니션 찍찍베기", P("잠만보", "테크니션", ["찍찍베기"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["찍찍베기(대조)", P("잠만보", "먹보", ["찍찍베기"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  ["테크니션 트리플악셀", P("잠만보", "테크니션", ["트리플악셀"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["트리플악셀(대조)", P("잠만보", "먹보", ["트리플악셀"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  ["테크니션 스케일샷", P("잠만보", "테크니션", ["스케일샷"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]], ["스케일샷(대조)", P("잠만보", "먹보", ["스케일샷"]), P("블래키", "먹보", ["철벽"]), [[0, 0]]],
  // 변색(Kecleon): 우격다짐 공격에도 발동하는가(champions는 우격다짐이 AfterMoveSecondary를 막지 않는다)
  ["변색: 우격다짐 + 10만볼트", P("잠만보", "우격다짐", ["10만볼트"]), P("켈리몬", "변색", ["철벽"]), [[0, 0]]],
  ["변색: 우격다짐 + 지진(부가효과 없음)", P("잠만보", "우격다짐", ["지진"]), P("켈리몬", "변색", ["철벽"]), [[0, 0]]],
  ["변색: 먹보 + 10만볼트(대조)", P("잠만보", "먹보", ["10만볼트"]), P("켈리몬", "변색", ["철벽"]), [[0, 0]]],
  // 구애 + 흉내쟁이(fix-104 R3)
  ["구애머리띠 + 흉내쟁이 → 솔라빔 2턴째", P("잠만보", "먹보", ["흉내쟁이", "도발"], "구애머리띠"), P("블래키", "먹보", ["솔라빔"]), [[0, 0], [0, 0]]],
  ["구애안경 + 흉내쟁이 → 솔라빔 2턴째", P("잠만보", "먹보", ["흉내쟁이", "도발"], "구애안경"), P("블래키", "먹보", ["솔라빔"]), [[0, 0], [0, 0]]],
  // 트릭·탁쳐서떨구기·도둑질과 새 도구
  ["트릭: 구애머리띠 ↔ 돌격조끼", P("잠만보", "먹보", ["트릭", "지진"], "구애머리띠"), P("블래키", "먹보", ["지진"], "돌격조끼"), [[0, 0]]],
  ["트릭 후 상대(구애안경 수령)가 지진/파도타기", P("잠만보", "먹보", ["트릭"], "구애안경"), P("블래키", "먹보", ["파도타기", "지진"]), [[0, 0], [0, 1]]],
  ["탁쳐서떨구기 → 돌격조끼 보유자", P("잠만보", "먹보", ["탁쳐서떨구기"]), P("블래키", "먹보", ["지진"], "돌격조끼"), [[0, 0]]],
  ["도둑질 → 구애머리띠 보유자", P("잠만보", "먹보", ["도둑질", "지진"]), P("블래키", "먹보", ["철벽"], "구애머리띠"), [[0, 0], [1, 0]]],
  ["약점보험 보유자에 탁쳐서떨구기(비약점)", P("잠만보", "먹보", ["탁쳐서떨구기"]), P("블래키", "먹보", ["철벽"], "약점보험"), [[0, 0]]],
  // 구슬 + 특성
  ["맹독구슬 + 근성: 다음 턴 인파이트", P("잠만보", "근성", ["인파이트", "철벽"], "맹독구슬"), P("블래키", "먹보", ["철벽"]), [[1, 0], [0, 0]]],
  ["화염구슬 + 근성: 다음 턴 인파이트", P("잠만보", "근성", ["인파이트", "철벽"], "화염구슬"), P("블래키", "먹보", ["철벽"]), [[1, 0], [0, 0]]],
  ["화염구슬 + 매직가드: 턴 끝", P("잠만보", "매직가드", ["철벽"], "화염구슬"), P("블래키", "먹보", ["철벽"]), [[0, 0], [0, 0]]],
  ["맹독구슬 보유자에 전기자석파(상태 겹침)", P("잠만보", "먹보", ["철벽"], "맹독구슬"), P("블래키", "먹보", ["전기자석파"]), [[0, 0], [0, 0]]],
  // 새 도구 × 8.3 규칙
  ["구애머리띠 + 앙코르 걸린 뒤", P("잠만보", "먹보", ["지진", "도발"], "구애머리띠"), P("블래키", "먹보", ["앙코르", "철벽"]), [[0, 1], [0, 0]]],
  ["돌격조끼 + 생명의구슬 아님: 방어 선택 불가 후 발버둥(기술 1개)", P("잠만보", "먹보", ["방어", "지진"], "돌격조끼"), P("블래키", "먹보", ["지진"]), [[1, 0]]],
  ["주눅구슬 + 우격다짐 상대 교체 없음: 흉내허브 대조(칼춤 상대)", P("잠만보", "먹보", ["철벽"], "흉내허브"), P("블래키", "먹보", ["칼춤"]), [[0, 0]]],
  ["약점보험 + 변색(켈리몬): 전기 맞고 타입 변경 뒤 효과 없는 기술", P("잠만보", "먹보", ["10만볼트", "지진"]), P("켈리몬", "변색", ["철벽"], "약점보험"), [[0, 0], [1, 0]]],
];
function sd([, A, D, plan]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => [{ name: x.sp, species: e(x.sp), ability: e(x.ab), item: x.item ? e(x.item) : "", moves: x.mv.map(e), level: 50, evs: Z, nature: "Serious" }];
  b.randomChance = (n, q) => (q === 100 ? n >= 50 : false); b.randomizer = (d) => d; b.sample = (a) => a[a.length - 1];
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? 99 : rnd(m, n));
  b.setPlayer("p1", { team: t(A) }); b.setPlayer("p2", { team: t(D) }); if (b.requestState === "teampreview") b.makeChoices("team 1", "team 1");
  const out = [];
  for (const [x, y] of plan) { const n = b.log.length; b.makeChoices(`move ${x + 1}`, `move ${y + 1}`); const a = b.p1.active[0], d = b.p2.active[0]; out.push(`${a.hp}/${d.hp}/${d.getTypes().join("+")}/${a.item || "-"}/${d.item || "-"}/${a.status || "-"}`); if (process.env.LOG) console.log(b.log.slice(n).join("\n")); }
  return out;
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L = (x) => server.ssrLoadModule("/src/lib/" + x);
const data = await L("data.ts"), state = await L("battle/state.ts"), rt = await L("battle/runTurn.ts");
const ITEM_KO = { "Choice Band": "구애머리띠", "Choice Specs": "구애안경", "Assault Vest": "돌격조끼", "Toxic Orb": "맹독구슬", "Flame Orb": "화염구슬", "Weakness Policy": "약점보험", "Mirror Herb": "흉내허브" };
const TYPE_KO = { Normal: "노말", Fire: "불꽃", Water: "물", Electric: "전기", Grass: "풀", Ice: "얼음", Fighting: "격투", Poison: "독", Ground: "땅", Flying: "비행", Psychic: "에스퍼", Bug: "벌레", Rock: "바위", Ghost: "고스트", Dragon: "드래곤", Dark: "악", Steel: "강철", Fairy: "페어리" };
function en([, A, D, plan]) {
  const side = (x) => ({ slots: [{ pokemonId: x.sp, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: x.item || null, nature: null, points: Z }], movesList: [x.mv.map((m) => data.getMove(m) ?? (() => { throw Error("기술 없음 " + m); })())] });
  let st = state.createBattleState({ a: side(A), b: side(D) }); const out = [];
  for (const [x, y] of plan) {
    for (const q of [st.a, st.b]) q.accuracyStages = { ...q.accuracyStages, accuracy: 6 };
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(A.mv[x]) }, { kind: "move", move: data.getMove(D.mv[y]) }, () => 0.999); st = o.nextState;
    const a = st.a, d = st.b; out.push(`${a.currentHp}/${d.currentHp}/${(d.types ?? d.currentTypes ?? []).join("+")}/${a.currentItemId ?? "-"}/${d.currentItemId ?? "-"}/${a.status?.condition ?? "-"}`);
  }
  return out;
}
const norm = (s) => s.split("/").slice(0, 2).join("/"); // HP만 엄격 비교, 나머지는 눈으로 본다
let bad = 0;
for (const s of S) { let a, b; try { a = sd(s); } catch (x) { a = ["SD오류 " + x.message]; } try { b = en(s); } catch (x) { b = ["엔진오류 " + x.message]; }
  const ok = a.map(norm).join() === b.map(norm).join(); if (!ok) bad++; console.log(ok ? "○" : "×", s[0], "\n   SD  ", a.join(" → "), "\n   엔진", b.join(" → ")); }
console.log("HP 불일치", bad, "/", S.length); await server.close(); process.exit(0);
