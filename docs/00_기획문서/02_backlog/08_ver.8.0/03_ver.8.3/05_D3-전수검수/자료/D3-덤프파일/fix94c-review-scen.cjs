// fix-94 추가 검수 장면 — 최종안(별건 ①~③ 포함): isDamaging 파급, 버틴 타 집계, 실패 줄·lastTurnMoveFailed, S36(전기자석파 × 땅)
// A = p1(반격 사용자 또는 일반 공격자), D = p2. 둘 다 뒤에 나무킹 1마리. 특성은 학습 여부와 무관하게 지정한다.
// 옵션: dBoost/aBoost(공격·특공 랭크), dhpAbs/ahpAbs(HP 절대값). 이름은 대응표에서 자동으로 찾는다.
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "../D3-검수자료");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const IT = { 생명의구슬: "Life Orb", 조개껍질방울: "Shell Bell", 레드카드: "Red Card", 탈출버튼: "Eject Button", 기합의띠: "Focus Sash", 울퉁불퉁멧: "Rocky Helmet", 왕의징표석: "King's Rock", 자뭉열매: "Sitrus Berry", 큰뿌리: "Big Root" };
const I = (ko) => (ko ? [ko, IT[ko]] : null);
const SP = { 잠만보: "Snorlax", 한카리아스: "Garchomp", 나무킹: "Sceptile", 라이츄: "Raichu", 팬텀: "Gengar", 마기라스: "Tyranitar", 따라큐: "Mimikyu", 바리톱스: "Bastiodon", 캥카: "Kangaskhan", 하마돈: "Hippowdon", 가라르메더: "Stunfisk-Galar", 에브이: "Espeon", 리자몽: "Charizard" };
const M = (sp, ab, moves, item = null) => { if (!SP[sp]) throw new Error("종 없음 " + sp); return { sp: [sp, SP[sp]], ab: AB(ab), moves: moves.map(MV), item: I(item) }; };
const Z = "잠꼬대", SUB = "대타출동", END = "버티기", P = "방어", ST = "분함의발구르기";
const BENCH = M("나무킹", "먹보", [Z]);
const S = [];
const add = (id, a, d, plan, opt = {}) => S.push({ id, a: [a, BENCH], d: [d, BENCH], plan, ...opt });
const CT = ["카운터", "미러코트", "메탈버스트", "앙갚음"];
const atkOf = (k) => (k === "미러코트" ? "10만볼트" : "누르기");
const U = (k, ab = "먹보", item = null, extra = [], sp = "잠만보") => M(sp, ab, [Z, k, ...extra], item);
const D = (k, item = null, ab = "먹보", sp = "한카리아스") => M(sp, ab, [Z, atkOf(k), SUB, P], item);
const hit = [[1, 1]], subHit = [[0, 2], [1, 1]];
// ── fix-94 재검수(§3-8): 부자유친 × 반격. 사용자 = 캥카(부자유친 강제), 상대 = 한카리아스 기본
const KB = (k, item = null) => U(k, "부자유친", item, [], "캥카");
const KBab = (k, ab) => U(k, ab, null, [], "캥카");
// 1. 기본·대타(첫 타가 대타를 깸)·대타 생존(첫 타가 대타를 못 깸)·대조(부자유친 없음)
for (const k of CT) {
  add(`pb-${k}`, KB(k), D(k), hit);
  add(`pb-${k}-대타`, KB(k), D(k), subHit);
  add(`pb-${k}-대조`, KBab(k, "먹보"), D(k), hit);
  add(`pb-${k}-대타생존`, KB(k), M("잠만보", "먹보", [Z, k === "미러코트" ? "냉동빔" : "전광석화", SUB, P]), subHit);
  // 첫 타로 상대 기절 → 둘째 타 없음
  add(`pb-${k}-첫타KO`, KB(k), D(k), hit, { dhpAbs: 60 });
  // 둘째 타로 기절(첫 타 뒤 남은 HP < 반격 값)
  add(`pb-${k}-둘째KO`, KB(k), D(k), hit, { dhpAbs: 120 });
}
// 2. 둘째 타 × 탈(카운터는 고스트 면역이라 제외)
for (const k of ["미러코트", "메탈버스트", "앙갚음"]) add(`pb-${k}-탈`, KB(k), M("따라큐", "탈", [Z, k === "미러코트" ? "문포스" : "누르기", SUB, P]), hit);
add("pb-앙갚음-탈-울퉁불퉁멧", KB("앙갚음"), M("따라큐", "탈", [Z, "누르기", SUB, P], "울퉁불퉁멧"), hit);
// 3. 기합의띠·옹골참 — 첫 타를 버틴 뒤 둘째 타(미러코트는 특공 +6)
for (const k of CT) {
  const o = k === "미러코트" ? { dBoost: 6 } : {};
  const atk = k === "미러코트" ? "10만볼트" : "역린";
  add(`pb-${k}-기합의띠`, KB(k), M("한카리아스", "먹보", [Z, atk, SUB, P], "기합의띠"), hit, o);
  add(`pb-${k}-옹골참`, KB(k), M("한카리아스", "옹골참", [Z, atk, SUB, P]), hit, o);
}
// 4. 피격 반응 2회(접촉: 카운터·앙갚음 / 비접촉 대조), 둘째 타 전에 사용자가 쓰러지는 경우
for (const k of CT) {
  add(`pb-${k}-까칠한피부`, KB(k), D(k, null, "까칠한피부"), hit);
  add(`pb-${k}-울퉁불퉁멧`, KB(k), D(k, "울퉁불퉁멧"), hit);
}
for (const k of ["카운터", "앙갚음"]) {
  add(`pb-${k}-울퉁불퉁멧-사용자기절`, KB(k), D(k, "울퉁불퉁멧"), hit, { ahpAbs: 83 });
  add(`pb-${k}-까칠한피부-사용자기절`, KB(k), D(k, null, "까칠한피부"), hit, { ahpAbs: 78 });
}
// 5. 사용자 도구 1회: 생명의구슬·조개껍질방울(대타 유무), 레드카드·탈출버튼·매지션(대타를 첫 타가 깸)
for (const k of CT) {
  for (const it of ["생명의구슬", "조개껍질방울"]) { add(`pb-${k}-${it}`, KB(k, it), D(k), hit); add(`pb-${k}-${it}-대타`, KB(k, it), D(k), subHit); }
  add(`pb-${k}-조개껍질방울-대타생존`, KB(k, "조개껍질방울"), M("잠만보", "먹보", [Z, k === "미러코트" ? "냉동빔" : "전광석화", SUB, P]), subHit);
  for (const it of ["레드카드", "탈출버튼"]) { add(`pb-${k}-${it}`, KB(k), D(k, it), hit); add(`pb-${k}-${it}-대타`, KB(k), D(k, it), subHit); }
  add(`pb-${k}-조개껍질방울-레드카드-대타`, KB(k, "조개껍질방울"), D(k, "레드카드"), subHit);
  add(`pb-${k}-매지션-대타`, KBab(k, "매지션"), D(k, "큰뿌리"), subHit);
  add(`pb-${k}-매지션`, KBab(k, "매지션"), D(k, "큰뿌리"), hit);
}
// 6. 대조: 실패한 반격(부자유친) — 둘째 타가 없어야 한다
add("pb-카운터-고스트", KB("카운터"), M("팬텀", "먹보", [Z, "누르기", SUB, P]), hit);
add("pb-카운터-피해0", KB("카운터"), D("카운터"), [[1, 0]]);
// 7. 범위 확인 — 조개껍질방울 × 대타를 깬 뒤 본체에 닿는 일반 공격(부자유친 누르기·더블윙)
add("gen-부자유친누르기-조개껍질방울-대타", M("캥카", "부자유친", [Z, "누르기"], "조개껍질방울"), M("한카리아스", "먹보", [Z, "누르기", SUB, P]), [[0, 2], [1, 0]], { ahpAbs: 100 });
add("gen-더블윙-조개껍질방울-대타", M("캥카", "먹보", [Z, "더블윙"], "조개껍질방울"), M("한카리아스", "먹보", [Z, "누르기", SUB, P]), [[0, 2], [1, 0]], { ahpAbs: 100, aBoost: 2 });
add("gen-부자유친누르기-조개껍질방울", M("캥카", "부자유친", [Z, "누르기"], "조개껍질방울"), M("한카리아스", "먹보", [Z, "누르기", SUB, P]), [[1, 0]], { ahpAbs: 100 });
module.exports = { S };
