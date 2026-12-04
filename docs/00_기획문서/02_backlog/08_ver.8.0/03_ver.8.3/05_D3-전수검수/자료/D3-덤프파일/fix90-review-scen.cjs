// fix-90 검수 장면 — 추억의선물(ifHit)·자폭류(always)의 사용자 기절 여부. 기술·특성 이름은 대응표에서 자동으로 찾는다(TBL = 자료/D3-검수자료).
// 막힘은 모두 "미리 세운" 상태로 본다(대타·방어는 앞 턴/우선도, 공중날기는 상대가 더 빠름). 같은 턴에 상대가 대타를 쓰면 빠른 쪽이 먼저 맞아 막힘이 아니다.
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "../tbl");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], GEN = ["팬텀", "Gengar"], CHAR = ["리자몽", "Charizard"],
  WHIM = ["엘풍", "Whimsicott"], KING = ["대도각참", "Kingambit"], GHOLD = ["타부자고", "Gholdengo"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), SUB = MV("대타출동"), PROT = MV("방어"), FLY = MV("공중날기");
const S = [];
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan, ...extra });

for (const k of ["추억의선물", "자폭", "대폭발", "미스트버스트"]) {
  const X = MV(k);
  add(`${k}-일반`, M(GAR, CTL, [X]), M(SNOR, CTL, [SPL]));
  add(`${k}-방어`, M(GAR, CTL, [X]), M(SNOR, CTL, [PROT]));
  add(`${k}-대타(앞 턴)`, M(GAR, CTL, [SPL, X]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1]]);
  add(`${k}-공중날기(빗나감)`, M(SNOR, CTL, [X]), M(CHAR, CTL, [FLY]));
  add(`${k}-대상 없음`, M(SNOR, CTL, [X]), M(GAR, CTL, [MV("추억의선물")]));
  add(`${k}-습기`, M(GAR, CTL, [X]), M(SNOR, AB("습기"), [SPL]));
}
add("자폭-고스트(면역)", M(GAR, CTL, [MV("자폭")]), M(GEN, CTL, [SPL]));
add("대폭발-고스트(면역)", M(GAR, CTL, [MV("대폭발")]), M(GEN, CTL, [SPL]));
const MEM = MV("추억의선물");
add("추억의선물-황금몸", M(GAR, CTL, [MEM]), M(GHOLD, AB("황금몸"), [SPL]));
add("추억의선물-공격·특공 −6", M(GAR, CTL, [MEM]), M(SNOR, CTL, [SPL]), [[0, 0]], { dboost: { atk: -6, spa: -6 } });
add("추억의선물-공격만 −6", M(GAR, CTL, [MEM]), M(SNOR, CTL, [SPL]), [[0, 0]], { dboost: { atk: -6 } });
add("추억의선물-클리어바디", M(GAR, CTL, [MEM]), M(SNOR, AB("클리어바디"), [SPL]));
add("추억의선물-미러아머", M(GAR, CTL, [MEM]), M(SNOR, AB("미러아머"), [SPL]));
add("추억의선물-매직미러", M(GAR, CTL, [MEM]), M(SNOR, AB("매직미러"), [SPL]));
add("추억의선물-미스트필드", M(GAR, CTL, [MEM]), M(SNOR, CTL, [SPL]), [[0, 0]], { terrain: ["misty", "mistyterrain"] });
add("추억의선물-짓궂은마음→악", M(WHIM, AB("짓궂은마음"), [MEM]), M(KING, CTL, [SPL]));
add("추억의선물-짓궂은마음→노말", M(WHIM, AB("짓궂은마음"), [MEM]), M(SNOR, CTL, [SPL]));
add("추억의선물-타부자고 사용자", M(GHOLD, AB("황금몸"), [MEM]), M(SNOR, CTL, [SPL]));
module.exports = { S };
