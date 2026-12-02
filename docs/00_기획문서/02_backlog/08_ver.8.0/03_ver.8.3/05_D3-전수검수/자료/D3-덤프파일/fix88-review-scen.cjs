// fix-88 검수 장면 — 고정 비율 회복 6종·꿀꺽 × 여러 최대 HP(홀수·짝수, 4로 나눈 나머지 0~3) + 불변 대조
// 실행: SCEN=./fix88-review-scen.cjs node fix88-review-sd.cjs <SD 빌드> > sd.json / node fix88-review-engine.mjs > en.json
// TBL=<자료/D3-검수자료 경로> (기본: 저장소 경로)
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || "/home/claude/erensia/poke-builder/docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/자료/D3-검수자료";
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SPS = [
  ["한카리아스", "Garchomp"], ["잠만보", "Snorlax"], ["샤미드", "Vaporeon"], ["나인테일", "Ninetales"], ["나무킹", "Sceptile"],
  ["대도각참", "Kingambit"], ["라이츄", "Raichu"], ["팬텀", "Gengar"], ["얼음귀신", "Glalie"], ["하마돈", "Hippowdon"],
  ["아보크", "Arbok"], ["리자몽", "Charizard"], ["갸라도스", "Gyarados"], ["망나뇽", "Dragonite"],
];
const SNOR = SPS[1], CTL = AB("먹보"), SPL = MV("잠꼬대");
const S = [];
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan, ...extra });
const ctl = (moves = [SPL], sp = SNOR, ab = CTL) => M(sp, ab, moves);
const FR = ["날개쉬기", "게으름피우기", "HP회복", "우유마시기", "생명의물방울"];

// A. 고정 비율 회복 5종 × 12종(HP 10% — 상한에 안 걸린다)
for (const sp of SPS) for (const k of FR) add(`fr-${k}-${sp[0]}`, M(sp, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.1 });
// B. 설계서 §1 표 재현(한카리아스 HP 절반·샤미드 HP 30%)
for (const k of FR) add(`t1-${k}-한카리아스-half`, M(SPS[0], CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.5 });
for (const k of FR) add(`t1-${k}-샤미드-30`, M(SPS[2], CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.3 });
// C. 치유파동 × 상대 12종(상대 HP 10%)·상대 HP 절반(한카리아스 → 잠만보)
for (const sp of SPS) add(`hp-치유파동-${sp[0]}`, M(SPS[0], CTL, [MV("치유파동")]), ctl([SPL], sp), [[0, 0]], { dhp: 0.1 });
add("t1-치유파동-잠만보-half", M(SPS[0], CTL, [MV("치유파동")]), ctl(), [[0, 0]], { dhp: 0.5 });
// D. 꿀꺽 비축 1·2·3 × 12종(HP 10%)
for (const sp of SPS) for (const n of [1, 2, 3]) S.push({ id: `sw${n}-${sp[0]}`, a: [M(sp, CTL, [MV("비축하기"), MV("꿀꺽")]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL, SPL]), M(SNOR, CTL, [SPL])], plan: [...Array(n).fill([0, 0]), [1, 0]], ahp: 0.1 });
for (const n of [1, 2, 3]) S.push({ id: `t1-sw${n}-한카리아스-20`, a: [M(SPS[0], CTL, [MV("비축하기"), MV("꿀꺽")]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL, SPL]), M(SNOR, CTL, [SPL])], plan: [...Array(n).fill([0, 0]), [1, 0]], ahp: 0.2 });
// E. 불변 대조 — 만피 실패·날씨 회복·잠자기·희망사항·특성 흡수 회복(저수)
for (const k of [...FR]) add(`full-${k}`, M(SPS[0], CTL, [MV(k)]), ctl());
add("full-치유파동", M(SPS[0], CTL, [MV("치유파동")]), ctl());
const W = { 없음: null, 쾌청: ["쾌청", "sunnyday"], 비: ["비", "raindance"], 모래: ["모래바람", "sandstorm"], 눈: ["눈", "snowscape"] };
for (const sp of [SPS[0], SPS[2]]) for (const k of ["광합성", "달빛", "아침햇살"]) for (const [wn, w] of Object.entries(W)) add(`w-${k}-${wn}-${sp[0]}`, M(sp, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.1, ...(w ? { weather: w } : {}) });
for (const sp of [SPS[0], SPS[2]]) add(`rest-${sp[0]}`, M(sp, CTL, [MV("잠자기")]), ctl(), [[0, 0]], { ahp: 0.5 });
for (const sp of [SPS[0], SPS[2]]) add(`wish-${sp[0]}`, M(sp, CTL, [MV("희망사항"), SPL]), ctl(), [[0, 0], [1, 0]], { ahp: 0.1 });
for (const sp of SPS) add(`absorb-저수-${sp[0]}`, M(SPS[1], CTL, [MV("파도타기")]), ctl([SPL], sp, AB("저수")), [[0, 0]], { dhp: 0.1 });
module.exports = { S };
