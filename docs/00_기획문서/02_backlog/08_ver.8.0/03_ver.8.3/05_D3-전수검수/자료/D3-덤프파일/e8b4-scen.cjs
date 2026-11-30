// fix-68 사전 확인: 방진 × 포자(접촉 반응)·가루 기술 — 방진이 가루 면역으로 쓰이는 모든 경로
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], PARA = ["라플레시아", "Vileplume"], GAR = ["한카리아스", "Garchomp"], EEVEE = ["에브이", "Eevee"];
const SPL = mv("잠꼬대", "Sleep Talk"), IRONHEAD = mv("아이언헤드", "Iron Head"), POWDER = mv("수면가루", "Sleep Powder"), STUN = mv("저리가루", "Stun Spore"), POISONP = mv("독가루", "Poison Powder"), COTTON = mv("목화포자", "Cotton Spore"), MAGICP = mv("마법가루", "Magic Powder");
const OVER = AB("방진"), CTL = AB("먹보"), SPORE = AB("포자"), ROUGH = AB("까칠한피부"), MBOUNCE = AB("매직미러");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
// 접촉 반응 포자: 방진 공격자는 면역
for (const [n, ab] of [["방진", OVER], ["대조", CTL]]) add("spore-" + n, M(SNOR, ab, [IRONHEAD]), M(PARA, SPORE, [SPL]), [[0, 0], [0, 0], [0, 0]]);
// 가루 기술 직접 사용
for (const m of [POWDER, STUN, POISONP, COTTON, MAGICP]) {
  add("powder-" + m[0] + "-방진", M(GAR, ROUGH, [m]), M(SNOR, OVER, [SPL]), [[0, 0]]);
  add("powder-" + m[0] + "-대조", M(GAR, ROUGH, [m]), M(SNOR, CTL, [SPL]), [[0, 0]]);
}
// 매직미러 반사: 방진 사용자가 가루 기술을 쓰면 반사돼도 자신이 막는다
add("bounce-방진사용자", M(SNOR, OVER, [POWDER]), M(EEVEE, MBOUNCE, [SPL]), [[0, 0]]);
add("bounce-대조사용자", M(SNOR, CTL, [POWDER]), M(EEVEE, MBOUNCE, [SPL]), [[0, 0]]);
add("powder-수면가루-방진-틀깨기", M(GAR, AB("틀깨기"), [POWDER]), M(SNOR, OVER, [SPL]), [[0, 0]]);
module.exports = { S };
