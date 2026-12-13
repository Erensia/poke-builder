// fix-112 검수 추가 장면. node cmp.mjs <SD> <저장소> fix112-review-scenes.mjs
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), EEV = P("에브이", "Espeon"), GEN = P("팬텀", "Gengar"), CHOMP = P("한카리아스", "Garchomp"), MIME = P("마임맨", "Mr. Mime"),
  CHES = P("브리가론", "Chesnaught"), GHOLD = P("타부자고", "Gholdengo"), SCEP = P("나무킹", "Sceptile"), POLI = P("왕구리", "Politoed"), GLAC = P("글레이시아", "Glaceon"),
  ZARD = P("리자몽", "Charizard"), BAST = P("바리톱스", "Bastiodon"), VEN = P("이상해꽃", "Venusaur");
const AB = { 지방: P("두꺼운지방", "Thick Fat"), 싱크로: P("싱크로", "Synchronize"), 매직: P("매직미러", "Magic Bounce"), 저주: P("저주받은바디", "Cursed Body"), 모래: P("모래숨기", "Sand Veil"), 방음: P("방음", "Soundproof"), 방탄: P("방탄", "Bulletproof"), 황금: P("황금몸", "Good as Gold"), 심록: P("심록", "Overgrow"), 저수: P("저수", "Water Absorb"), 눈숨기: P("눈숨기", "Snow Cloak"), 맹화: P("맹화", "Blaze"), 옹골: P("옹골참", "Sturdy"), 엽록: P("엽록소", "Chlorophyll") };
const M = { 칼춤: P("칼춤", "Swords Dance"), 명상: P("명상", "Calm Mind"), 방어: P("방어", "Protect"), 기합: P("기합구슬", "Focus Blast"), 무릎: P("무릎차기", "High Jump Kick"), 자석파: P("전기자석파", "Thunder Wave"), 노래: P("노래하기", "Sing"), 최면: P("최면술", "Hypnosis"), 수면: P("수면가루", "Sleep Powder"), 구멍: P("구멍파기", "Dig"), 다이빙: P("다이빙", "Dive"), 하이드로: P("하이드로펌프", "Hydro Pump"), 절대영도: P("절대영도", "Sheer Cold"), 땅가르기: P("땅가르기", "Fissure"), 뿔드릴: P("뿔드릴", "Horn Drill"), 날따름: P("날따름", "Follow Me"), 순서: P("순서미루기", "Quash"), 도우미: P("도우미", "Helping Hand"), 아로마: P("아로마미스트", "Aromatic Mist"), 지휘: P("지휘", "Instruct"), 데코: P("데코레이션", "Decorate"), 전자부유: P("전자부유", "Magnet Rise"), 떨어: P("떨어뜨리기", "Smack Down"), 뿌리: P("뿌리박기", "Ingrain") };
const mon = (s, a, moves, item) => ({ s, a, moves, item });
const filler = mon(LAX, AB.지방, [M.칼춤]);
const atk = (move) => mon(LAX, AB.지방, [move]);
const T1 = [["m1", "m1"]];
const vs = (id, move, def, miss = true) => ({ id, miss, a: [atk(move), filler], b: [def, filler], turns: T1 });
const main = [
  // A. 타입 면역(SD step 2) — 설계 범위 밖, 같은 종류
  vs("R1 기합구슬(70) → 팬텀(고스트), 명중 실패 난수", M.기합, mon(GEN, AB.저주, [M.명상])),
  vs("R2 무릎차기(90) → 팬텀, 명중 실패 난수", M.무릎, mon(GEN, AB.저주, [M.명상])),
  vs("R3 전기자석파(90) → 한카리아스(땅), 명중 실패 난수", M.자석파, mon(CHOMP, AB.모래, [M.칼춤])),
  // B. TryHit(SD step 1) — 설계 범위
  vs("R4 노래하기(55) → 마임맨(방음), 명중 실패 난수", M.노래, mon(MIME, AB.방음, [M.명상])),
  vs("R5 기합구슬 → 브리가론(방탄), 명중 실패 난수", M.기합, mon(CHES, AB.방탄, [M.칼춤])),
  vs("R6 최면술(60) → 타부자고(황금몸), 명중 실패 난수", M.최면, mon(GHOLD, AB.황금, [M.명상])),
  vs("R7 노래하기 → 방어, 명중 실패 난수", M.노래, mon(LAX, AB.지방, [M.방어])),
  vs("R8 무릎차기 → 방어, 명중 실패 난수", M.무릎, mon(LAX, AB.지방, [M.방어])),
  vs("R9 기합구슬 → 방어, 명중 실패 난수", M.기합, mon(LAX, AB.지방, [M.방어])),
  // C. 일격기 — 옹골참(TryHit)·얼음(TryImmunity)·비행(타입 면역)
  vs("R10 뿔드릴 → 바리톱스(옹골참), 명중 실패 난수", M.뿔드릴, mon(BAST, AB.옹골, [M.칼춤])),
  vs("R11 절대영도 → 글레이시아(얼음), 명중 실패 난수", M.절대영도, mon(GLAC, AB.눈숨기, [M.명상])),
  vs("R12 땅가르기 → 리자몽(비행), 명중 실패 난수", M.땅가르기, mon(ZARD, AB.맹화, [M.칼춤])),
  // D. 숨은 상대(SD step 0이 TryHit보다 앞)
  vs("R13 수면가루 → 구멍파기 중인 나무킹(풀)", M.수면, mon(SCEP, AB.심록, [M.구멍]), false),
  vs("R14 전기자석파 → 구멍파기 중인 에브이(매직미러)", M.자석파, mon(EEV, AB.매직, [M.구멍]), false),
  vs("R15 하이드로펌프 → 다이빙 중인 왕구리(저수)", M.하이드로, mon(POLI, AB.저수, [M.다이빙]), false),
  vs("R16 기합구슬 → 구멍파기 중인 브리가론(방탄)", M.기합, mon(CHES, AB.방탄, [M.구멍]), false),
  // E. 싱글 실패(S13 일반화)
  ...[M.날따름, M.순서, M.도우미, M.아로마, M.지휘, M.데코].map((m) => ({ id: `R17 ${m[0]}(싱글)`, a: [mon(EEV, AB.싱크로, [m]), filler], b: [mon(LAX, AB.지방, [M.명상]), filler], turns: T1 })),
  // F. 전자부유(S7)
  { id: "R18 떨어뜨리기 맞은 리자몽 → 전자부유", a: [mon(ZARD, AB.맹화, [M.칼춤, M.전자부유]), filler], b: [mon(LAX, AB.지방, [M.떨어]), filler], turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "R19 검은철구 + 전자부유", a: [mon(EEV, AB.싱크로, [M.전자부유], P("검은철구", "Iron Ball")), filler], b: [mon(LAX, AB.지방, [M.명상]), filler], turns: T1 },
  { id: "R20 전자부유 두 번", a: [mon(EEV, AB.싱크로, [M.전자부유]), filler], b: [mon(LAX, AB.지방, [M.명상]), filler], turns: [["m1", "m1"], ["m1", "m1"]] },
  // G. 대조 — 비풀 독가루 명중(가루 면역 아님) / 풀에게 독가루 명중 난수
  vs("R21 독가루 → 이상해꽃, 명중 성공 난수(기준)", P("독가루", "Poison Powder"), mon(VEN, AB.엽록, [M.명상]), false),
];
// H. S15 — 풀 + 매직미러(가상 조합: SD·엔진 모두 특성 검증 없음)
export const s15 = [
  { id: "R22 수면가루 → 이상해꽃(매직미러), 비풀 사용자", a: [mon(LAX, AB.지방, [M.수면]), filler], b: [mon(VEN, AB.매직, [M.명상]), filler], turns: T1 },
  { id: "R23 수면가루 → 이상해꽃(매직미러), 풀 사용자", a: [mon(VEN, AB.엽록, [M.수면]), filler], b: [mon(VEN, AB.매직, [M.명상]), filler], turns: T1 },
  { id: "L1 수면가루 → 이상해꽃(엽록소, 매직미러 아님) 명중 — S15 문구 그대로 구현 시 회귀 확인", a: [mon(LAX, AB.지방, [M.수면]), filler], b: [mon(VEN, AB.엽록, [M.명상]), filler], turns: T1, miss: false },
  { id: "R24 수면가루 → 이상해꽃(매직미러) 방어 중", a: [mon(LAX, AB.지방, [M.수면]), filler], b: [mon(VEN, AB.매직, [M.방어]), filler], turns: T1 },
];

export default [...main, ...s15];
