// fix-75 검수 장면 — Showdown(fix75-review-sd.cjs)·엔진(fix75-review-engine.mjs) 공용.
// a/d: [종(ko,en), 특성(ko,en), 기술[[ko,en]...], 도구(ko,en)|null]. 사용자(a)는 한카리아스(먼저 움직임), 상대(d)는 그보다 느린 종.
// 옵션: aHp(절대값 또는 "half"), dAtk(상대 공격 랭크 초기값), aHealBlock(사용자 회복봉인), plan[[a기술idx, d기술idx]...]
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], SWAL = ["꿀꺽몬", "Swalot"], MAL = ["칼라마네로", "Malamar"], CORV = ["아머까오", "Corviknight"], META = ["메타그로스", "Metagross"];
const SAP = ["힘흡수", "Strength Sap"], SPL = ["잠꼬대", "Sleep Talk"], PROT = ["방어", "Protect"], SUB = ["대타출동", "Substitute"], GIGA = ["기가드레인", "Giga Drain"];
const OOZE = ["해감액", "liquidooze"], GLUT = ["먹보", "gluttony"], CONTR = ["심술꾸러기", "contrary"], MIRR = ["미러아머", "mirrorarmor"], CLEAR = ["클리어바디", "clearbody"];
const ROOT = ["큰뿌리", "Big Root"];
const U = (o = {}) => ({ sp: GAR, ab: GLUT, moves: [SAP, SPL], item: null, ...o });
const T = (sp, ab, moves = [SPL]) => ({ sp, ab, moves, item: null });
const BENCH = { sp: SNOR, ab: GLUT, moves: [SPL], item: null };
const S = [];
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a, BENCH], d: [d, BENCH], plan, ...extra });
// 8-2-1 핵심 규칙
add("ooze-half", U(), T(SNOR, OOZE), [[0, 0]], { aHp: "half" });
add("ctl-half", U(), T(SNOR, GLUT), [[0, 0]], { aHp: "half" });
add("ooze-full", U(), T(SNOR, OOZE));
add("ooze-low30", U(), T(SNOR, OOZE), [[0, 0]], { aHp: 30 });
add("ooze-low30-slam", U(), T(SNOR, OOZE, [["누르기", "Body Slam"]]), [[0, 0]], { aHp: 30 });
add("ooze-150", U(), T(SNOR, OOZE), [[0, 0]], { aHp: 150 });
add("swalot-ooze-half", U(), T(SWAL, OOZE), [[0, 0]], { aHp: "half" });
add("healblock-ooze", U(), T(SNOR, OOZE), [[0, 0]], { aHp: "half", aHealBlock: true });
add("healblock-ctl", U(), T(SNOR, GLUT), [[0, 0]], { aHp: "half", aHealBlock: true });
add("m5-ctl", U(), T(SNOR, GLUT), [[0, 0]], { aHp: "half", dAtk: -5 });
add("m6-ctl", U(), T(SNOR, GLUT), [[0, 0]], { aHp: "half", dAtk: -6 });
add("m6-ooze", U(), T(SNOR, OOZE), [[0, 0]], { aHp: "half", dAtk: -6 });
add("m5-ooze", U(), T(SNOR, OOZE), [[0, 0]], { aHp: "half", dAtk: -5 });
add("p2-ctl", U(), T(SNOR, GLUT), [[0, 0]], { aHp: "half", dAtk: 2 });
// 큰뿌리(새 발견 후보)
add("bigroot-ctl", U({ item: ROOT }), T(SNOR, GLUT), [[0, 0]], { aHp: 10 });
add("ctl-10", U(), T(SNOR, GLUT), [[0, 0]], { aHp: 10 });
add("bigroot-m5-ctl", U({ item: ROOT }), T(SNOR, GLUT), [[0, 0]], { aHp: 10, dAtk: -5 });
add("bigroot-ooze", U({ item: ROOT }), T(SNOR, OOZE), [[0, 0]], { aHp: "half" });
add("bigroot-ooze-full", U({ item: ROOT }), T(SNOR, OOZE));
// −6 실패가 랭크 변화까지 막는지(심술꾸러기·미러아머) + 대조
add("contrary-m6", U(), T(MAL, CONTR), [[0, 0]], { aHp: "half", dAtk: -6 });
add("contrary-0", U(), T(MAL, CONTR), [[0, 0]], { aHp: "half" });
add("mirror-m6", U(), T(CORV, MIRR), [[0, 0]], { aHp: "half", dAtk: -6 });
add("mirror-0", U(), T(CORV, MIRR), [[0, 0]], { aHp: "half" });
add("clearbody-0", U(), T(META, CLEAR), [[0, 0]], { aHp: "half" });
// ⑩ 방어·대타
add("protect", U(), T(SNOR, OOZE, [PROT]), [[0, 0]], { aHp: "half" });
add("sub-ooze", U(), T(SNOR, OOZE, [SUB, SPL]), [[1, 0], [0, 1]], { aHp: "half" });
// ⑨ 흡수 기술 대조(불변)
add("giga-ooze", U({ moves: [GIGA] }), T(SNOR, OOZE), [[0, 0]], { aHp: "half" });
module.exports = { S };
