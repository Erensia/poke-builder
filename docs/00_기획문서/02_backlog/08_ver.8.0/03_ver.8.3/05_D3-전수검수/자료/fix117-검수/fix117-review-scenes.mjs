// fix-117 검수 경계 장면 X1~X17 — node fix117-review-cmp.mjs <SD 빌드> <저장소> fix117-review-scenes.mjs [id]
const P = (ko, en) => [ko, en];
const ORA = P("하랑우탄", "Oranguru"), ALC = P("마휘핑", "Alcremie"), LAX = P("잠만보", "Snorlax"), GAR = P("한카리아스", "Garchomp");
const SCI = P("핫삼", "Scizor"), GHO = P("타부자고", "Gholdengo"), MAL = P("칼라마네로", "Malamar"), ESP = P("에브이", "Espeon");
const INN = P("정신력", "Inner Focus"), FAT = P("두꺼운지방", "Thick Fat"), SAND = P("모래숨기", "Sand Veil"), SW = P("달콤한베일", "Sweet Veil");
const TECH = P("테크니션", "Technician"), GAG = P("황금몸", "Good as Gold"), CON = P("심술꾸러기", "Contrary"), MB = P("매직미러", "Magic Bounce");
const M = { 지휘: P("지휘", "Instruct"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 방어: P("방어", "Protect"), 지진: P("지진", "Earthquake"),
  유턴: P("유턴", "U-turn"), 펀치: P("힘껏펀치", "Focus Punch"), 잠자기: P("잠자기", "Rest"), 속이기: P("속이기", "Fake Out"), 잠꼬대: P("잠꼬대", "Sleep Talk"),
  데코: P("데코레이션", "Decorate"), 나쁜음모: P("나쁜음모", "Nasty Plot"), 보복: P("보복", "Payback") };
const mon = (s, a, moves, item, extra = {}) => ({ s, a, moves, ...(item ? { item } : {}), ...extra });
const ora = (moves, item) => mon(ORA, INN, moves, item);
const lax = (moves, extra) => mon(LAX, FAT, moves, undefined, extra);
const BALL = P("검은철구", "Iron Ball"), RED = P("레드카드", "Red Card");
export default [
  { id: "X1 빠른 지휘 → 다시 쓴 유턴으로 교체 → 상대가 고른 칼춤은?", a: [ora([M.방어, M.지휘]), lax([M.칼춤])], b: [mon(SCI, TECH, [M.유턴, M.칼춤], BALL), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m2"]] },
  { id: "X2 빠른 지휘 → 다시 쓴 유턴, 상대도 이번 턴 유턴", a: [ora([M.방어, M.지휘]), lax([M.칼춤])], b: [mon(SCI, TECH, [M.유턴, M.칼춤], BALL), lax([M.칼춤]), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "X3 빠른 지휘 → 다시 쓴 지진이 레드카드 발동", a: [ora([M.방어, M.지휘], RED), lax([M.칼춤])], b: [lax([M.지진, M.칼춤]), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "X4 힘껏펀치를 고른 상대에게 빠른 지휘(직전 칼춤)", a: [ora([M.명상, M.지휘]), lax([M.칼춤])], b: [lax([M.칼춤, M.펀치]), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m2"]] },
  { id: "X5 잠자기로 잠든 상대에게 지휘(잠 카운트)", a: [ora([M.명상, M.지휘]), lax([M.칼춤])], b: [lax([M.잠자기, M.칼춤], { hp: 0.5 }), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m1"], ["m1", "m1"], ["m1", "m1"]] },
  { id: "X6 속이기 → 정신력 하랑우탄 지휘 → 다시 쓴 속이기", a: [ora([M.지휘, M.명상]), lax([M.칼춤])], b: [mon(GAR, SAND, [M.속이기]), lax([M.칼춤])],
    turns: [["m1", "m1"]] },
  { id: "X7 빠른 지휘 → 다시 쓴 방어(뒤에 상대 자기 행동 남음)", a: [ora([M.명상, M.지휘]), lax([M.칼춤])], b: [lax([M.방어, M.칼춤]), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m2"]] },
  { id: "X8 잠꼬대 직후 지휘", a: [ora([M.지휘, M.명상]), lax([M.칼춤])], b: [mon(GAR, SAND, [M.잠꼬대, M.칼춤], undefined, { status: "slp" }), lax([M.칼춤])],
    turns: [["m1", "m1"]] },
  { id: "X9 데코레이션 vs 황금몸", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [mon(GHO, GAG, [M.나쁜음모]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "X10 지휘 vs 황금몸(직전 나쁜음모)", a: [ora([M.지휘, M.명상]), lax([M.칼춤])], b: [mon(GHO, GAG, [M.나쁜음모]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "X11 데코레이션 vs 심술꾸러기", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [mon(MAL, CON, [M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "X12 지휘 vs 매직미러(반사 안 됨)", a: [ora([M.지휘, M.명상]), lax([M.칼춤])], b: [mon(ESP, MB, [M.명상]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "X13 빠른 지휘 → 다시 쓴 보복(위력)", a: [ora([M.명상, M.지휘]), lax([M.칼춤])], b: [lax([M.보복]), lax([M.칼춤])], turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "X14 데코레이션 vs 구멍파기 중", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [mon(GAR, SAND, [P("구멍파기", "Dig")]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "X15 데코레이션 vs 프레셔(PP)", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [mon(P("앱솔", "Absol"), P("프레셔", "Pressure"), [M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "X16 트집 걸린 상대에게 지휘(직전 명상)", a: [ora([P("트집", "Torment"), M.지휘]), lax([M.칼춤])], b: [mon(GAR, SAND, [M.칼춤, M.명상]), lax([M.칼춤])], turns: [["m1", "m1"], ["m2", "m2"]] },
  { id: "X17 거대해머 직후 지휘", a: [ora([M.지휘, M.명상]), lax([M.칼춤])], b: [mon(GAR, SAND, [P("거대해머", "Gigaton Hammer")]), lax([M.칼춤])], turns: [["m1", "m1"]] },
];
