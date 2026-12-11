// fix-117 D5 확인 장면 Y1~Y3(검수 반영 때 추가) — node fix117-review-cmp.mjs <SD 빌드> <저장소> fix117-d5-scenes.mjs [id]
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
const END = P("버티기", "Endure");
export default [
  { id: "Y1 느린 지휘(하랑우탄 철구) → 상대가 이번 턴 쓴 방어에 지휘가 막힘", a: [ora([M.명상, M.지휘], BALL), lax([M.칼춤])], b: [lax([M.방어, M.칼춤]), lax([M.칼춤])], turns: [["m1", "m2"], ["m2", "m1"]] },
  { id: "Y2 빠른 지휘 → 다시 쓴 방어, 3턴째 방어 연속(스트릭 확인)", a: [ora([M.명상, M.지휘]), lax([M.칼춤])], b: [lax([M.방어, M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"], ["m2", "m2"], ["m1", "m1"]] },
  { id: "Y3 느린 지휘(하랑우탄 철구) → 상대가 이번 턴 쓴 버티기를 다시(남은 행동 없음)", a: [ora([M.명상, M.지휘], BALL), lax([M.칼춤])], b: [lax([END, M.칼춤]), lax([M.칼춤])], turns: [["m1", "m2"], ["m2", "m1"]] },
];
