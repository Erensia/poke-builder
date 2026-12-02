// fix-84 검수 장면(연속기 × 대타). 기술·특성 이름은 대응표에서 찾는다(손 매핑 금지).
// TABLES=<자료/D3-검수자료> (기본: 이 파일 옆 ../D3-검수자료)
const fs = require("fs"), path = require("path");
const T = process.env.TABLES || path.join(__dirname, "../D3-검수자료");
const table = fs.readFileSync(path.join(T, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(T, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], PIKA = ["피카츄", "Pikachu"], KING = ["대도각참", "Kingambit"], KANGA = ["캥카", "Kangaskhan"], LUC = ["루카리오", "Lucario"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), SUB = MV("대타출동");
const HELMET = ["울퉁불퉁멧", "Rocky Helmet"], SITRUS = ["자뭉열매", "Sitrus Berry"], SHUCA = ["슈캐열매", "Shuca Berry"], CHILAN = ["카리열매", "Chilan Berry"];
const RED = ["레드카드", "Red Card"], EJECT = ["탈출버튼", "Eject Button"], BALLOON = ["풍선", "Air Balloon"];
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan, ...extra });
// 1턴: 상대 대타 / 2턴: 공격측 연속기(양측 최대 타수)
const sub2 = (id, { atk = GAR, aab = CTL, aitem = null, move = "본러시", def = SNOR, dab = CTL, ditem = null, ...extra } = {}) =>
  add(id, M(atk, aab, [SPL, MV(move)], aitem), M(def, dab, [SUB, SPL], ditem), [[0, 0], [1, 1]], { maxhits: true, ...extra });
const nosub = (id, { atk = GAR, aab = CTL, aitem = null, move = "본러시", def = SNOR, dab = CTL, ditem = null, ...extra } = {}) =>
  add(id, M(atk, aab, [SPL, MV(move)], aitem), M(def, dab, [SPL, SPL], ditem), [[0, 0], [1, 1]], { maxhits: true, ...extra });

// ── R. 설계서 §1 표 재현
sub2("R1-bonerush");
sub2("R2-scaleshot", { move: "스케일샷" });
sub2("R3-bulletseed", { move: "씨기관총" });
sub2("R4-tailslap", { move: "스위프뺨치기" });
sub2("R5-tailslap-roughskin", { move: "스위프뺨치기", dab: AB("까칠한피부") });
sub2("R6-tailslap-helmet", { move: "스위프뺨치기", ditem: HELMET });
nosub("R7-tailslap-nosub-roughskin", { move: "스위프뺨치기", dab: AB("까칠한피부") });
sub2("R8-doublehit", { move: "더블어택" });
sub2("R8-tripleaxel", { move: "트리플악셀" });
sub2("R8-dualwingbeat", { move: "더블윙" });
sub2("R9-bonerush-sitrus", { ditem: SITRUS });
sub2("R9-tailslap-sitrus", { move: "스위프뺨치기", ditem: SITRUS });
nosub("R9-bonerush-nosub-sitrus", { ditem: SITRUS });

// ── A. 나머지 연속기(14종 전수)
for (const k of ["록블라스트", "고드름침", "물수리검", "드래곤애로", "바늘미사일", "찍찍베기", "트윈빔"]) sub2("A-" + k, { move: k });

// ── H. 대타 HP·깨지는 타를 바꿔 본다
sub2("H1-pika-sub-tailslap", { move: "스위프뺨치기", def: PIKA });          // 작은 대타(1타에 파괴) → 본체 기절로 중단
sub2("H2-weak-attacker-tailslap", { atk: PIKA, move: "스위프뺨치기" });      // 약한 공격 → 늦게 깨짐 / 안 깨짐
sub2("H3-luc-bulletseed", { atk: LUC, move: "씨기관총" });
sub2("H4-low-def-hp", { move: "스위프뺨치기", dhp: 0.3 });                    // 대타 뒤 본체 HP가 적음 → 본체 타에서 기절·중단
sub2("H5-attacker-dies-helmet", { move: "스위프뺨치기", ditem: HELMET, ahpAbs: 40 }); // 본체 1타 멧 반동으로 공격측 기절 → 중단

// ── B. 대타가 깨진 뒤 본체 타에서 일어나는 반응(소비처)
sub2("B1-weakarmor", { move: "스위프뺨치기", dab: AB("깨어진갑옷") });
sub2("B2-stamina", { move: "스위프뺨치기", dab: AB("지구력") });
sub2("B3-shuca", { def: KING, ditem: SHUCA });                                   // 본러시 땅 ×2 → 깨진 뒤 본체 타에서 반감 열매
sub2("B3-chilan-tailslap", { move: "스위프뺨치기", ditem: CHILAN });              // 카리열매(노말이면 상성 무관)
sub2("B4-redcard", { move: "스위프뺨치기", ditem: RED });
sub2("B4-redcard-doublehit", { move: "더블어택", ditem: RED });                   // 마지막 타에 깨짐 → 본체 미적중
sub2("B4-redcard-disguise", { move: "록블라스트", def: ["따라큐", "Mimikyu"], dab: AB("탈"), ditem: RED }); // 대타 → 탈 → 본체
sub2("B5-ejectbutton", { move: "스위프뺨치기", ditem: EJECT });
sub2("B6-emergencyexit", { move: "스위프뺨치기", dab: AB("위기회피"), dhp: 0.75 }); // 대타 뒤 118 → 본체 타로 절반 아래
// 분노의경혈: 무도한행동(독 상대에게 항상 급소)로 급소를 고정
sub2("B7-angerpoint", { move: "스위프뺨치기", aab: AB("무도한행동"), dab: AB("분노의경혈"), dstatus: ["poison", "psn"] });
// 부리캐논: 2턴째 상대가 부리캐논(가열 중) — 공격측 접촉 연속기가 본체에 닿으면 화상
add("B8-beakblast", M(GAR, CTL, [SPL, MV("스위프뺨치기")]), M(SNOR, CTL, [SUB, MV("부리캐논")]), [[0, 0], [1, 1]], { maxhits: true });
// 독수: 2타 고정(더블어택), 작은 대타(피카츄) → 1타 대타 파괴, 2타 본체. 엔진은 확률을 rnd 0.05로 통과시킨다(피해 수치는 비교 제외)
add("B9-poisontouch", M(GAR, AB("독수"), [SPL, MV("더블어택")]), M(PIKA, CTL, [SUB, SPL]), [[0, 0], [1, 1]], { maxhits: true, rnd: 0.05, loose: true });
add("B9-poisontouch-nosub", M(GAR, AB("독수"), [SPL, MV("더블어택")]), M(PIKA, CTL, [SPL, SPL]), [[0, 0], [1, 1]], { maxhits: true, rnd: 0.05, loose: true });
// 매지션: 도구 없는 공격측
sub2("B10-magician-multi", { move: "스위프뺨치기", aab: AB("매지션"), ditem: HELMET });
add("B10-magician-single", M(GAR, AB("매지션"), [SPL, MV("누르기")]), M(SNOR, CTL, [SUB, SPL], HELMET), [[0, 0], [1, 1]]);
// 부자유친: 첫 타가 대타를 깨고 둘째 타가 본체 — 까칠한피부·울퉁불퉁멧
add("B11-parentalbond-rough", M(KANGA, AB("부자유친"), [SPL, MV("객기")]), M(PIKA, AB("까칠한피부"), [SUB, SPL]), [[0, 0], [1, 1]]);
add("B11-parentalbond-helmet", M(KANGA, AB("부자유친"), [SPL, MV("객기")]), M(PIKA, CTL, [SUB, SPL], HELMET), [[0, 0], [1, 1]]);
add("B11-parentalbond-nosub-rough", M(KANGA, AB("부자유친"), [SPL, MV("객기")]), M(PIKA, AB("까칠한피부"), [SPL, SPL]), [[0, 0], [1, 1]]);

// 부자유친 × 부가 효과: 첫 타가 대타를 깨고 둘째 타가 본체 — 마비(누르기)·도구 떨구기(탁쳐서떨구기)
const VENU = ["이상해꽃", "Venusaur"];
add("B12-pb-bodyslam", M(KANGA, AB("부자유친"), [SPL, MV("누르기")]), M(VENU, CTL, [SUB, SPL]), [[0, 0], [1, 1]], { maxhits: true, rnd: 0.05, loose: true }); // 마비 30%: SD 고정 통과, 엔진 rnd 0.05
add("B12-pb-knockoff", M(KANGA, AB("부자유친"), [SPL, MV("탁쳐서떨구기")]), M(VENU, CTL, [SUB, SPL], SITRUS), [[0, 0], [1, 1]]);

// ── C. 단타 대조(불변)
add("C1-single-sub-rough-helmet", M(GAR, CTL, [SPL, MV("누르기")]), M(SNOR, AB("까칠한피부"), [SUB, SPL], HELMET), [[0, 0], [1, 1]]);
add("C2-single-sub-redcard", M(GAR, CTL, [SPL, MV("누르기")]), M(SNOR, CTL, [SUB, SPL], RED), [[0, 0], [1, 1]]);
add("C3-single-sub-balloon", M(GAR, CTL, [SPL, MV("누르기")]), M(SNOR, CTL, [SUB, SPL], BALLOON), [[0, 0], [1, 1]]);
sub2("C4-multi-sub-balloon", { move: "스위프뺨치기", ditem: BALLOON });
module.exports = { S };
// ── X. 범위 밖 확인: 연속기 도중 자뭉열매(대타와 무관) — 엔진은 행동 끝에 1회
{
  const { S: SX } = module.exports;
  const SNORL = ["잠만보", "Snorlax"], GARC = ["한카리아스", "Garchomp"];
  SX.push({ id: "X1-bonerush-nosub-sitrus-hp140", a: [M(GARC, CTL, [MV("본러시")]), M(SNORL, CTL, [SPL])], d: [M(SNORL, CTL, [SPL], SITRUS), M(SNORL, CTL, [SPL])], plan: [[0, 0]], maxhits: true, dhpAbs: 140 });
}
