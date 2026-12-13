// fix-117 설계 장면 — node cmp117.mjs <SD 빌드> <저장소> s117.mjs [id]
const P = (ko, en) => [ko, en];
const ORA = P("하랑우탄", "Oranguru"), ALC = P("마휘핑", "Alcremie"), LAX = P("잠만보", "Snorlax"), GAR = P("한카리아스", "Garchomp");
const MET = P("메타그로스", "Metagross"), ESP = P("에브이", "Espeon");
const INN = P("정신력", "Inner Focus"), FAT = P("두꺼운지방", "Thick Fat"), SAND = P("모래숨기", "Sand Veil"), CLR = P("클리어바디", "Clear Body"), MB = P("매직미러", "Magic Bounce"), SW = P("달콤한베일", "Sweet Veil");
const M = { 지휘: P("지휘", "Instruct"), 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 방어: P("방어", "Protect"), 대타: P("대타출동", "Substitute"),
  지진: P("지진", "Earthquake"), 솔라빔: P("솔라빔", "Solar Beam"), 역린: P("역린", "Outrage"), 파괴광선: P("파괴광선", "Hyper Beam"), 데코: P("데코레이션", "Decorate"),
  부유: P("전자부유", "Magnet Rise"), 떨구기: P("탁쳐서떨구기", "Knock Off") };
const mon = (s, a, moves, item) => ({ s, a, moves, ...(item ? { item } : {}) });
const ora = (moves = [M.지휘, M.명상]) => mon(ORA, INN, moves);
const lax = (moves) => mon(LAX, FAT, moves), gar = (moves) => mon(GAR, SAND, moves);
export default [
  { id: "I1 느린 지휘 — 상대가 방금 쓴 칼춤 한 번 더(PP)", a: [ora(), lax([M.칼춤])], b: [gar([M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I2 빠른 지휘 — 직전 턴 기술 먼저, 그 뒤 자기 행동", a: [ora(), lax([M.칼춤])], b: [lax([M.칼춤]), lax([M.칼춤])], turns: [["m2", "m1"], ["m1", "m1"]] },
  { id: "I3 빠른 지휘 첫 턴 — 직전 기술 없음 실패", a: [ora(), lax([M.칼춤])], b: [lax([M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I4 상대 방어 — 지휘가 막힘", a: [ora(), lax([M.칼춤])], b: [gar([M.방어, M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I5 상대 대타 — 지휘는 통과", a: [ora(), lax([M.칼춤])], b: [gar([M.대타, M.칼춤]), lax([M.칼춤])], turns: [["m2", "m1"], ["m1", "m2"]] },
  { id: "I6 공격 기술 — 지진을 한 번 더 맞음", a: [ora(), lax([M.칼춤])], b: [gar([M.지진]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I7 솔라빔(모으는 턴) — 실패", a: [ora(), lax([M.칼춤])], b: [gar([M.솔라빔]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I8 역린 — 실패", a: [ora(), lax([M.칼춤])], b: [gar([M.역린]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I9 파괴광선 — 실패", a: [ora(), lax([M.칼춤])], b: [gar([M.파괴광선]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "I10 상대가 교체해 들어온 직후 — 실패", a: [ora(), lax([M.칼춤])], b: [gar([M.칼춤]), lax([M.칼춤])], turns: [["m1", "s2"]] },
  { id: "I11 직전 기술 PP 0 — 실패", a: [ora(), lax([M.칼춤])], b: [gar([M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]],
    sd: (b) => { b.p2.active[0].moveSlots[0].pp = 1; }, en: (st) => { st.b.remainingPp["칼춤"] = 1; } },
  { id: "D1 데코레이션 — 상대 공격·특공 +2", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [lax([M.칼춤]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "D2 데코레이션 vs 방어 — 통과", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [gar([M.방어]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "D3 데코레이션 vs 대타 — 막힘", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [gar([M.대타]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "D4 데코레이션 vs 매직미러 — 반사 안 됨", a: [mon(ALC, SW, [M.데코]), lax([M.칼춤])], b: [mon(ESP, MB, [M.명상]), lax([M.칼춤])], turns: [["m1", "m1"]] },
  { id: "M1 검은철구 전자부유 — 성공, 지진은 맞고 철구를 잃으면 면역", a: [mon(LAX, FAT, [M.부유, M.칼춤], P("검은철구", "Iron Ball")), lax([M.칼춤])], b: [gar([M.방어, M.지진, M.떨구기]), lax([M.칼춤])],
    turns: [["m1", "m1"], ["m2", "m2"], ["m2", "m3"], ["m2", "m2"]] },
];
