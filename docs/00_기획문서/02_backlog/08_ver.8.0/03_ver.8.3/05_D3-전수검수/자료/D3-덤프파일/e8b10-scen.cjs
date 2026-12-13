// E8-b ⑥ 남은 개별 특성 — 부식·분노의경혈·습기·여왕의위엄·해감액 실행 대조(일찍기상은 E4-a에서 수면 확률 스케줄을 손계산으로 일치 확인해 제외)
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], KING = ["대도각참", "Kingambit"], GENGAR = ["팬텀", "Gengar"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), SWORDS = mv("칼춤", "Swords Dance");
const TOXIC = mv("맹독", "Toxic"), BOOM = mv("자폭", "Self-Destruct"), EXPL = mv("대폭발", "Explosion"), QUICK = mv("전광석화", "Quick Attack");
const GIGA = mv("기가드레인", "Giga Drain"), SEED = mv("씨뿌리기", "Leech Seed"), SAP = mv("힘흡수", "Strength Sap"), WISP = mv("도깨비불", "Will-O-Wisp"), BRAVE = mv("브레이브버드", "Brave Bird");
const CTL = AB("먹보");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL]) => M(SNOR, CTL, moves);
const half = (m) => Object.assign(m, { half: true });
// 부식: 강철·독 타입도 독 상태로 만들 수 있다(상태 기술)
for (const [k, tgt] of [["steel", KING], ["poison", GENGAR], ["normal", SNOR]]) for (const [mk, m] of [["toxic", TOXIC]]) {
  add(`corrosion-${mk}-${k}`, M(GAR, AB("부식"), [m]), M(tgt, CTL, [SPL]), [[0, 0]]);
  add(`corrosion-${mk}-${k}-ctl`, M(GAR, CTL, [m]), M(tgt, CTL, [SPL]), [[0, 0]]);
}
// 분노의경혈: 급소에 맞으면 공격이 최대(+6) — 무도한행동 공격자 + 독 상대 = 항상 급소
add("angerpoint", M(GAR, AB("무도한행동"), [EQ]), M(SNOR, AB("분노의경혈"), [SPL]), [[0, 0]], { dstatus: ["poison", "psn"] });
add("angerpoint-ctl", M(GAR, AB("무도한행동"), [EQ]), ctl(), [[0, 0]], { dstatus: ["poison", "psn"] });
add("angerpoint-nocrit", M(GAR, CTL, [EQ]), M(SNOR, AB("분노의경혈"), [SPL]), [[0, 0]]);
// 습기: 필드의 누구도 자폭기를 쓸 수 없다(상대·자신 어느 쪽이 지녀도)
for (const [k, m] of [["selfdestruct", BOOM], ["explosion", EXPL]]) {
  add(`damp-${k}-foe`, M(SNOR, CTL, [m]), M(SNOR, AB("습기"), [SPL]), [[0, 0]]);
  add(`damp-${k}-self`, M(SNOR, AB("습기"), [m]), ctl(), [[0, 0]]);
  add(`damp-${k}-ctl`, M(SNOR, CTL, [m]), ctl(), [[0, 0]]);
}
// 여왕의위엄: 자신을 향한 선제 기술(우선도 > 0)을 막는다 — 전광석화·짓궂은마음 변화기·질풍날개 비행기, 보유자 자신의 선제 기술·비선제는 정상
add("queenly-quick", M(GAR, CTL, [QUICK]), M(SNOR, AB("여왕의위엄"), [SPL]), [[0, 0]]);
add("queenly-quick-ctl", M(GAR, CTL, [QUICK]), ctl(), [[0, 0]]);
add("queenly-eq", M(GAR, CTL, [EQ]), M(SNOR, AB("여왕의위엄"), [SPL]), [[0, 0]]);
add("queenly-holder-quick", M(SNOR, AB("여왕의위엄"), [QUICK]), ctl(), [[0, 0]]);
add("queenly-prankster", M(SNOR, AB("짓궂은마음"), [WISP]), M(SNOR, AB("여왕의위엄"), [SPL]), [[0, 0]]);
add("queenly-prankster-ctl", M(SNOR, AB("짓궂은마음"), [WISP]), ctl(), [[0, 0]]);
add("queenly-galewings", M(GAR, AB("질풍날개"), [BRAVE]), M(SNOR, AB("여왕의위엄"), [SPL]), [[0, 0]]);
add("queenly-galewings-ctl", M(GAR, AB("질풍날개"), [BRAVE]), ctl(), [[0, 0]]);
// 해감액: 흡수 기술·씨뿌리기·힘흡수의 회복이 사용자에게 피해로 돌아온다(사용자 HP 반, 한 번은 풀피에서도)
add("liquidooze-giga", half(M(GAR, CTL, [GIGA])), M(SNOR, AB("해감액"), [SPL]), [[0, 0]]);
add("liquidooze-giga-ctl", half(M(GAR, CTL, [GIGA])), ctl(), [[0, 0]]);
add("liquidooze-giga-full", M(GAR, CTL, [GIGA]), M(SNOR, AB("해감액"), [SPL]), [[0, 0]]);
add("liquidooze-seed", M(SNOR, CTL, [SEED, SPL]), M(SNOR, AB("해감액"), [SPL]), [[0, 0], [1, 0]]);
add("liquidooze-seed-ctl", M(SNOR, CTL, [SEED, SPL]), ctl(), [[0, 0], [1, 0]]);
add("liquidooze-sap", half(M(GAR, CTL, [SAP])), M(SNOR, AB("해감액"), [SPL]), [[0, 0]]);
add("liquidooze-sap-ctl", half(M(GAR, CTL, [SAP])), ctl(), [[0, 0]]);
module.exports = { S };
