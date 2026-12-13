// fix-115 검수 장면. 실행: node fix115-review-cmp.mjs <SD 빌드> <저장소> fix115-review-scenes.mjs [id]
// 방어측 잠만보(느림)에게 행동 전 대타(HP subHp)를 깔아 둔다. 공격측 캥카(부자유친 직접 지정 — 메가진화 불필요).
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), KAN = P("캥카", "Kangaskhan"), FAT = P("두꺼운지방", "Thick Fat"), PB = P("부자유친", "Parental Bond"), EB = P("일찍기상", "Early Bird");
const M = { 명상: P("명상", "Calm Mind"), 칼춤: P("칼춤", "Swords Dance"), 누르기: P("누르기", "Body Slam"), 볼부비: P("볼부비부비", "Nuzzle"), 탁떨: P("탁쳐서떨구기", "Knock Off"), 도둑: P("도둑질", "Thief"), 속이기: P("속이기", "Fake Out"), 폭펀: P("폭발펀치", "Dynamic Punch"), 암석: P("암석봉인", "Rock Tomb"), 회오리: P("바다회오리", "Whirlpool"), 배대: P("배대뒤치기", "Circle Throw"), 더블: P("더블어택", "Double Hit") };
const LEFT = P("먹다남은음식", "Leftovers");
const mon = (s, a, moves, item, extra = {}) => ({ s, a, moves, item, ...extra });
const filler = mon(LAX, FAT, [M.칼춤]);
const sub = (hp) => ({ sd: (b) => { const p = b.p2.active[0]; p.addVolatile("substitute"); p.volatiles.substitute.hp = hp; }, en: (st) => { st.b.substituteHp = hp; } });
const T1 = [["m1", "m1"]];
const sc = (id, move, subHp, ab = PB, item = LEFT) => ({ id, a: [mon(KAN, ab, [move]), filler], b: [mon(LAX, FAT, [M.명상], item), filler], turns: T1, ...(subHp ? sub(subHp) : {}) });
export default [
  sc("Q1 볼부비부비(마비 100%) 대타 1 — 첫 타에 깨짐", M.볼부비, 1),
  sc("Q1b 볼부비부비 대타 999 — 안 깨짐(대조)", M.볼부비, 999),
  sc("Q1c 볼부비부비 대타 없음(대조)", M.볼부비, 0),
  sc("Q1d 볼부비부비 대타 1, 일찍기상(부자유친 없음 대조)", M.볼부비, 1, EB),
  sc("Q2 탁쳐서떨구기 대타 1 — 둘째 타 도구 제거", M.탁떨, 1),
  sc("Q2b 탁쳐서떨구기 대타 999(대조)", M.탁떨, 999),
  sc("Q3 도둑질(습득기) 대타 1 — 둘째 타 훔치기", M.도둑, 1),
  sc("Q4 속이기(습득기) 대타 1 — 둘째 타 풀죽음", M.속이기, 1),
  sc("Q5 폭발펀치(습득기, 혼란 100%) 대타 1", M.폭펀, 1),
  sc("Q6 암석봉인(습득기, 스피드 -1 100%) 대타 1", M.암석, 1),
  sc("Q7 바다회오리(습득기, 속박) 대타 1", M.회오리, 1),
  sc("Q8 배대뒤치기(습득기, 강제 교체) 대타 1", M.배대, 1),
  sc("Q8b 배대뒤치기 대타 없음(대조)", M.배대, 0),
  sc("Q9 더블어택(연속기, 부가 효과 없음) 대타 1 — fix-84 경로 불변 대조", M.더블, 1, EB),
];
