// E10-b 실행 대조 — 변화 기술(랭크 변화·상태이상·회복·날씨/필드/설치물/벽·방어류·교환·복사). 기술 한영 이름은 E10 대응표로 자동 조회한다.
// 장면 옵션: ahp/ahpAbs/dhp/dhpAbs/maxhits/rnd/dstatus/weather/terrain (e10a2-sd.cjs·e10a2-en.mjs 공통). 비교는 e10b2-cmp.cjs(능력 변화 키 포함).
const fs = require("fs"), path = require("path");
const table = fs.readFileSync(path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const mapJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8"));
const enOf = Object.fromEntries(mapJson.map((r) => [r.ko, r.en]));
const movesJson = require("../../../../../../../../src/data/moves.json");
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null, extra = {}) => ({ sp, ab, moves, item, ...extra });
const SP = {
  노말: ["잠만보", "Snorlax"], 불꽃: ["나인테일", "Ninetales"], 풀: ["나무킹", "Sceptile"], 풀독: ["이상해꽃", "Venusaur"], 악강철: ["대도각참", "Kingambit"],
  드래곤땅: ["한카리아스", "Garchomp"], 전기: ["라이츄", "Raichu"], 고스트독: ["팬텀", "Gengar"], 얼음: ["얼음귀신", "Glalie"], 물: ["샤미드", "Vaporeon"],
  땅: ["하마돈", "Hippowdon"], 독: ["아보크", "Arbok"], 불꽃비행: ["리자몽", "Charizard"],
};
const GAR = SP.드래곤땅, SNOR = SP.노말, CTL = AB("먹보");
const SPL = MV("잠꼬대"), SUB = MV("대타출동"), SLAM = MV("누르기");
const WATERI = ["신비의물방울", "Mystic Water"], CHARCOAL = ["목탄", "Charcoal"], MAGNET = ["자석", "Magnet"];
const S = [];
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, ...extra });
const ctl = (moves = [SPL], sp = SNOR, ab = CTL, item = null) => M(sp, ab, moves, item);
const byName = Object.fromEntries(movesJson.map((m) => [m.name, m]));

// ── A. 랭크 변화 변화기: 단일·포화(8회 반복)·대타 앞
const statMoves = movesJson.filter((m) => m.category === "status" && m.statChanges && enOf[m.name]).map((m) => m.name);
for (const k of statMoves) {
  add("stat1-" + k, M(GAR, CTL, [MV(k)]), ctl());
  add("stat8-" + k, M(GAR, CTL, [MV(k)]), ctl(), Array(8).fill([0, 0]));
  if (byName[k].statChanges.some((c) => c.target !== "self")) add("statsub-" + k, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1]]);
}

// ── B. 상태이상 변화기 × 대상 타입·상태
const statusMoves = ["맹독", "전기자석파", "독가루", "저리가루", "도깨비불", "노래하기", "수면가루", "최면술", "뱀눈초리"];
for (const k of statusMoves) {
  for (const [tn, sp] of Object.entries(SP)) add(`sts-${k}-${tn}`, M(GAR, CTL, [MV(k)]), ctl([SPL], sp));
  add(`sts-${k}-이미화상`, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { dstatus: ["burn", "brn"] });
  add(`sts-${k}-대타`, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1]]);
  add(`sts-${k}-신비의부적`, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [MV("신비의부적"), SPL]), [[0, 0], [1, 1]]);
}
add("sts-독실-노말", M(GAR, CTL, [MV("독실")]), ctl());
add("sts-독실-독", M(GAR, CTL, [MV("독실")]), ctl([SPL], SP.독));
add("sts-독실-강철", M(GAR, CTL, [MV("독실")]), ctl([SPL], SP.악강철));

// ── D. 회복(HP 절반·풀피·최대 HP 홀수/짝수·날씨)
const healFrac = ["날개쉬기", "게으름피우기", "HP회복", "우유마시기", "생명의물방울"];
for (const k of healFrac) {
  add("heal-" + k + "-half", M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.5 });
  add("heal-" + k + "-full", M(GAR, CTL, [MV(k)]), ctl());
  add("heal-" + k + "-low", M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.1 });
  add("heal-" + k + "-even", M(SP.물, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.3 });
}
const W = { 없음: null, 쾌청: ["쾌청", "sunnyday"], 비: ["비", "raindance"], 모래바람: ["모래바람", "sandstorm"], 눈: ["눈", "snowscape"] };
for (const k of ["광합성", "달빛", "아침햇살"]) for (const [wn, w] of Object.entries(W)) add(`healw-${k}-${wn}`, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.3, ...(w ? { weather: w } : {}) });
add("heal-치유파동-half", M(GAR, CTL, [MV("치유파동")]), ctl(), [[0, 0]], { dhp: 0.5 });
add("heal-치유파동-full", M(GAR, CTL, [MV("치유파동")]), ctl());
add("heal-잠자기-half", M(GAR, CTL, [MV("잠자기"), SPL]), ctl(), [[0, 0], [1, 0], [1, 0], [1, 0]], { ahp: 0.5 });
add("heal-잠자기-full", M(GAR, CTL, [MV("잠자기")]), ctl());
add("heal-잠자기-화상", M(GAR, CTL, [MV("도깨비불"), MV("잠자기")]), M(SNOR, CTL, [MV("도깨비불"), SPL]), [[0, 0], [1, 1]], { ahp: 0.5 });

// ── E. 날씨·필드·설치물·벽
for (const k of ["비바라기", "쾌청", "모래바람", "설경", "썰렁개그"]) {
  add("env-" + k, M(GAR, CTL, [MV(k)]), ctl([SPL], SP.노말), [[0, 0], [0, 0], [0, 0]]);
  add("env-" + k + "-already", M(GAR, CTL, [MV(k)]), ctl(), [[0, 0], [0, 0]], { weather: k === "비바라기" ? W.비 : k === "쾌청" ? W.쾌청 : k === "모래바람" ? W.모래바람 : W.눈 });
}
for (const k of ["그래스필드", "미스트필드", "사이코필드", "일렉트릭필드"]) add("env-" + k, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0], [0, 0]]);
// 설치물: d가 교체로 들어온다(벤치 = 대상 타입)
const BENCHES = ["불꽃비행", "풀", "독", "악강철", "전기", "물"];
const hazard = (id, moveKo, layers = 1, extra = {}) => { for (const bn of BENCHES) add(`hz-${id}-${bn}`, M(GAR, CTL, [MV(moveKo)]), [M(SNOR, CTL, [SPL]), M(SP[bn], CTL, [SPL])], [...Array(layers).fill([0, 0]), [0, "s1"]], extra); };
hazard("스텔스록", "스텔스록"); hazard("압정1", "압정뿌리기"); hazard("압정3", "압정뿌리기", 3); hazard("독압정1", "독압정"); hazard("독압정2", "독압정", 2); hazard("네트", "끈적끈적네트");
add("hz-중복-스텔스록", M(GAR, CTL, [MV("스텔스록")]), [M(SNOR, CTL, [SPL]), M(SP.불꽃비행, CTL, [SPL])], [[0, 0], [0, 0], [0, "s1"]]);
add("hz-독압정-독흡수", M(GAR, CTL, [MV("독압정"), SPL]), [M(SNOR, CTL, [SPL]), M(SP.독, CTL, [SPL])], [[0, 0], [1, "s1"]]);
// 벽: d가 벽을 치고 a가 물리/특수로 때린다
const screen = (id, k, atk, extra = {}) => add(`scr-${id}`, M(GAR, CTL, [SPL, atk]), M(SNOR, CTL, [k ? MV(k) : SPL, SPL]), [[0, 0], [1, 1]], extra);
screen("리플렉터-물리", "리플렉터", SLAM); screen("리플렉터-특수", "리플렉터", MV("10만볼트")); screen("빛의장막-물리", "빛의장막", SLAM); screen("빛의장막-특수", "빛의장막", MV("10만볼트"));
screen("오로라베일-눈-물리", "오로라베일", SLAM, { weather: W.눈 }); screen("오로라베일-눈-특수", "오로라베일", MV("10만볼트"), { weather: W.눈 }); screen("오로라베일-눈없음", "오로라베일", SLAM);
screen("대조-물리", null, SLAM); screen("대조-특수", null, MV("10만볼트"));
add("scr-신비의부적-맹독", M(GAR, CTL, [SPL, MV("맹독")]), M(SNOR, CTL, [MV("신비의부적"), SPL]), [[0, 0], [1, 1]]);
// 안개제거·고속스핀·킬러스핀·정리정돈: 내 쪽/상대 쪽 설치물 제거
add("clear-안개제거", M(GAR, CTL, [SPL, MV("안개제거")]), M(SNOR, CTL, [MV("리플렉터"), SPL]), [[0, 0], [1, 1]]);
add("clear-고속스핀", M(GAR, CTL, [MV("스텔스록"), MV("고속스핀")]), M(SNOR, CTL, [SPL]), [[0, 0], [1, 0]]);

// ── F. 방어류(첫 사용만 — 연속 성공률은 난수라 L13)
const PROT = ["방어", "판별", "니들가드", "킹실드", "토치카", "버티기"];
for (const k of PROT) {
  const mk = (id, atk, extra = {}) => add(`prot-${k}-${id}`, M(GAR, CTL, [atk]), M(SNOR, CTL, [MV(k), SPL]), [[0, 0]], extra);
  mk("접촉", SLAM); mk("비접촉", MV("10만볼트")); mk("변화기", MV("도깨비불")); mk("소리", MV("하이퍼보이스"));
  mk("우회", MV("고스트다이브")); mk("만피", MV("땅가르기"), { rnd: 0.05 });
}
add("prot-버티기-낮은HP", M(GAR, CTL, [SLAM]), M(SNOR, CTL, [MV("버티기"), SPL]), [[0, 0]], { dhp: 0.2 });
add("prot-길동무", M(GAR, CTL, [SLAM]), M(SNOR, CTL, [MV("길동무"), SPL]), [[0, 0]], { dhp: 0.08 });
add("prot-방어-2연속첫", M(GAR, CTL, [SLAM]), M(SNOR, CTL, [MV("방어"), SPL]), [[0, 0], [0, 1]]);

// ── G. 교환·복사·변신류
const swap = (id, k, a, d, plan = [[0, 0]], extra = {}) => add("sw-" + id, a, d, plan, extra);
swap("트릭", "트릭", M(GAR, CTL, [MV("트릭")], WATERI), M(SNOR, CTL, [SPL], CHARCOAL));
swap("바꿔치기", "바꿔치기", M(GAR, CTL, [MV("바꿔치기")], WATERI), M(SNOR, CTL, [SPL], CHARCOAL));
swap("트릭-무도구", "트릭", M(GAR, CTL, [MV("트릭")], WATERI), M(SNOR, CTL, [SPL]));
swap("트릭-양쪽무", "트릭", M(GAR, CTL, [MV("트릭")]), M(SNOR, CTL, [SPL]));
swap("스킬스왑", "스킬스왑", M(GAR, AB("옹골참"), [MV("스킬스왑")]), M(SNOR, AB("위협"), [SPL]));
swap("역할", "역할", M(GAR, CTL, [MV("역할")]), M(SNOR, AB("위협"), [SPL]));
swap("고민씨", "고민씨", M(GAR, CTL, [MV("고민씨")]), M(SNOR, AB("위협"), [SPL]));
swap("동료만들기", "동료만들기", M(GAR, AB("위협"), [MV("동료만들기")]), M(SNOR, CTL, [SPL]));
swap("심플빔", "심플빔", M(GAR, CTL, [MV("심플빔")]), M(SNOR, AB("위협"), [SPL]));
swap("위액", "위액", M(GAR, CTL, [MV("위액")]), M(SNOR, AB("위협"), [SPL]));
swap("가드스왑", "가드스왑", M(GAR, CTL, [MV("철벽"), MV("가드스왑")]), M(SNOR, CTL, [SPL]), [[0, 0], [1, 0]]);
swap("파워스왑", "파워스왑", M(GAR, CTL, [MV("칼춤"), MV("파워스왑")]), M(SNOR, CTL, [SPL]), [[0, 0], [1, 0]]);
swap("자기암시", "자기암시", M(GAR, CTL, [SPL, MV("자기암시")]), M(SNOR, CTL, [MV("칼춤"), SPL]), [[0, 0], [1, 1]]);
swap("스피드스왑", "스피드스왑", M(GAR, CTL, [MV("스피드스왑")]), M(SNOR, CTL, [SPL]));
swap("파워트릭", "파워트릭", M(GAR, CTL, [MV("파워트릭"), SLAM]), M(SNOR, CTL, [SPL]), [[0, 0], [1, 0]]);
swap("파워셰어", "파워셰어", M(GAR, CTL, [MV("파워셰어"), SLAM]), M(SNOR, CTL, [SPL]), [[0, 0], [1, 0]]);
swap("가드셰어", "가드셰어", M(GAR, CTL, [MV("가드셰어"), SLAM]), M(SNOR, CTL, [SPL]), [[0, 0], [1, 0]]);
swap("아픔나누기", "아픔나누기", M(GAR, CTL, [MV("아픔나누기")]), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.3 });
swap("클리어스모그", "클리어스모그", M(GAR, CTL, [MV("클리어스모그")]), M(SNOR, CTL, [MV("칼춤"), SPL]), [[0, 0]]);
swap("흑안개", "흑안개", M(GAR, CTL, [SPL, MV("흑안개")]), M(SNOR, CTL, [MV("칼춤"), SPL]), [[0, 0], [1, 1]]);
swap("미러타입", "미러타입", M(GAR, CTL, [MV("미러타입")]), M(SP.물, CTL, [SPL]));
swap("뒤집어엎기", "뒤집어엎기", M(GAR, CTL, [SPL, MV("뒤집어엎기")]), M(SNOR, CTL, [MV("칼춤"), SPL]), [[0, 0], [1, 1]]);
swap("변신", "변신", M(GAR, CTL, [MV("변신"), SLAM]), M(SP.물, CTL, [SPL, SLAM]), [[0, 0], [1, 0]]);
swap("물붓기", "물붓기", M(GAR, CTL, [MV("물붓기")]), M(SNOR, CTL, [SPL]));
swap("핼러윈", "핼러윈", M(GAR, CTL, [MV("핼러윈")]), M(SNOR, CTL, [SPL]));
swap("숲의저주", "숲의저주", M(GAR, CTL, [MV("숲의저주")]), M(SNOR, CTL, [SPL]));
swap("마법가루", "마법가루", M(GAR, CTL, [MV("마법가루")]), M(SNOR, CTL, [SPL]));
swap("트릭-대타", "트릭", M(GAR, CTL, [SPL, MV("트릭")], WATERI), M(SNOR, CTL, [SUB, SPL], CHARCOAL), [[0, 0], [1, 1]]);

// ── H. 후속 점검(1차 어긋남): 배북·자폭류·특성이 바뀔 때 시작 효과·희망사항
for (const [id, h] of [["half", 0.5], ["over", 0.51], ["full", undefined], ["low", 0.3]]) add("bd-" + id, M(GAR, CTL, [MV("배북")]), ctl(), [[0, 0]], h === undefined ? {} : { ahp: h });
add("bd-twice", M(GAR, CTL, [MV("배북")]), ctl(), [[0, 0], [0, 0]]);
add("fz-추억-일반", M(GAR, CTL, [MV("추억의선물")]), ctl());
add("fz-추억-대타", M(GAR, CTL, [SPL, MV("추억의선물")]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1]]);
add("fz-추억-방어", M(GAR, CTL, [MV("추억의선물")]), M(SNOR, CTL, [MV("방어"), SPL]), [[0, 0]]);
add("fz-자폭-일반", M(GAR, CTL, [MV("자폭")]), ctl());
add("fz-자폭-방어", M(GAR, CTL, [MV("자폭")]), M(SNOR, CTL, [MV("방어"), SPL]), [[0, 0]]);
add("fz-자폭-면역", M(GAR, CTL, [MV("자폭")]), ctl([SPL], SP.고스트독));
add("fz-자폭-대타", M(GAR, CTL, [SPL, MV("자폭")]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1]]);
add("fz-미스트버스트", M(GAR, CTL, [MV("미스트버스트")]), ctl());
// 특성이 바뀌면 새 특성의 시작 효과가 도는가(위협·날씨·필드). 날씨는 다음 턴 불꽃 기술 피해로 본다.
for (const [k, abk] of [["스킬스왑", "위협"], ["스킬스왑", "가뭄"], ["스킬스왑", "잔비"], ["스킬스왑", "일렉트릭메이커"], ["스킬스왑", "그래스메이커"], ["역할", "가뭄"], ["역할", "위협"], ["동료만들기", null]]) {
  if (abk) add(`abst-${k}-${abk}`, M(GAR, CTL, [MV(k), MV("화염방사")]), M(SNOR, AB(abk), [SPL, SPL]), [[0, 0], [1, 0]]);
  else for (const abk2 of ["위협", "가뭄"]) add(`abst-${k}-${abk2}`, M(GAR, AB(abk2), [MV(k), MV("화염방사")]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 0]]);
}
add("wish-half", M(GAR, CTL, [MV("희망사항"), SPL]), ctl(), [[0, 0], [1, 0]], { ahp: 0.5 });
add("wish-odd", M(SP.물, CTL, [MV("희망사항"), SPL]), ctl(), [[0, 0], [1, 0]], { ahp: 0.3 });
module.exports = { S };
