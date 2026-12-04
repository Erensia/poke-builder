// fix-94 검수 장면 — 반격 기술(카운터·미러코트·메탈버스트·앙갚음) × 상대 대타, 그리고 HP 보호·탈·피격 반응·나무열매 대조
// A = 반격 사용자(기본 잠만보, 느림), D = 상대(기본 한카리아스). 둘 다 뒤에 나무킹 1마리.
// 대타 장면: 1턴 A 잠꼬대 / D 대타출동, 2턴 A 반격 / D 공격. 대타 없는 장면: 1턴 A 반격 / D 공격.
// 옵션: dBoost(상대 공격 랭크), aBoostDef 없음. 기술·특성 이름은 대응표에서 자동으로 찾는다.
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "tbl");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves: moves.map(MV), item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], GRASS = ["나무킹", "Sceptile"], RAI = ["라이츄", "Raichu"];
const GEN = ["팬텀", "Gengar"], TTAR = ["마기라스", "Tyranitar"], MIMI = ["따라큐", "Mimikyu"];
const CTL = AB("먹보"), Z = "잠꼬대", SUB = "대타출동";
const BENCH = M(GRASS, CTL, [Z]);
const S = [];
const add = (id, a, d, plan, opt = {}) => S.push({ id, a: [a, BENCH], d: [d, BENCH], plan, ...opt });
const CT = ["카운터", "미러코트", "메탈버스트", "앙갚음"];
const atkOf = (k) => (k === "미러코트" ? "10만볼트" : "누르기");
const A = (k, sp = SNOR, ab = CTL, item = null) => M(sp, ab, [Z, k], item);
// 1. 대타 앞 반격(설계서 §1 표) / 대조(대타 없음)
for (const k of CT) {
  add(`${k}-대타`, A(k), M(GAR, CTL, [SUB, atkOf(k)]), [[0, 0], [1, 1]]);
  add(`${k}-대조`, A(k), M(GAR, CTL, [Z, atkOf(k)]), [[1, 1]]);
}
// 2. 반격 피해 < 대타 HP(대타 생존) — 상대 잠만보 대타, 전광석화(물리)·냉동빔(특수)
for (const k of CT) add(`${k}-대타생존`, A(k), M(SNOR, CTL, [SUB, k === "미러코트" ? "냉동빔" : "전광석화"]), [[0, 0], [1, 1]]);
// 3. 실패(불변): 고스트에게 카운터·악에게 미러코트(대타 있음/없음), 받은 피해 0, 상대 방어, 사용자 대타가 대신 맞음
add("카운터-고스트-대타", A("카운터"), M(GEN, CTL, [SUB, "누르기"]), [[0, 0], [1, 1]]);
add("카운터-고스트", A("카운터"), M(GEN, CTL, [Z, "누르기"]), [[1, 1]]);
add("미러코트-악-대타", A("미러코트"), M(TTAR, CTL, [SUB, "10만볼트"]), [[0, 0], [1, 1]]);
for (const k of CT) {
  add(`${k}-피해0-대타`, A(k), M(GAR, CTL, [SUB, Z]), [[0, 0], [1, 1]]);
  add(`${k}-방어`, A(k), M(GAR, CTL, [Z, "방어"]), [[1, 1]]);
  add(`${k}-자기대타`, M(SNOR, CTL, [SUB, k]), M(GAR, CTL, [Z, atkOf(k)]), [[0, 0], [1, 1]]);
}
// 4. HP 보호(검수 포인트 3) — 상대가 풀 HP에서 치명 반격을 받는다(미러코트는 특공 +6으로 받은 피해를 키움)
for (const k of CT) {
  const atk = k === "미러코트" ? "10만볼트" : "역린";
  const o = k === "미러코트" ? { dBoost: 6 } : {};
  add(`${k}-기합의띠`, A(k), M(GAR, CTL, [Z, atk], ["기합의띠", "Focus Sash"]), [[1, 1]], o);
  add(`${k}-옹골참`, A(k), M(GAR, AB("옹골참"), [Z, atk]), [[1, 1]], o);
}
// 탈: 따라큐(고스트·페어리) — 카운터는 고스트 면역, 미러코트·메탈버스트·앙갚음은 닿는다
for (const k of CT) add(`${k}-탈`, A(k), M(MIMI, AB("탈"), [Z, k === "미러코트" ? "문포스" : "누르기"]), [[1, 1]]);
// 5. 피격 반응(검수 포인트 2) — 까칠한피부·울퉁불퉁멧(접촉: 카운터·앙갚음 / 비접촉: 미러코트·메탈버스트), 나무열매
for (const k of CT) {
  add(`${k}-까칠한피부`, A(k), M(GAR, AB("까칠한피부"), [Z, atkOf(k)]), [[1, 1]]);
  add(`${k}-울퉁불퉁멧`, A(k), M(GAR, CTL, [Z, atkOf(k)], ["울퉁불퉁멧", "Rocky Helmet"]), [[1, 1]]);
  add(`${k}-자뭉열매`, A(k), M(GAR, CTL, [Z, atkOf(k)], ["자뭉열매", "Sitrus Berry"]), [[1, 1]]);
  add(`${k}-까칠한피부-대타`, A(k), M(GAR, AB("까칠한피부"), [SUB, atkOf(k)]), [[0, 0], [1, 1]]);
}
// 6. 별건 확인 — 반격 사용자가 기합의띠로 버틴 뒤의 반격 피해(받은 피해 = 실제로 깎인 양인가, 굴린 피해인가)
for (const k of ["카운터", "메탈버스트"]) add(`${k}-사용자띠`, M(RAI, CTL, [Z, k], ["기합의띠", "Focus Sash"]), M(SNOR, CTL, [Z, "누르기"]), [[1, 1]], { dBoost: 6 });
// 7. 대조 — 반격을 맞은 상대의 레드카드·탈출버튼(대타 있음/없음)
for (const k of ["카운터", "메탈버스트"]) for (const [ko, en] of [["레드카드", "Red Card"], ["탈출버튼", "Eject Button"]]) {
  add(`${k}-${ko}`, A(k), M(GAR, CTL, [Z, "누르기"], [ko, en]), [[1, 1]]);
  add(`${k}-${ko}-대타`, A(k), M(GAR, CTL, [SUB, "누르기"], [ko, en]), [[0, 0], [1, 1]]);
}
// 8. 별건 확인 — 반격 사용자의 생명의구슬·조개껍질방울(Showdown: 카테고리 Status가 아니면 반동, totalDamage면 회복)
for (const k of ["카운터", "메탈버스트"]) for (const [ko, en] of [["생명의구슬", "Life Orb"], ["조개껍질방울", "Shell Bell"]]) {
  add(`${k}-사용자${ko}`, A(k, SNOR, CTL, [ko, en]), M(GAR, CTL, [Z, "누르기"]), [[1, 1]]);
  add(`${k}-사용자${ko}-대타`, A(k, SNOR, CTL, [ko, en]), M(GAR, CTL, [SUB, "누르기"]), [[0, 0], [1, 1]]);
}
// 9. 패치의 곁효과 대조 — 반격 피해로 일루전이 풀리는가, 발끈(HP 절반 문턱)이 듣는가(regress 변경 판에서 나온 것)
add("카운터-일루전", A("카운터"), M(["조로아크", "Zoroark"], AB("일루전"), [Z, "누르기"]), [[1, 1]]);
add("메탈버스트-일루전", A("메탈버스트"), M(["조로아크", "Zoroark"], AB("일루전"), [Z, "누르기"]), [[1, 1]]);
for (const k of ["카운터", "메탈버스트"]) add(`${k}-발끈`, A(k), M(["할비롱", "Drampa"], AB("발끈"), [Z, "누르기"]), [[1, 1]]);
add("카운터-발끈-대타", A("카운터"), M(["할비롱", "Drampa"], AB("발끈"), [SUB, "누르기"]), [[0, 0], [1, 1]]);
const BAS = ["바리톱스", "Bastiodon"];
add("메탈버스트-사용자옹골참", M(BAS, AB("옹골참"), [Z, "메탈버스트"]), M(SNOR, CTL, [Z, "지진"]), [[1, 1]], { dBoost: 6 });
add("카운터-사용자옹골참", M(BAS, AB("옹골참"), [Z, "카운터"]), M(SNOR, CTL, [Z, "지진"]), [[1, 1]], { dBoost: 6 });
module.exports = { S };
