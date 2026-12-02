// fix-87 검수 장면 — 작아지기 보너스(최종 ×2·교체 소멸·히트스탬프/헤비봄버·체인)와 E10-15 반무적 ×2
const fs = require("fs"), path = require("path");
const DIR = process.env.D3DIR || "/home/claude/src/poke-builder/docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/자료";
const table = fs.readFileSync(path.join(DIR, "D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(DIR, "D3-검수자료/E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 " + ko); return [ko, enOf[ko]]; };
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], GENGAR = ["팬텀", "Gengar"], VAPOR = ["샤미드", "Vaporeon"], KING = ["대도각참", "Kingambit"], GYA = ["갸라도스", "Gyarados"], SCEP = ["나무킹", "Sceptile"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), MIN = MV("작아지기");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, ...extra });
const BONUS = ["누르기", "썬더다이브", "드래곤다이브", "플라잉프레스", "히트스탬프", "헤비봄버"];
// A. 한카리아스 → 잠만보(설계서 §1 표)
for (const k of BONUS) {
  add("m-" + k, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [MIN, SPL]), [[0, 0], [1, 1]]);
  add("n-" + k, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 1]]);
}
// B. 무게 위력 × 2(잠만보 460kg가 가벼운 상대를)
for (const k of ["히트스탬프", "헤비봄버"]) for (const [tag, sp] of [["gengar", GENGAR], ["vapor", VAPOR], ["gar", GAR], ["king", KING]]) {
  add("w-" + k + "-" + tag, M(SNOR, CTL, [SPL, MV(k)]), M(sp, CTL, [MIN, SPL]), [[0, 0], [1, 1]]);
  add("wn-" + k + "-" + tag, M(SNOR, CTL, [SPL, MV(k)]), M(sp, CTL, [SPL, SPL]), [[0, 0], [1, 1]]);
}
// C. 교체 소멸
const BODY = MV("누르기");
add("sw-back", [M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [SPL])], [M(SNOR, CTL, [MIN, SPL]), M(SNOR, CTL, [SPL])], [[0, 0], [0, "s1"], [0, "s1"], [1, 1]]);
add("sw-stay", [M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [SPL])], [M(SNOR, CTL, [MIN, SPL]), M(SNOR, CTL, [SPL])], [[0, 0], [0, 1], [0, 1], [1, 1]]);
// D. 배턴터치(새 포켓몬에게 넘어가는가)
add("baton", [M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [SPL])], [M(SNOR, CTL, [MIN, MV("배턴터치"), SPL]), M(SNOR, CTL, [SPL])], [[0, 0], [0, 1], [1, 0]], { pick: 1 });
add("baton-nomin", [M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [SPL])], [M(SNOR, CTL, [SPL, MV("배턴터치"), SPL]), M(SNOR, CTL, [SPL])], [[0, 0], [0, 1], [1, 0]], { pick: 1 });
// E. 최종 보정 체인(한 번 반올림)
for (const [tag, mn] of [["m", MIN], ["n", SPL]]) {
  add("c-reflect-" + tag, M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [MV("리플렉터"), mn, SPL]), [[0, 0], [0, 1], [1, 2]]);
  add("c-crit-" + tag, M(GAR, AB("대운"), [MV("기충전"), BODY], ["초점렌즈", "Scope Lens"]), M(SNOR, CTL, [mn, SPL]), [[0, 0], [1, 1]]);
  add("c-crit-reflect-" + tag, M(GAR, AB("대운"), [MV("기충전"), BODY, SPL], ["초점렌즈", "Scope Lens"]), M(SNOR, CTL, [MV("리플렉터"), mn, SPL]), [[0, 0], [2, 1], [1, 2]]);
  add("c-lifeorb-" + tag, M(GAR, CTL, [SPL, BODY], ["생명의구슬", "Life Orb"]), M(SNOR, CTL, [mn, SPL]), [[0, 0], [1, 1]]);
  add("c-berry-" + tag, M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [mn, SPL], ["카리열매", "Chilan Berry"]), [[0, 0], [1, 1]]);
  add("c-solidrock-" + tag, M(SNOR, CTL, [SPL, MV("드래곤다이브")]), M(GAR, AB("하드록"), [mn, SPL]), [[0, 0], [1, 1]]);
  add("c-solidrock-orb-" + tag, M(SNOR, CTL, [SPL, MV("드래곤다이브")], ["생명의구슬", "Life Orb"]), M(GAR, AB("하드록"), [mn, SPL]), [[0, 0], [1, 1]]);
  add("c-filter-crit-" + tag, M(SNOR, AB("대운"), [MV("기충전"), MV("드래곤다이브")], ["초점렌즈", "Scope Lens"]), M(GAR, AB("필터"), [mn, SPL]), [[0, 0], [1, 1]]);
  add("c-reflect-orb-" + tag, M(GAR, CTL, [SPL, MV("헤비봄버")], ["생명의구슬", "Life Orb"]), M(SNOR, CTL, [MV("리플렉터"), mn, SPL]), [[0, 0], [0, 1], [1, 2]]);
}
// F. E10-15 반무적(잠만보 공격, 한카리아스·나무킹이 먼저 숨는다)
const hide = (id, user, hideMv, atkMv, extra = {}) => add(id, M(SNOR, CTL, [MV(atkMv)]), M(user, CTL, hideMv ? [MV(hideMv)] : [SPL]), [[0, 0]], extra);
hide("h-dig-eq", GAR, "구멍파기", "지진");
hide("h-none-eq", GAR, null, "지진");
hide("h-dive-surf", GAR, "다이빙", "파도타기");
hide("h-none-surf", GAR, null, "파도타기");
hide("h-dive-surf-scep", SCEP, "다이빙", "파도타기");
hide("h-dive-whirl", GAR, "다이빙", "바다회오리");
hide("h-none-whirl", GAR, null, "바다회오리");
hide("h-fly-thunder", KING, "공중날기", "번개");
hide("h-bounce-thunder", KING, "뛰어오르기", "번개");
hide("h-none-thunder", KING, null, "번개");
hide("h-fly-hurricane", KING, "공중날기", "폭풍");
hide("h-none-hurricane", KING, null, "폭풍");
hide("h-fly-smack", KING, "공중날기", "떨어뜨리기");
hide("h-none-smack", KING, null, "떨어뜨리기");
hide("h-dig-eq-grassy", GAR, "구멍파기", "지진", { terrain: ["그래스필드", "grassyterrain"] });
hide("h-none-eq-grassy", GAR, null, "지진", { terrain: ["그래스필드", "grassyterrain"] });
module.exports = { S };
