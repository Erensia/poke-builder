// fix-119 검수 추가 장면 — node cmp.mjs <SD 빌드> <저장소> fix119-review-scenes.mjs [id]
// choice "sX/Y": SD는 현재 배열 위치 X(교체로 순서가 바뀐다), 엔진은 고정 파티 인덱스 Y. "sX"는 둘 다 X.
const P = (ko, en) => [ko, en];
const DIT = P("메타몽", "Ditto"), ZOR = P("조로아크", "Zoroark"), GYA = P("갸라도스", "Gyarados"), LAX = P("잠만보", "Snorlax");
const IMP = P("괴짜", "Imposter"), LIM = P("유연", "Limber"), ILL = P("일루전", "Illusion"), INT = P("위협", "Intimidate"), FAT = P("두꺼운지방", "Thick Fat");
const M = { 스록: P("스텔스록", "Stealth Rock"), 칼춤: P("칼춤", "Swords Dance"), 변신: P("변신", "Transform"), 대타: P("대타출동", "Substitute"), 유턴: P("유턴", "U-turn"), 누르기: P("누르기", "Body Slam") };
const mon = (s, a, moves, item) => ({ s, a, moves, ...(item ? { item } : {}) });
const zor = (item) => mon(ZOR, ILL, [M.칼춤, M.대타], item), gya = () => mon(GYA, INT, [M.칼춤]), lax = (mv = [M.칼춤], item) => mon(LAX, FAT, mv, item);
export default [
  // P1: 위장 대상 — SD는 교체로 배열이 바뀐다(들어오는 쪽과 나가는 쪽 자리 맞바꿈)
  { id: "R1 3마리 [잠만보,갸라도스,조로아크] → 조로아크 교체 등장", a: [lax(), gya()], b: [lax(), gya(), zor()], turns: [["m1", "s3"]] },
  { id: "R1b 3마리 [조로아크,잠만보,갸라도스] 리드 → 잠만보 → 조로아크 복귀", a: [lax(), gya()], b: [zor(), lax(), gya()], turns: [["m1", "s2"], ["m1", "s2/1"]] },
  { id: "R1c 3마리 [잠만보,조로아크,갸라도스] 갸라도스로 갔다가 조로아크 등장(SD 위치 2)", a: [lax(), gya()], b: [lax(), zor(), gya()], turns: [["m1", "s3"], ["m1", "s2/2"]] },
  // 변신 원복: 엔진은 물러나도 변신이 남는다(switching.ts 주석 "변신 원복 미도입")
  { id: "R2 괴짜 메타몽 물러났다가 다시 등장(상대도 교체)", a: [mon(DIT, IMP, [M.변신]), lax()], b: [gya(), lax()], turns: [["s2", "s2"], ["s2/1", "m1"]] },
  { id: "R3 변신했던 상대 메타몽이 교체 후 복귀 → 변신 기술", a: [lax(), mon(DIT, LIM, [M.변신])], b: [mon(DIT, LIM, [M.변신]), gya()], turns: [["m1", "m1"], ["s2", "s2"], ["m1", "s2/1"]] },
  // P3: 대타에 변신 기술
  { id: "R4 변신 기술 vs 대타", a: [mon(DIT, LIM, [M.변신]), lax()], b: [mon(GYA, INT, [M.대타, M.칼춤]), lax()], turns: [["m1", "m1"]] },
  // 턴 시작 양쪽 교체: 메타몽이 먼저 들어오면
  { id: "R5 턴 시작 양쪽 교체(메타몽 쪽이 먼저 나감)", a: [gya(), mon(DIT, IMP, [M.변신])], b: [lax(), zor()], turns: [["s2", "s2"]] },
  // 시험 7: 유턴 × 탈출버튼 동시 교체 묶음, 메타몽(스카프)이 조로아크(검은철구)보다 빠름
  { id: "R6 유턴 × 탈출버튼 동시 교체 — 스카프 메타몽 vs 철구 조로아크", a: [mon(GYA, INT, [M.유턴]), mon(DIT, IMP, [M.변신], P("구애스카프", "Choice Scarf"))], b: [lax([M.칼춤], P("탈출버튼", "Eject Button")), zor(P("검은철구", "Iron Ball"))], turns: [["m1", "m1"]] },
  // 일루전을 복사한 메타몽(변신 기술)이 물러났다 다시 나오면
  { id: "R7 변신 기술로 일루전 복사(위장 깨진 조로아크) → 교체 → 복귀", a: [mon(DIT, LIM, [M.누르기, M.변신]), lax()], b: [zor(), gya()], turns: [["m1", "m1"], ["m2", "m1"], ["s2", "m1"], ["s2/1", "m1"]] },
  // 위장한 채 설치물로 기절
  { id: "R8 스텔스록에 기절하는 조로아크(위장 중)", a: [lax([P("스텔스록", "Stealth Rock"), P("칼춤", "Swords Dance")])], b: [gya(), { ...zor(), hp: 0.05 }, lax()], turns: [["m1", "m1"], ["m2", "s2"]] },
];
