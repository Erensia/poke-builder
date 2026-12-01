// E10-c 실행 대조 — 특수 구조 기술(교체·강제 교체·충전·반동·후공/조건·미래예지·매직미러 반사·대타 경계). 러너는 e10c-sd.cjs·e10c-en.mjs(교체 선택 이어가기), 비교는 e10c-cmp.cjs.
const fs = require("fs"), path = require("path");
const table = fs.readFileSync(path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const mapJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8"));
const enOf = Object.fromEntries(mapJson.map((r) => [r.ko, r.en]));
const movesJson = require("../../../../../../../../src/data/moves.json");
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SP = { 노말: ["잠만보", "Snorlax"], 드래곤땅: ["한카리아스", "Garchomp"], 땅: ["하마돈", "Hippowdon"], 고스트독: ["팬텀", "Gengar"], 풀: ["나무킹", "Sceptile"], 전기: ["라이츄", "Raichu"] };
const GAR = SP.드래곤땅, SNOR = SP.노말, CTL = AB("먹보");
const SPL = MV("잠꼬대"), SUB = MV("대타출동"), SLAM = MV("누르기"), EQ = MV("지진"), TBOLT = MV("10만볼트");
const S = [];
const bench = () => M(SP.풀, CTL, [SPL]);
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, bench()], d: Array.isArray(d) ? d : [d, bench()], plan, ...extra });
const ctl = (moves = [SPL], sp = SNOR, ab = CTL) => M(sp, ab, moves);

// ── A. 자기 교체 기술(교체 뒤 상대 행동·턴 종료가 새로 나온 포켓몬 기준)
for (const k of ["유턴", "퀵턴", "볼트체인지"]) {
  add(`sw-${k}-일반`, M(GAR, CTL, [MV(k)]), ctl([SLAM]));
  add(`sw-${k}-고스트`, M(GAR, CTL, [MV(k)]), ctl([SPL], SP.고스트독));
  add(`sw-${k}-땅`, M(GAR, CTL, [MV(k)]), ctl([SPL], SP.땅));
  add(`sw-${k}-방어`, M(GAR, CTL, [MV(k)]), ctl([MV("방어"), SPL]));
  add(`sw-${k}-대타`, M(GAR, CTL, [SPL, MV(k)]), ctl([SUB, SPL]), [[0, 0], [1, 1]]);
}
add("sw-배턴터치-칼춤", M(GAR, CTL, [MV("칼춤"), MV("배턴터치")]), ctl([SLAM, SLAM]), [[0, 0], [1, 1]]);
add("sw-배턴터치-대타", M(GAR, CTL, [SUB, MV("배턴터치")]), ctl([SLAM, SLAM]), [[0, 0], [1, 1]]);
add("sw-배턴터치-없음", M(GAR, CTL, [MV("배턴터치")]), ctl([SLAM]));
add("sw-막말-일반", M(GAR, CTL, [MV("막말내뱉기")]), ctl([SLAM]));
add("sw-막말-클리어바디", M(GAR, CTL, [MV("막말내뱉기")]), ctl([SLAM], SNOR, AB("클리어바디")));
add("sw-막말-미러아머", M(GAR, CTL, [MV("막말내뱉기")]), ctl([SLAM], SNOR, AB("미러아머")));
add("sw-막말-대타", M(GAR, CTL, [SPL, MV("막말내뱉기")]), ctl([SUB, SPL]), [[0, 0], [1, 1]]);
add("sw-썰렁개그", M(GAR, CTL, [MV("썰렁개그")]), ctl([SLAM]));
add("sw-썰렁개그-이미눈", M(GAR, CTL, [MV("썰렁개그")]), ctl([SLAM]), [[0, 0]], { weather: ["눈", "snowscape"] });
add("sw-꼬리자르기", M(GAR, CTL, [MV("꼬리자르기")]), ctl([SLAM, SLAM]));
add("sw-꼬리자르기-반이하", M(GAR, CTL, [MV("꼬리자르기")]), ctl([SLAM, SLAM]), [[0, 0]], { ahp: 0.5 });
add("sw-예비없음", [M(GAR, CTL, [MV("유턴")])], ctl([SLAM]));

// ── B. 강제 교체(상대를 끌어낸다)
for (const k of ["드래곤테일", "배대뒤치기", "울부짖기", "날려버리기"]) {
  add(`fs-${k}-일반`, M(GAR, CTL, [MV(k)]), [M(SNOR, CTL, [SPL]), M(SP.전기, CTL, [SPL])]);
  add(`fs-${k}-대타`, M(GAR, CTL, [SPL, MV(k)]), [M(SNOR, CTL, [SUB, SPL]), M(SP.전기, CTL, [SPL])], [[0, 0], [1, 1]]);
  add(`fs-${k}-예비없음`, M(GAR, CTL, [MV(k)]), [M(SNOR, CTL, [SPL])]);
}

// ── C. 충전 기술 × 상대 행동(반무적) / 날씨
const hide = ["구멍파기", "공중날기", "뛰어오르기", "다이빙", "고스트다이브"];
for (const k of hide) for (const [dn, dm] of [["누르기", SLAM], ["지진", EQ], ["10만볼트", TBOLT], ["폭풍", MV("폭풍")], ["파도타기", MV("파도타기")], ["하이퍼보이스", MV("하이퍼보이스")], ["도깨비불", MV("도깨비불")]])
  add(`ch-${k}-${dn}`, M(GAR, CTL, [MV(k)]), ctl([dm, SPL]), [[0, 0], [0, 1]]);
for (const k of ["솔라빔", "솔라블레이드", "메테오빔", "일렉트로빔", "불새"]) {
  add(`cw-${k}`, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0], [0, 0]]);
  for (const [wn, w] of [["쾌청", ["쾌청", "sunnyday"]], ["비", ["비", "raindance"]], ["눈", ["눈", "snowscape"]], ["모래바람", ["모래바람", "sandstorm"]]]) add(`cw-${k}-${wn}`, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0], [0, 0]], { weather: w });
}
add("ch-구멍파기-방어", M(GAR, CTL, [MV("구멍파기")]), ctl([MV("방어"), SPL]), [[0, 0], [0, 1]]);
add("ch-충전중-도중교체", M(GAR, CTL, [MV("솔라빔"), SPL]), [M(SNOR, CTL, [SPL]), M(SP.전기, CTL, [SPL])], [[0, "s1"], [0, 0]]);

// ── D. 반동(다음 턴 행동 불능) 기술
for (const k of ["파괴광선", "기가임팩트", "하이드로캐논", "하드플랜트", "블라스트번", "암석포", "스타어설트"]) {
  add(`rc-${k}`, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0], [0, 0], [0, 0]]);
  add(`rc-${k}-방어`, M(GAR, CTL, [MV(k)]), ctl([MV("방어"), SPL]), [[0, 0], [0, 1]]);
  add(`rc-${k}-대타`, M(GAR, CTL, [SPL, MV(k)]), ctl([SUB, SPL]), [[0, 0], [1, 1], [0, 1]]);
}

// ── E. 후공·조건 기술
for (const k of ["카운터", "미러코트", "메탈버스트", "앙갚음"]) {
  add(`ct-${k}-물리`, M(GAR, CTL, [MV(k)]), ctl([SLAM]));
  add(`ct-${k}-특수`, M(GAR, CTL, [MV(k)]), ctl([TBOLT]));
  add(`ct-${k}-변화`, M(GAR, CTL, [MV(k)]), ctl([MV("도깨비불")]));
  add(`ct-${k}-없음`, M(GAR, CTL, [MV(k)]), ctl([SPL]));
  add(`ct-${k}-대타`, M(GAR, CTL, [SPL, MV(k)]), ctl([SUB, SLAM]), [[0, 0], [1, 1]]);
}
add("ct-카운터-낮은HP", M(GAR, CTL, [MV("카운터")]), ctl([SLAM]), [[0, 0]], { ahp: 0.3 });
add("ct-카운터-막힘(옹골참)", M(GAR, AB("옹골참"), [MV("카운터")]), ctl([SLAM]));
add("ct-부리캐논-접촉", M(GAR, CTL, [MV("부리캐논")]), ctl([SLAM]));
add("ct-부리캐논-비접촉", M(GAR, CTL, [MV("부리캐논")]), ctl([TBOLT]));
add("ct-기습-공격", M(GAR, CTL, [MV("기습")]), ctl([SLAM]));
add("ct-기습-변화", M(GAR, CTL, [MV("기습")]), ctl([MV("도깨비불")]));
add("ct-기습-대기", M(GAR, CTL, [MV("기습")]), ctl([SPL]));
add("ct-기선제압-선공", M(GAR, CTL, [MV("기선제압")]), ctl([MV("전광석화")]));
add("ct-기선제압-일반", M(GAR, CTL, [MV("기선제압")]), ctl([SLAM]));
add("ct-속이기-1턴", M(GAR, CTL, [MV("속이기")]), ctl(), [[0, 0], [0, 0]]);
add("ct-속이기-2턴째", M(GAR, CTL, [SPL, MV("속이기")]), ctl(), [[0, 0], [1, 0]]);
add("ct-만나자마자-1턴", M(GAR, CTL, [MV("만나자마자")]), ctl(), [[0, 0], [0, 0]]);
add("ct-비장의무기-미사용", M(GAR, CTL, [SPL, SLAM, EQ, MV("비장의무기")]), ctl(), [[0, 0], [3, 0]]);
add("ct-비장의무기-모두사용", M(GAR, CTL, [SPL, SLAM, EQ, MV("비장의무기")]), ctl(), [[0, 0], [1, 0], [2, 0], [3, 0]]);
add("ct-폴터가이스트-도구", M(SP.고스트독, CTL, [MV("폴터가이스트")]), M(SNOR, CTL, [SPL], ["신비의물방울", "Mystic Water"]));
add("ct-폴터가이스트-무도구", M(SP.고스트독, CTL, [MV("폴터가이스트")]), ctl());
add("ct-아이언롤러-필드", M(SP.고스트독, CTL, [MV("아이언롤러")]), ctl(), [[0, 0]], { terrain: ["일렉트릭필드", "electricterrain"] });
add("ct-아이언롤러-없음", M(SP.고스트독, CTL, [MV("아이언롤러")]), ctl());
add("ct-트릭룸-순서", M(GAR, CTL, [MV("트릭룸"), SLAM]), ctl([SPL, SLAM]), [[0, 0], [1, 1]], { ahpAbs: 20 });
add("ct-트릭룸-없음", M(GAR, CTL, [SPL, SLAM]), ctl([SPL, SLAM]), [[0, 0], [1, 1]], { ahpAbs: 20 });

// ── F. 미래예지
add("fut-일반", M(GAR, CTL, [MV("미래예지"), SPL]), ctl(), [[0, 0], [1, 0], [1, 0], [1, 0]]);
add("fut-교체", M(GAR, CTL, [MV("미래예지"), SPL]), [M(SNOR, CTL, [SPL]), M(SP.전기, CTL, [SPL])], [[0, 0], [1, "s1"], [1, 0], [1, 0]]);
add("fut-대타", M(GAR, CTL, [MV("미래예지"), SPL]), ctl([SUB, SPL]), [[0, 0], [1, 1], [1, 1], [1, 1]]);
add("fut-중복", M(GAR, CTL, [MV("미래예지")]), ctl(), [[0, 0], [0, 0], [0, 0], [0, 0]]);

// ── G. 매직미러 반사: 변화기 전부(상대 방향 기술이 반사되는지)
const statusMoves = movesJson.filter((m) => m.category === "status" && enOf[m.name] && !m.selfFaints && !["대타출동", "변신", "배턴터치", "꼬리자르기", "썰렁개그", "막말내뱉기", "희망사항", "치유소원", "잠꼬대", "따라하기", "흉내쟁이", "카피"].includes(m.name)).map((m) => m.name);
for (const k of statusMoves) add("mm-" + k, M(GAR, CTL, [MV(k)]), ctl([SPL], SNOR, AB("매직미러")));

// ── H. 대타 생성 경계(최대 HP 183 → 비용 45)
for (const hp of [45, 46, 47, 60]) add("sub-hp-" + hp, M(GAR, CTL, [SUB]), ctl(), [[0, 0]], { ahpAbs: hp });
add("sub-중복", M(GAR, CTL, [SUB]), ctl(), [[0, 0], [0, 0]]);
add("sub-상대대타위", M(GAR, CTL, [SUB]), ctl([SUB, SPL]), [[0, 0]]);
// 반무적 × 번개·폭풍(번개는 데이터에 hidingBypassMultiplier가 있다 — SD는 번개가 하늘을 맞혀도 피해 배율이 없다)
for (const k of ["공중날기", "뛰어오르기"]) for (const dn of ["번개", "폭풍"]) add(`ch-${k}-${dn}`, M(GAR, CTL, [MV(k)]), ctl([MV(dn), SPL]), [[0, 0], [0, 1]]);
// 반사된 변화기의 타입·가루 면역: 시전자 타입별
const REFL = AB("매직미러");
const reflAt = (tn, sp, moves) => { for (const k of moves) add(`mm2-${tn}-${k}`, M(sp, CTL, [MV(k)]), ctl([SPL], SNOR, REFL)); };
reflAt("강철", ["대도각참", "Kingambit"], ["맹독", "독가루"]);
reflAt("풀", SP.풀, ["수면가루", "저리가루", "독가루", "씨뿌리기"]);
reflAt("독", SP.고스트독, ["맹독", "독가루"]);
reflAt("불꽃", ["리자몽", "Charizard"], ["도깨비불"]);
reflAt("전기", SP.전기, ["전기자석파", "저리가루"]);
reflAt("고스트", SP.고스트독, ["이상한빛"]);
reflAt("땅", SP.땅, ["전기자석파", "저리가루"]);
reflAt("드래곤땅", GAR, ["전기자석파"]);
// 반사 없이 같은 상대에게 직접(대조)
for (const [tn, sp] of [["땅", SP.땅], ["드래곤땅", GAR]]) add(`mm3-직접-${tn}-전기자석파`, M(SNOR, CTL, [MV("전기자석파")]), ctl([SPL], sp));
module.exports = { S };
