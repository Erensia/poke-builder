// fix-92 검수 장면 — 하바네로엑기스(필중 랭크 변화기)·셸암즈(20% 독). A = 공격측, D = 상대(잠만보 기본), 둘 다 뒤에 잠만보 1마리
// 옵션: roll(SD 추가 효과 굴림 random(100) 값, 0 = 통과·99 = 실패) / rnd(엔진 난수) / dstatus / aSetAb·dSetAb 없음
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "tbl");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves: moves.map(MV), item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], GSB = ["가라르야도란", "Slowbro-Galar"], GEN = ["팬텀", "Gengar"];
const ARB = ["아보크", "Arbok"], KGB = ["대도각참", "Kingambit"], SCO = ["스코빌런", "Scovillain"];
const CTL = AB("먹보"), Z = "잠꼬대", HE = "하바네로엑기스", SSA = "셸암즈";
const BENCH = M(SNOR, CTL, [Z]);
const S = [];
const add = (id, a, d, plan, opt = {}) => S.push({ id, a: [a, BENCH], d: [d, BENCH], plan, ...opt });

// 1. 하바네로엑기스 — 사용자 스코빌런(실제 학습종)
add("he-1회", M(SCO, CTL, [HE]), M(SNOR, CTL, [Z]), [[0, 0]]);
add("he-8회", M(SCO, CTL, [HE]), M(SNOR, CTL, [Z]), Array(8).fill([0, 0]));
add("he-대타", M(SCO, CTL, [Z, HE]), M(SNOR, CTL, [Z, "대타출동"]), [[0, 1], [1, 0]]);
add("he-방어", M(SCO, CTL, [HE]), M(SNOR, CTL, ["방어"]), [[0, 0]]);
add("he-황금몸", M(SCO, CTL, [HE]), M(SNOR, AB("황금몸"), [Z]), [[0, 0]]);
add("he-클리어바디", M(SCO, CTL, [HE]), M(SNOR, AB("클리어바디"), [Z]), [[0, 0]]);
add("he-심술꾸러기", M(SCO, CTL, [HE]), M(SNOR, AB("심술꾸러기"), [Z]), [[0, 0]]);
add("he-오기", M(SCO, CTL, [HE]), M(SNOR, AB("오기"), [Z]), [[0, 0]]);
add("he-승기", M(SCO, CTL, [HE]), M(SNOR, AB("승기"), [Z]), [[0, 0]]);
add("he-미러아머", M(SCO, CTL, [HE]), M(SNOR, AB("미러아머"), [Z]), [[0, 0]]);
add("he-단순", M(SCO, CTL, [HE]), M(SNOR, AB("단순"), [Z]), [[0, 0]]);
add("he-하양허브", M(SCO, CTL, [HE]), M(SNOR, CTL, [Z], ["하양허브", "White Herb"]), [[0, 0]]);
add("he-매직미러", M(SCO, CTL, [HE]), M(SNOR, AB("매직미러"), [Z]), [[0, 0]]);
add("he-노가드", M(SCO, AB("노가드"), [HE]), M(SNOR, CTL, [Z]), [[0, 0]]);
add("he-짓궂은마음-악", M(SCO, AB("짓궂은마음"), [HE]), M(KGB, CTL, [Z]), [[0, 0]]);

// 2. 셸암즈 — 물리(야도란(가라르) vs 잠만보: 방어 65 < 특방 110) / 특수(팬텀) × 굴림 통과(roll 0·rnd 0.1)·실패(roll 99·rnd 0.9)
const P = { roll: 0, rnd: 0.1 }, F = { roll: 99, rnd: 0.9 };
add("ssa-물리-통과", M(GSB, CTL, [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], P);
add("ssa-물리-실패", M(GSB, CTL, [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], F);
add("ssa-특수-통과", M(GEN, CTL, [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], P);
add("ssa-특수-실패", M(GEN, CTL, [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], F);
add("ssa-독타입", M(GSB, CTL, [SSA]), M(ARB, CTL, [Z]), [[0, 0]], P);
add("ssa-강철타입", M(GSB, CTL, [SSA]), M(KGB, CTL, [Z]), [[0, 0]], P);
add("ssa-부식-독타입", M(GSB, AB("부식"), [SSA]), M(ARB, CTL, [Z]), [[0, 0]], P);
add("ssa-인분", M(GSB, CTL, [SSA]), M(SNOR, AB("인분"), [Z]), [[0, 0]], P);
add("ssa-면역", M(GSB, CTL, [SSA]), M(SNOR, AB("면역"), [Z]), [[0, 0]], P);
add("ssa-대타", M(GSB, CTL, [Z, SSA]), M(SNOR, CTL, [Z, "대타출동"]), [[0, 1], [1, 0]], P);
add("ssa-신비의부적", M(GSB, CTL, [Z, SSA]), M(SNOR, CTL, [Z, "신비의부적"]), [[0, 1], [1, 0]], P);
add("ssa-미스트필드", M(GSB, CTL, [Z, SSA]), M(SNOR, CTL, [Z, "미스트필드"]), [[0, 1], [1, 0]], P);
add("ssa-이미화상", M(GSB, CTL, [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], { ...P, dstatus: ["burn", "brn"] });
// 우격다짐: 추가 효과가 생기면 위력 ×1.3·독 없음(피해 비교라 rnd 0.999 / roll 99)
add("ssa-우격다짐", M(GSB, AB("우격다짐"), [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], { roll: 99, rnd: 0.999 });
add("ssa-피해대조", M(GSB, CTL, [SSA]), M(SNOR, CTL, [Z]), [[0, 0]], { roll: 99, rnd: 0.999 });
// 3. 불변 대조: 독찌르기(30%)
add("ctl-독찌르기-통과", M(GSB, CTL, ["독찌르기"]), M(SNOR, CTL, [Z]), [[0, 0]], P);
add("ctl-독찌르기-실패", M(GSB, CTL, ["독찌르기"]), M(SNOR, CTL, [Z]), [[0, 0]], { roll: 99, rnd: 0.9 });
module.exports = { S };
