// fix-86 검수 부수 확인: 분화·해수스파우팅(공격측 HP 비율) — 파라블레이즈(최대 HP 150)가 사용, 상대 잠만보
// 150 기준 어긋날 것으로 계산된 HP 55·79·97·110·123 + 대조 1·75·149·150
const M = (sp, moves) => ({ sp, ab: ["먹보", "gluttony"], moves, item: null });
const S = [];
for (const mv of [["분화", "Eruption"], ["해수스파우팅", "Water Spout"]])
  for (const hp of [55, 79, 97, 110, 123, 1, 75, 149, 150])
    S.push({ id: `${mv[1]}-${hp}`, kind: "user", a: [M(["파라블레이즈", "Ceruledge"], [mv])], d: [M(["잠만보", "Snorlax"], [["잠꼬대", "Sleep Talk"]])], plan: [[0, 0]], ahpAbs: hp });
module.exports = { S };
