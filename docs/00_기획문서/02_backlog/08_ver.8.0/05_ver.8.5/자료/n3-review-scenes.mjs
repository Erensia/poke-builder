// 8.5 N3 검수 장면 — Showdown(bbd68c4f) vs 엔진. node n3-review-scenes.mjs <SD 빌드 절대경로> <저장소 절대경로>   (ONLY=앞글자 LOG=1)
// 장면 = [이름, A팀, B팀, 턴별 [a, b] (기술 번호 0~ 또는 "s1"=1번 자리로 교체), 옵션]. 턴마다 양쪽 활성의 [HP, 타입, 랭크, 특성, 스피드]를 비교한다.
// 난수: 명중·비급소·데미지 최대, 부가효과 불발(sec이면 발동). 텍스처2(set)는 여러 난수의 결과 타입 집합을 비교한다.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
const { Battle, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const N = (o) => (k) => { if (!(k in o)) throw Error("표에 없음 " + k); return o[k]; };
const SP = N({ 레지기가스: "Regigigas", 지우개굴닌자: "Greninja-Bond", 폴리곤Z: "Porygon-Z", 켈리몬: "Kecleon", 히드런: "Heatran", 싸리용: "Tatsugiri", 잠만보: "Snorlax", 모르페코: "Morpeko", 데스판: "Runerigus", 에브이: "Espeon", 타부자고: "Gholdengo", 클레스퍼트라: "Espathra", 메타몽: "Ditto", 님피아: "Sylveon", 블래키: "Umbreon", 갸라도스: "Gyarados", 캐스퐁: "Castform", 마릴리: "Azumarill", 왕큰부리: "Toucannon", 야도란: "Slowbro", 가디안: "Gardevoir", 프테라: "Aerodactyl", 이상해꽃: "Venusaur", 팬텀: "Gengar" });
const AB = N({ 슬로스타트: "Slow Start", 특상: "Special Order", 다운로드: "Download", 변색: "Color Change", 유대변화: "Battle Bond", 꾸덕꾸덕굳기: "Water Compaction", 먹보: "Gluttony", 사령탑: "Commander", 꼬르륵스위치: "Hunger Switch", 떠도는영혼: "Wandering Spirit", 매직미러: "Magic Bounce", 황금몸: "Good as Gold", 편승: "Opportunist", 트레이스: "Trace", 괴짜: "Imposter", 페어리스킨: "Pixilate", 짓궂은마음: "Prankster", 적응력: "Adaptability", 틀깨기: "Mold Breaker", 우격다짐: "Sheer Force", 스킬링크: "Skill Link", 정신력: "Inner Focus", 기분파: "Forecast", 마중물: "Storm Drain", 천하장사: "Huge Power", 미라: "Mummy", 부자유친: "Parental Bond", 심술꾸러기: "Contrary", 단순: "Simple", 사이코메이커: "Psychic Surge" });
const MV = N({ 튀어오르기: "Splash", 바디프레스: "Body Press", 속임수: "Foul Play", 묵사발: "Crush Grip", 파괴광선: "Hyper Beam", 이판사판태클: "Double-Edge", 누르기: "Body Slam", 이상한빛: "Confuse Ray", 스킬스왑: "Skill Swap", 역할: "Role Play", 동료만들기: "Entrainment", 위액: "Gastro Acid", 망각술: "Amnesia", 철벽: "Iron Defense", 원더룸: "Wonder Room", 대타출동: "Substitute", 파도타기: "Surf", 화염방사: "Flamethrower", "10만볼트": "Thunderbolt", 씨기관총: "Bullet Seed", 물수리검: "Water Shuriken", 아쿠아브레이크: "Liquidation", 드래곤테일: "Dragon Tail", 유턴: "U-turn", 미래예지: "Future Sight", 전기자석파: "Thunder Wave", 숲의저주: "Forest's Curse", 핼러윈: "Trick-or-Treat", 버티기: "Endure", 칼등치기: "False Swipe", 지구던지기: "Seismic Toss", 카운터: "Counter", 텍스처: "Conversion", 텍스처2: "Conversion 2", 방어: "Protect", 비바라기: "Rain Dance", 웨더볼: "Weather Ball", 하이퍼보이스: "Hyper Voice", 솔라빔: "Solar Beam", 공중날기: "Fly", 잠꼬대: "Sleep Talk", 잠자기: "Rest", 속이기: "Fake Out", 기습: "Sucker Punch", 분함의발구르기: "Stomping Tantrum", 칼춤: "Swords Dance", 맹독: "Toxic", 도깨비불: "Will-O-Wisp", 변신: "Transform", 발버둥: "Struggle", 사이코키네시스: "Psychic", 섀도볼: "Shadow Ball", 회오리불꽃: "Fire Spin", 열탕: "Scald", 지진: "Earthquake", 자이로볼: "Gyro Ball", 탁쳐서떨구기: "Knock Off", 베껴그리기: "Doodle", 더블어택: "Double Hit", 메가톤킥: "Mega Kick", 배북: "Belly Drum" });
const P = (sp, ab, mv, item) => ({ sp, ab, mv, item });
const Z = (mv = ["칼춤"], ab = "먹보") => P("잠만보", ab, mv), S = [];
const add = (n, a, b, plan, p = {}) => S.push([n, [a].flat(), [b].flat(), plan, p]);
const R = (n, x) => Array(n).fill(x), G = (mv, ab = "슬로스타트", it) => P("레지기가스", ab, mv, it), K = (mv = ["칼춤"]) => P("켈리몬", "변색", mv), PZ = (mv, ab = "적응력") => P("폴리곤Z", ab, mv);
// A 특상·다운로드
add("A1 메가싸리용 특상", P("싸리용", "마중물", ["칼춤"], ["Tatsugirinite", "싸리용나이트"]), Z(), [[0, 0]], { mega: 1 });
add("A2 특상 스킬스왑 획득", Z(["스킬스왑"]), P("싸리용", "특상", ["칼춤"]), [[0, 0]]);
add("A3 다운로드 시작(방<특)", PZ(["칼춤"], "다운로드"), Z(), [[0, 0]]);
add("A4 다운로드 시작(방>특)", PZ(["칼춤"], "다운로드"), P("갸라도스", "먹보", ["철벽"]), [[0, 0]]);
add("A5 다운로드 같음(폴리곤Z 아님)", PZ(["칼춤"], "다운로드"), P("메타몽", "먹보", ["칼춤"]), [[0, 0]]);
for (const [m, nm] of [["망각술", "특방+2"], ["철벽", "방어+2"]]) add(`A6 교체 다운로드 ${nm}`, [Z(), PZ(["칼춤"], "다운로드")], P("프테라", "먹보", [m, "칼춤"]), [[0, 0], ["s1", 1]]);
for (const [m, nm] of [["망각술", "특방+2"], ["철벽", "방어+2"]]) for (const f of ["잠만보", "프테라", "메타몽", "데스판"]) add(`A7 원더룸 다운로드 ${f} ${nm}`, [Z(["원더룸", "칼춤"]), PZ(["칼춤"], "다운로드")], P(f, "먹보", [m, "칼춤"]), [[0, 0], ["s1", 1]]);
add("A8 다운로드 대타", [Z(), PZ(["칼춤"], "다운로드")], P("갸라도스", "먹보", ["대타출동", "칼춤"]), [[0, 0], ["s1", 1]]);
add("A9 다운로드 스킬스왑", Z(["스킬스왑"]), PZ(["칼춤"], "다운로드"), [[0, 0]]);
add("A10 트레이스 → 다운로드", P("가디안", "트레이스", ["칼춤"]), PZ(["칼춤"], "다운로드"), [[0, 0]]);
add("A11 트레이스 → 슬로스타트", P("가디안", "트레이스", ["누르기"]), G(["칼춤"]), R(6, [0, 0]));
add("A12 다운로드 vs 편승", PZ(["칼춤"], "다운로드"), P("클레스퍼트라", "편승", ["망각술"]), [[0, 0]]);
add("A13 특상 교체 vs 편승", [Z(), P("싸리용", "특상", ["칼춤"])], P("클레스퍼트라", "편승", ["망각술"]), [["s1", 0]]);
add("A14 괴짜 → 다운로드", P("메타몽", "괴짜", ["변신"]), PZ(["칼춤"], "다운로드"), [[0, 0]]);
add("A15 역할로 다운로드", Z(["역할"]), PZ(["칼춤"], "다운로드"), [[0, 0]]);
// B 꾸덕꾸덕굳기
const H = (mv = ["칼춤"]) => P("히드런", "꾸덕꾸덕굳기", mv);
add("B1 물 공격", Z(["아쿠아브레이크"]), H(), [[0, 0]]); add("B2 틀깨기", Z(["아쿠아브레이크"], "틀깨기"), H(), [[0, 0]]);
add("B3 5타", P("왕큰부리", "스킬링크", ["물수리검"]), H(), [[0, 0]]); add("B4 대타", Z(["칼춤", "아쿠아브레이크"]), H(["대타출동", "칼춤"]), [[0, 0], [1, 1]]);
add("B5 vs 편승", P("클레스퍼트라", "편승", ["아쿠아브레이크"]), H(), [[0, 0]]);
// C 슬로스타트
for (const m of ["바디프레스", "속임수", "파괴광선", "묵사발", "누르기", "이판사판태클", "지구던지기", "자이로볼"]) add(`C1 ${m}`, G([m]), Z(), [[0, 0]]);
add("C1 힘의머리띠 누르기", G(["누르기"], "슬로스타트", ["Muscle Band", "힘의머리띠"]), Z(), [[0, 0]]);
add("C1 화상 누르기", G(["누르기"]), Z(), [[0, 0]], { aSt: ["brn", "burn"] });
add("C2 선발 7턴", G(["누르기"]), Z(["잠자기"]), R(7, [0, 0]));
add("C3 턴 도중 교체", [Z(), G(["칼춤"])], Z(), [["s1", 0], ...R(6, [0, 0])]);
add("C4 다시 나옴", [G(["칼춤"]), Z()], Z(), [...R(5, [0, 0]), ["s1", 0], ["s0", 0], [0, 0]]);
add("C5 스킬스왑 획득·상실", Z(["스킬스왑", "누르기"]), G(["누르기"]), [[0, 0], ...R(6, [1, 0])]);
add("C6 위액", Z(["위액", "칼춤"]), G(["누르기"]), [[0, 0], [1, 0]]);
add("C7 변신 → 슬로스타트", P("메타몽", "먹보", ["변신"]), G(["칼춤", "누르기"]), [[0, 0], ...R(5, [0, 0])]);
add("C8 괴짜 → 슬로스타트", P("메타몽", "괴짜", ["변신"]), G(["칼춤", "누르기"]), [...R(5, [0, 0]), [1, 0]]);
add("C9 기절 교체로 나옴", [P("왕큰부리", "먹보", ["칼춤"]), G(["누르기"])], Z(["이판사판태클", "칼춤"]), [[0, 0], ...R(6, [0, 1])], { aF: 0.1 });
add("C10 혼란 자해", G(["누르기"]), Z(), [[0, 0]], { conf: 1 });
// D 유대변화
const B = (mv) => P("지우개굴닌자", "유대변화", mv), w = { dF: 0.05 }, three = (x) => [x, Z(), Z()];
add("D1 기절시킴", [B(["파도타기"]), Z()], three(Z()), [[0, 0], [0, 0]], w); add("D2 마지막 상대", [B(["파도타기"]), Z()], Z(), [[0, 0]], w);
add("D3 유턴", [B(["유턴"]), Z()], three(Z()), [[0, 0]], w); add("D4 재등장 후 재발동 없음", [B(["파도타기", "칼춤"]), Z()], three(Z()), [[0, 0], ["s1", 0], ["s0", 0], [1, 0]], w);
add("D5 맹독 잔여", [B(["칼춤"]), Z()], three(Z()), [[0, 0]], { dF: 0.02, dSt: ["psn", "poison"] });
add("D6 미래예지", [B(["미래예지", "칼춤"]), Z()], three(Z()), [[0, 0], [1, 0], [1, 0]], { dF: 0.1 });
add("D7 반동으로 함께 기절", [B(["이판사판태클"]), Z()], three(Z()), [[0, 0]], { dF: 0.3, aF: 0.01 });
add("D8 카운터로 기절시킴", [B(["카운터"]), Z()], three(Z(["누르기"])), [[0, 0]], { dF: 0.2 });
add("D9 변신으로 얻음", [P("메타몽", "괴짜", ["변신"]), Z()], three(B(["파도타기", "칼춤"])), [[0, 1]], { dF: 0.05, slowB: 1 });
// E 변색
add("E1 파도타기", Z(["파도타기"]), K(), [[0, 0]]); add("E2 우격다짐 화염방사", Z(["화염방사"], "우격다짐"), K(), [[0, 0]]);
add("E3 다단 5타(풀)", P("왕큰부리", "스킬링크", ["씨기관총"]), K(), [[0, 0]]); add("E4 대타", Z(["칼춤", "파도타기"]), K(["대타출동", "칼춤"]), [[0, 0], [1, 1]]);
add("E5 다단이 대타 깬 뒤 본체", P("왕큰부리", "스킬링크", ["씨기관총"]), K(), [[0, 0]], { sub: 5 });
add("E6 화상 추가효과 + 불꽃 타입", Z(["화염방사"]), K(), [[0, 0]], { sec: 1 }); add("E6 마비 추가효과 + 전기 타입", Z(["10만볼트"]), K(), [[0, 0]], { sec: 1 });
add("E7 변화기", Z(["전기자석파"]), K(), [[0, 0]]); add("E8 이미 그 타입", Z(["누르기"]), K(), [[0, 0]]);
add("E9 덧붙은 타입(풀) ← 풀", P("이상해꽃", "스킬링크", ["숲의저주", "씨기관총", "파도타기"]), K(), [[0, 0], [1, 0], [2, 0]]);
add("E10 발버둥", Z(["발버둥"]), K(), [[0, 0]]); add("E11 페어리스킨", P("님피아", "페어리스킨", ["하이퍼보이스"]), K(), [[0, 0]]);
add("E12 미래예지", Z(["미래예지", "칼춤"]), K(), [[0, 0], [1, 0], [1, 0]]); add("E12b 미래예지 대타", Z(["미래예지", "칼춤"]), K(), [[0, 0], [1, 0], [1, 0]], { sub: 200 });
add("E13 교체 원복", Z(["파도타기", "칼춤"]), [K(), Z()], [[0, 0], [1, "s1"], [1, "s0"]]);
add("E14 드래곤테일 후 복귀", Z(["드래곤테일", "칼춤"]), [K(), Z()], [[0, 0], [1, "s0"]]);
add("E15 버티기 피해 0(HP 1)", Z(["파도타기"]), K(["버티기"]), [[0, 0]], { dF: 0.001 }); add("E16 지구던지기", Z(["지구던지기"]), K(), [[0, 0]]);
add("E17 카운터", Z(["카운터"]), K(["누르기"]), [[0, 0]]); add("E18 방어", Z(["파도타기"]), K(["방어"]), [[0, 0]]);
add("E19 틀깨기", Z(["파도타기"], "틀깨기"), K(), [[0, 0]]); add("E20 유턴", [Z(["유턴"]), Z()], K(), [[0, 0]]);
add("E21 떠도는영혼이 변색을 얻은 그 타격", K(["탁쳐서떨구기"]), P("데스판", "떠도는영혼", ["칼춤"]), [[0, 0]]);
add("E22 고스트로 바뀐 뒤 노말", Z(["섀도볼", "누르기"]), K(), [[0, 0], [1, 0]]); add("E23 회오리불꽃", Z(["회오리불꽃"]), K(), [[0, 0], [0, 0]]);
// F 텍스처
add("F1 전기 첫 칸", PZ(["10만볼트", "텍스처"]), Z(), [[1, 0], [1, 0], [0, 0]]); add("F2 노말 첫 칸(실패)", PZ(["누르기", "텍스처"]), Z(), [[1, 0]]);
add("F3 비 웨더볼 첫 칸", PZ(["웨더볼", "비바라기", "텍스처"]), Z(), [[1, 0], [2, 0]]); add("F4 상대 매직미러·방어", PZ(["10만볼트", "텍스처"]), P("에브이", "매직미러", ["방어"]), [[1, 0]]);
add("F5 황금몸", PZ(["10만볼트", "텍스처"]), P("타부자고", "황금몸", ["칼춤"]), [[1, 0]]); add("F6 짓궂은마음 vs 악", PZ(["10만볼트", "텍스처"], "짓궂은마음"), P("블래키", "정신력", ["칼춤"]), [[1, 0]]);
add("F7 실패 뒤 분함의발구르기", PZ(["누르기", "텍스처", "분함의발구르기"]), Z(), [[1, 0], [2, 0]]); add("F8 덧붙은 타입 제거", PZ(["10만볼트", "텍스처", "칼춤"]), P("이상해꽃", "먹보", ["숲의저주", "칼춤"]), [[2, 0], [1, 1]]);
add("F9 교체 원복", [PZ(["10만볼트", "텍스처"]), Z()], Z(), [[1, 0], ["s1", 0], ["s0", 0]]);
// G 텍스처2 (set)
const C2 = (mv = ["칼춤", "텍스처2"], ab) => PZ(mv, ab), set = { set: 1 }, g = (n, b, plan = [[0, 0], [1, 1]], a = C2(), p = {}) => add(`G${n}`, a, b, plan, { ...set, ...p });
g("1 파도타기", Z(["파도타기", "칼춤"])); g("2 페어리스킨", P("님피아", "페어리스킨", ["하이퍼보이스", "칼춤"])); g("3 안 씀", Z(), [[1, 0]]);
g("4 교체 직후", [Z(["파도타기"]), Z()], [[0, 0], [1, "s1"]]); g("5 방어", Z(["파도타기", "방어"])); g("6 대타", Z(["대타출동", "파도타기", "칼춤"]), [[0, 0], [0, 1], [1, 2]]);
g("7 매직미러 상대", P("에브이", "매직미러", ["사이코키네시스", "칼춤"])); g("8 황금몸", P("타부자고", "황금몸", ["섀도볼", "칼춤"])); g("9 짓궂은마음 vs 악", P("블래키", "정신력", ["사이코키네시스", "칼춤"]), undefined, C2(undefined, "짓궂은마음"));
g("10 미래예지(예약)", Z(["미래예지", "칼춤"])); g("11 솔라빔 준비 턴", Z(["솔라빔"]), [[0, 0], [1, 0]]); g("12 공중날기로 숨은 상대", P("갸라도스", "먹보", ["공중날기"]), [[0, 0], [1, 0]]);
g("13 잠꼬대 → 파도타기", Z(["잠꼬대", "파도타기"]), [[0, 0], [1, 0]], undefined, { dSt: ["slp", "sleep"] }); 
g("15 실패한 기습", Z(["파도타기", "기습"]), [[0, 0], [0, 1], [1, 0]], C2(["칼춤", "텍스처2"])); g("16 발버둥(타입 없음)", Z(["파도타기", "발버둥"]), [[0, 0], [0, 1], [1, 0]]);
g("17 매직미러가 반사한 도깨비불", Z(["기습"], "매직미러"), [[2, 0], [1, 0]], C2(["칼춤", "텍스처2", "도깨비불"])); g("18 자신이 이미 가진 타입 제외", Z(["섀도볼", "칼춤"]));
g("19 비 웨더볼", Z(["비바라기", "웨더볼", "칼춤"]), [[0, 0], [0, 1], [1, 2]]);
// H 교환 제한
for (const [n, sp, ab] of [["사령탑", "싸리용", "사령탑"], ["꼬르륵스위치", "모르페코", "꼬르륵스위치"], ["기분파", "캐스퐁", "기분파"]]) {
  for (const m of ["스킬스왑", "역할", "동료만들기", "위액", "베껴그리기"]) add(`H ${m} → ${n}`, Z([m]), P(sp, ab, ["칼춤"]), [[0, 0]]);
  for (const m of ["스킬스왑", "동료만들기"]) add(`H ${n}이 ${m}`, P(sp, ab, [m]), Z(), [[0, 0]]);
  add(`H 트레이스 vs ${n}`, P("가디안", "트레이스", ["칼춤"]), P(sp, ab, ["칼춤"]), [[0, 0]]);
  add(`H 떠도는영혼 ← ${n}`, P(sp, ab, ["누르기"]), P("마릴리", "떠도는영혼", ["칼춤"]), [[0, 0]]);
  add(`H 미라 ← ${n}`, P(sp, ab, ["누르기"]), P("마릴리", "미라", ["칼춤"]), [[0, 0]]);
}
const T = { Normal: "노말", Fire: "불꽃", Water: "물", Grass: "풀", Electric: "전기", Ice: "얼음", Fighting: "격투", Poison: "독", Ground: "땅", Flying: "비행", Psychic: "에스퍼", Bug: "벌레", Rock: "바위", Ghost: "고스트", Dragon: "드래곤", Dark: "악", Steel: "강철", Fairy: "페어리" };
const ST = { poison: "psn", "badly-poisoned": "tox", burn: "brn", paralysis: "par", sleep: "slp" }, K5 = ["atk", "def", "spa", "spd", "spe"];
const hpF = (m, f) => Math.max(1, Math.floor(m * f));
function sd([, A, D, plan, p], k = 0) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => ({ name: SP(x.sp), species: SP(x.sp), ability: AB(x.ab), item: x.item?.[0] ?? "", moves: x.mv.map(MV), level: 50, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Serious" });
  b.randomChance = (n, q) => (q === 100 ? n >= 50 : false);
  b.randomizer = (d) => (p.sec ? Math.floor((d * 85) / 100) : d);
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? (p.sec ? 0 : 99) : rnd(m, n));
  b.sample = (l) => l[k % l.length];
  b.setPlayer("p1", { team: A.map(t) }); b.setPlayer("p2", { team: D.map(t) });
  if (b.requestState === "teampreview") b.makeChoices("team 123".slice(0, 5 + A.length), "team 123".slice(0, 5 + D.length));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (p.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = p.sub; }
  if (p.aSt) a.setStatus(p.aSt[0]); if (p.dSt) d.setStatus(p.dSt[0]); if (p.dSt?.[0] === "slp") d.statusState.time = d.statusState.startTime = 4;
  if (p.aF) a.sethp(hpF(a.maxhp, p.aF)); if (p.dF) d.sethp(hpF(d.maxhp, p.dF));
  if (p.conf) { a.addVolatile("confusion"); a.volatiles.confusion.time = 5; const rc = b.randomChance; b.randomChance = (n, q) => (n === 33 ? true : rc(n, q)); }
  const snap = (x) => (x.fainted || !x.hp ? "-" : [x.hp, x.getTypes().map((q) => T[q]).join("/"), K5.map((s) => x.boosts[s]).join(), x.ability, x.getStat("spe"), x.status].join(" "));
  const out = [];
  if (!p.mega && !p.aF && !p.dF) out.push(snap(b.p1.active[0]) + " | " + snap(b.p2.active[0]));
  const c = (side, x, m) => { if (typeof x !== "string") return `move ${x + 1}${m ? " mega" : ""}`; const i = side.pokemon.findIndex((q) => q.idx === +x[1]); return `switch ${i + 1}`; };
  [b.p1, b.p2].forEach((s) => s.pokemon.forEach((q, i) => (q.idx = i)));
  const sw = () => { for (let i = 0; i < 4 && b.requestState === "switch" && !b.ended; i++) b.makeChoices(...[b.p1, b.p2].map((s) => { if (!s.activeRequest?.forceSwitch) return ""; const n = s.pokemon.map((q, j) => [q, j]).filter(([q, j]) => j > 0 && q.hp).sort((l, r) => l[0].idx - r[0].idx)[0]; return `switch ${n[1] + 1}`; })); };
  for (const [x, y] of plan) {
    if (b.ended) break; const m = b.log.length;
    b.makeChoices(c(b.p1, x, p.mega), c(b.p2, y)); sw();
    out.push(snap(b.p1.active[0]) + " | " + snap(b.p2.active[0])); if (process.env.LOG) console.log(b.log.slice(m).filter((l, i, s) => l && l !== s[i - 1]).join("\n"));
  }
  return out;
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L_ = (f) => server.ssrLoadModule("/src/lib/" + f);
const data = await L_("data.ts"), state = await L_("battle/state.ts"), rt = await L_("battle/runTurn.ts"), sp_ = await L_("battle/turnOrderInputs.ts"), swi = await L_("battle/switching.ts");
const abId = (k) => (k ? Dex.abilities.get(AB(k)).id : "");
const MVX = (m) => data.getMove(m) ?? (m === "발버둥" || m === "__struggle__" ? state.STRUGGLE_MOVE : undefined);
function en([, A, D, plan, p], r0 = 0.999) {
  const mk = (x) => { const mv = x.mv.map((m) => MVX(m) ?? (() => { throw Error("기술 없음 " + m); })()); if (!data.getPokemon(x.sp) || !data.getAbility(x.ab)) throw Error("데이터 없음 " + x.sp + x.ab); return { slot: { pokemonId: x.sp, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: x.item?.[1] ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: mv }; };
  const side = (l0) => { const l = l0.map(mk); return { slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) }; };
  let st = state.createBattleState({ a: side(A), b: side(D) });
  const stat = (c) => ({ condition: c, turnsElapsed: c === "badly-poisoned" ? 1 : 0, isRestSleep: false });
  if (p.sub) st.b.substituteHp = p.sub; if (p.aSt) st.a.status = stat(p.aSt[1]); if (p.dSt) st.b.status = stat(p.dSt[1]);
  if (p.aF) st.a.currentHp = hpF(st.a.maxHp, p.aF); if (p.dF) st.b.currentHp = hpF(st.b.maxHp, p.dF);
  if (p.conf) st.a.volatile = { active: { confusion: { turnsRemaining: 4 } } };
  const snap = (f) => (f.currentHp <= 0 ? "-" : [f.currentHp, f.types.join("/"), K5.map((s) => f.stages[s]).join(), f.effectiveAbilityId ? abId(f.effectiveAbilityId) : "gastro", sp_.computeTurnOrderSpeed(st, f), ST[f.status.condition] ?? ""].join(" "));
  const out = []; if (!p.mega && !p.aF && !p.dF) out.push(snap(st.a) + " | " + snap(st.b));
  let calls = 0; const rand = () => (p.conf && calls++ === 0 ? 0.01 : p.sec ? 0.05 : r0);
  const ch = (f, x, m) => (typeof x === "string" ? { kind: "switch", toIndex: +x[1] } : { kind: "move", move: MVX(Object.keys(f.remainingPp)[x] ?? Object.keys(f.remainingPp)[0]), mega: m });
  const first = (s) => s.party.findIndex((f, i) => i !== s.activeIndex && f.currentHp > 0);
  for (const [x, y] of plan) {
    if (p.done) break;
    for (const f of [st.a, st.b]) f.accuracyStages.accuracy = 6; calls = 0;
    let o = rt.runTurn(st, ch(st.a, x, !!p.mega), ch(st.b, y), rand);
    while (o.awaitingSelfSwitch) o = rt.resumeTurn(o._ctx, first(o.nextState[o.awaitingSelfSwitch.side === "a" ? "sideA" : "sideB"]));
    st = o.nextState; if (process.env.LOG) console.log(JSON.stringify(o.result.actions?.map((q) => ({ who: q.actor, mv: q.move?.id, hit: q.hit, dmg: q.damage, blk: q.blockedReason }))));
    if (st.sideA.party.every((f) => f.currentHp <= 0) || st.sideB.party.every((f) => f.currentHp <= 0)) { out.push(snap(st.a) + " | " + snap(st.b)); break; }
    for (const [k, s] of [["a", "sideA"], ["b", "sideB"]]) if (st[k].currentHp <= 0) swi.performSwitch(st, k, first(st[s]), [], { voluntary: false });
    out.push(snap(st.a) + " | " + snap(st.b));
  }
  return out;
}
const norm = (l) => l.map((s) => s.replace(/gastro/g, "*"));
let bad = 0, n = 0; const only = process.env.ONLY;
for (const sc of S) {
  if (only && !sc[0].startsWith(only)) continue; n++;
  let s, e; try {
    if (sc[4].set) { const ty = (l) => l.at(-1).split(" ")[1]; s = [...new Set(Array.from({ length: 19 }, (_, k) => ty(sd(sc, k))))].sort(); e = [...new Set(Array.from({ length: 19 }, (_, k) => ty(en(sc, 0.5 + k / 40))).concat(Array.from({ length: 19 }, (_, k) => ty(en(sc, k / 40)))))].sort(); }
    else { s = sd(sc); e = en(sc); }
  } catch (x) { console.log("! " + sc[0] + " " + (process.env.LOG ? x.stack : x.message)); bad++; continue; }
  const ok = JSON.stringify(s) === JSON.stringify(e) || (sc[0].includes("위액") && s.length === e.length && s.every((l, i) => l.split(" ").filter((_, j) => j !== 3 && j !== 10).join() === e[i].split(" ").filter((_, j) => j !== 3 && j !== 10).join()));
  if (!ok) bad++; console.log(`${ok ? "○" : "×"} ${sc[0]}` + (ok && !process.env.V ? "" : "\n   SD  " + s.join("\n       ") + "\n   엔진 " + e.join("\n       ")));
}
console.log("불일치", bad, "/", n); await server.close(); process.exit(0);
