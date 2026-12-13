// fix-118 검수 추가 장면 — node cmp117.mjs <SD 빌드> <저장소> fix118-review-scenes.mjs [id]
// SD는 부가 효과 굴림(random(100))을 강제한다(force: 성공시킬 굴림 번호, 1부터). 엔진은 cmp 고정 난수(0.999)라 확률 부가 효과가 나지 않는다.
const P = (ko, en) => [ko, en];
const KAN = P("캥카", "Kangaskhan"), LAX = P("잠만보", "Snorlax"), PB = P("부자유친", "Parental Bond"), FAT = P("두꺼운지방", "Thick Fat");
const M = { 불펀: P("불꽃펀치", "Fire Punch"), 폭펀: P("폭발펀치", "Dynamic Punch"), 봉인: P("암석봉인", "Rock Tomb"), 깨물: P("깨물어부수기", "Crunch"), 명상: P("명상", "Calm Mind"), 변신: P("변신", "Transform"), 누르기: P("누르기", "Body Slam") };
const mon = (s, a, moves, item) => ({ s, a, moves, ...(item ? { item } : {}) });
const force = (list) => (b) => { const o = b.random.bind(b); let n = 0; b.random = (m, x) => { if (m === 100 && x === undefined && /\.secondaries \(/.test(new Error().stack)) { n++; if (list.includes(n)) return 0; return 99; } return o(m, x); }; };
const kan = (mv) => mon(KAN, PB, [mv]);
export default [
  // R1 싱크로: 1타 화상이 공격측에 옮아 2타(물리)가 반감되는가
  { id: "R1 불꽃펀치 vs 싱크로(에브이) — 1타 화상", a: [kan(M.불펀)], b: [mon(P("에브이", "Espeon"), P("싱크로", "Synchronize"), [M.명상])], turns: [["m1", "m1"]], sd: force([1]) },
  { id: "R1b 불꽃펀치 vs 싱크로 — 발동 없음(기준)", a: [kan(M.불펀)], b: [mon(P("에브이", "Espeon"), P("싱크로", "Synchronize"), [M.명상])], turns: [["m1", "m1"]], sd: force([]) },
  { id: "R1c 불꽃펀치 vs 싱크로 — 2타 화상", a: [kan(M.불펀)], b: [mon(P("에브이", "Espeon"), P("싱크로", "Synchronize"), [M.명상])], turns: [["m1", "m1"]], sd: force([2]) },
  // R2 시몬열매: 폭발펀치(혼란 100%) 1타 혼란 → 열매 → 2타 다시 혼란
  { id: "R2 폭발펀치 vs 시몬열매", a: [kan(M.폭펀)], b: [mon(LAX, FAT, [M.명상], P("시몬열매", "Persim Berry"))], turns: [["m1", "m1"]], sd: force([1, 2]) },
  // R3 미러아머: 암석봉인 두 번 반사
  { id: "R3 암석봉인 vs 미러아머", a: [kan(M.봉인)], b: [mon(P("아머까오", "Corviknight"), P("미러아머", "Mirror Armor"), [M.명상])], turns: [["m1", "m1"]], sd: force([]) },
  // R4 클리어바디
  { id: "R4 암석봉인 vs 클리어바디", a: [kan(M.봉인)], b: [mon(P("메타그로스", "Metagross"), P("클리어바디", "Clear Body"), [M.명상])], turns: [["m1", "m1"]], sd: force([]) },
  // R5 심술꾸러기: 1타 방어 +1이 2타 데미지에(L1 반대 방향)
  { id: "R5 깨물어부수기 vs 심술꾸러기 — 두 타 발동", a: [kan(M.깨물)], b: [mon(LAX, P("심술꾸러기", "Contrary"), [M.명상])], turns: [["m1", "m1"]], sd: force([1, 2]) },
  // R6 괴짜 메타몽이 부자유친 캥카로 변신 → 부자유친 복사, 두 타 굴림
  { id: "R6 괴짜 메타몽 → 부자유친 복사 후 암석봉인", a: [mon(P("메타몽", "Ditto"), P("괴짜", "Imposter"), [M.변신])], b: [mon(KAN, PB, [M.봉인])], turns: [["m1", "m1"]], sd: force([]) },
  // R7 2타가 쓰러뜨림: 1타 마비가 남는가(엔진 상태이상 게이트가 기절 대상을 거르는지)
  { id: "R7 누르기 2타 KO — 1타 마비", a: [kan(M.누르기)], b: [{ ...mon(LAX, FAT, [M.명상]), hp: 0.36 }], turns: [["m1", "m1"]], sd: force([1]) },
  // R8 이상한비늘: 1타 마비 → 2타 물리 데미지가 방어 1.5배로
  { id: "R8 누르기 vs 이상한비늘(밀로틱) — 1타 마비", a: [kan(M.누르기)], b: [mon(P("밀로틱", "Milotic"), P("이상한비늘", "Marvel Scale"), [M.명상])], turns: [["m1", "m1"]], sd: force([1]) },
  { id: "R8b 누르기 vs 이상한비늘 — 발동 없음(기준)", a: [kan(M.누르기)], b: [mon(P("밀로틱", "Milotic"), P("이상한비늘", "Marvel Scale"), [M.명상])], turns: [["m1", "m1"]], sd: force([]) },
];
