// fix-86 검수 장면: 한카리아스 하드프레스 vs 최대 HP가 다른 6종(대조 1종 포함), 상대 HP 1~최대 전 구간(짝수 포함)
// 종: 잠만보 235(어긋남 94·141·188), 대도각참 175(19), 카디나르마 160(12), 더시마사리 125(19), 아머까오 173(1) — 한카리아스 183은 0건이라 대조로 넣는다
const M = (sp, moves) => ({ sp, ab: ["먹보", "gluttony"], moves, item: null });
const HP = [["하드프레스", "Hard Press"]], SPL = [["잠꼬대", "Sleep Talk"]];
const DEF = [[["잠만보", "Snorlax"], 235], [["대도각참", "Kingambit"], 175], [["카디나르마", "Armarouge"], 160], [["더시마사리", "Toxapex"], 125], [["아머까오", "Corviknight"], 173], [["한카리아스", "Garchomp"], 183]];
const S = [];
for (const [sp, max] of DEF) for (let hp = 1; hp <= max; hp++)
  S.push({ id: `${sp[1]}-${hp}`, sp: sp[0], max, hp, a: [M(["한카리아스", "Garchomp"], HP)], d: [M(sp, SPL)], plan: [[0, 0]], dhpAbs: hp });
module.exports = { S };
