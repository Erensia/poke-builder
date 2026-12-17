// 8.5 L3 B — 학습표를 Showdown champions에 맞춘다(추가 98·삭제 14, 스트린더·루가루암 폼 분리, 기어체인지 데이터). 설계서/8.5-L3-기술값·학습표설계.md(검수 R3~R5·Q1~Q2).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pf = await server.ssrLoadModule("/src/lib/pokemonForm.ts");
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 L3b " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const P = (n) => data.POKEMON.find((p) => p.name === n);
  const has = (n, m, slot = {}) => pf.resolveLearnset(P(n), slot).includes(m);

  guard("1 베어가르기 배우는 종 40(29종 추가)", 40, () => data.POKEMON.filter((p) => p.learnset.includes("베어가르기")).length);
  guard("2 한카리아스 베어가르기", true, () => has("한카리아스", "베어가르기"));
  guard("3 삭제 14건", [], () => [["조로아크(히스이)", "쾌청"], ["잠만보", "번개엄니"], ["라이츄(알로라)", "세차게휘두르기"], ["윈디", "고속스핀"], ["윈디(히스이)", "고속스핀"], ["아리아도스", "사이코팽"], ["앗차키", "눈사태"], ["악비아르", "용의춤"], ["하랑우탄", "사이코커터"], ["마임꽁꽁", "가드셰어"], ["골루그", "기가드레인"], ["화염레오", "코칭"]].filter(([n, m]) => has(n, m)));
  guard("4 스트린더 하이: 기어체인지·전자포 O, 파라볼라차지·자기장조작 X", [true, true, false, false], () => ["기어체인지", "전자포", "파라볼라차지", "자기장조작"].map((m) => has("스트린더", m, { formVariant: "high" })));
  guard("5 스트린더 로우: 파라볼라차지·자기장조작 O, 기어체인지·전자포 X", [false, false, true, true], () => ["기어체인지", "전자포", "파라볼라차지", "자기장조작"].map((m) => has("스트린더", m, { formVariant: "low" })));
  guard("6 화강돌 자기암시(Q1)", true, () => has("화강돌", "자기암시"));
  guard("7 루가루암 한밤중: 카운터 O·액셀록 X / 황혼: 역린 O·쾌청 X / 한낮: 액셀록 O", [true, false, true, false, true], () => [has("루가루암", "카운터", { formVariant: "midnight" }), has("루가루암", "액셀록", { formVariant: "midnight" }), has("루가루암", "역린", { formVariant: "dusk" }), has("루가루암", "쾌청", { formVariant: "dusk" }), has("루가루암", "액셀록", { formVariant: "midday" })]);
  guard("8 기어체인지 데이터: 강철·변화·PP12", ["강철", "status", 12, true], () => { const m = data.getMove("기어체인지"); return [m.type, m.category, m.pp, m.pressureExempt]; });
  guard("9 기어체인지: 공격 +1·스피드 +2", [1, 2], () => {
    const st = battle([mon("잠만보", ["기어체인지"], "먹보", null, pts())], [mon("잠만보", ["칼춤"], "먹보", null, pts())]);
    const o = rt.runTurn(st, { kind: "move", move: data.getMove("기어체인지") }, { kind: "move", move: data.getMove("칼춤") }, () => 0.999).nextState;
    const l = o.sideA.party[o.sideA.activeIndex]; return [l.stages.atk, l.stages.spe];
  });
}
