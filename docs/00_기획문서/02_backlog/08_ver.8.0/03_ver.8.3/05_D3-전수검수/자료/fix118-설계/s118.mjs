// fix-118 설계 장면 — node cmp117.mjs <SD 빌드> <저장소> s118.mjs [id]. SD는 부가 효과 굴림(random(100))을 강제한다(force: 성공시킬 굴림 번호 목록, 1부터).
// 엔진 쪽은 cmp 고정 난수(0.999)라 확률 부가 효과가 나지 않는다 — 확정 효과(암석봉인·오기·하양허브)와 데미지만 비교한다.
const P = (ko, en) => [ko, en];
const KAN = P("캥카", "Kangaskhan"), LAX = P("잠만보", "Snorlax"), PB = P("부자유친", "Parental Bond"), FAT = P("두꺼운지방", "Thick Fat");
const M = { 누르기: P("누르기", "Body Slam"), 봉인: P("암석봉인", "Rock Tomb"), 깨물: P("깨물어부수기", "Crunch"), 섀도볼: P("섀도볼", "Shadow Ball"), 명상: P("명상", "Calm Mind") };
const mon = (s, a, moves, item) => ({ s, a, moves, ...(item ? { item } : {}) });
const force = (list) => (b) => { const o = b.random.bind(b); let n = 0; b.random = (m, x) => { if (m === 100 && x === undefined && /\.secondaries \(/.test(new Error().stack)) { n++; if (list.includes(n)) return 0; return 99; } return o(m, x); }; };
const kan = (mv) => mon(KAN, PB, [mv]);
const foe = (a = FAT, item) => mon(LAX, a, [M.명상], item);
export default [
  { id: "K1 누르기 — 1타만 발동", a: [kan(M.누르기)], b: [foe()], turns: [["m1", "m1"]], sd: force([1]) },
  { id: "K1b 누르기 — 2타만 발동", a: [kan(M.누르기)], b: [foe()], turns: [["m1", "m1"]], sd: force([2]) },
  { id: "K2 암석봉인(확정) — 두 타 모두", a: [kan(M.봉인)], b: [foe()], turns: [["m1", "m1"]], sd: force([]) },
  { id: "K3 깨물어부수기 — 발동 없음(기준 데미지)", a: [kan(M.깨물)], b: [foe()], turns: [["m1", "m1"]], sd: force([]) },
  { id: "K3b 깨물어부수기 — 1타 발동(2타 데미지 상승?)", a: [kan(M.깨물)], b: [foe()], turns: [["m1", "m1"]], sd: force([1]) },
  { id: "K3c 깨물어부수기 — 2타 발동", a: [kan(M.깨물)], b: [foe()], turns: [["m1", "m1"]], sd: force([2]) },
  { id: "K3d 깨물어부수기 — 두 타 발동", a: [kan(M.깨물)], b: [foe()], turns: [["m1", "m1"]], sd: force([1, 2]) },
  { id: "K4 암석봉인 vs 오기", a: [kan(M.봉인)], b: [foe(P("오기", "Defiant"))], turns: [["m1", "m1"]], sd: force([]) },
  { id: "K5 암석봉인 vs 하양허브", a: [kan(M.봉인)], b: [foe(FAT, P("하양허브", "White Herb"))], turns: [["m1", "m1"]], sd: force([]) },
  { id: "K6 누르기 두 타 발동 vs 라무열매", a: [kan(M.누르기)], b: [foe(FAT, P("라무열매", "Lum Berry"))], turns: [["m1", "m1"]], sd: force([1, 2]) },
];
