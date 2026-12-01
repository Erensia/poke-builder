// E10-15(fix-87에 합침) 후속 — 반무적 ×2 대상 확인: 땅 타입이 아닌 사용자(풀)가 공중날기·구멍파기 중일 때 상대 기술 피해
const base = require("./e10c-scen.cjs");
const fs = require("fs"), path = require("path");
const table = fs.readFileSync(path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GRASS = ["나무킹", "Sceptile"], FIRE = ["나인테일", "Ninetales"], CTL = ["먹보", abId["먹보"]], SPL = MV("잠꼬대");
const S = [];
const add = (id, a, d) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan: [[0, 0], [0, 1]] });
for (const hideMove of ["공중날기", "구멍파기", "다이빙", "뛰어오르기"]) for (const dm of ["번개", "폭풍", "떨어뜨리기", "지진", "파도타기", "10만볼트", "누르기"])
  add(`h-${hideMove}-${dm}`, M(GRASS, CTL, [MV(hideMove)]), M(SNOR, CTL, [MV(dm), SPL]));
// 대조: 숨지 않은 상대에게 같은 기술
for (const dm of ["번개", "폭풍", "지진", "파도타기"]) add(`h-대조-${dm}`, M(GRASS, CTL, [SPL]), M(SNOR, CTL, [MV(dm), SPL]));
// E10-17: 반격류 × 대타 — 느린 사용자(잠만보)가 되받는다(우선도 0인 메탈버스트·앙갚음은 상대가 먼저 움직여야 의미가 있다)
const GAR = ["한카리아스", "Garchomp"];
const ctr = (id, k, atk) => S.push({ id: "ctr-" + id, a: [M(SNOR, CTL, [SPL, MV(k)]), M(GRASS, CTL, [SPL])], d: [M(GAR, CTL, [MV("대타출동"), atk]), M(GRASS, CTL, [SPL])], plan: [[0, 0], [1, 1]] });
ctr("카운터-대타", "카운터", MV("누르기")); ctr("미러코트-대타", "미러코트", MV("10만볼트"));
ctr("메탈버스트-대타", "메탈버스트", MV("누르기")); ctr("앙갚음-대타", "앙갚음", MV("누르기"));
const ctr0 = (id, k, atk) => S.push({ id: "ctr-" + id, a: [M(SNOR, CTL, [SPL, MV(k)]), M(GRASS, CTL, [SPL])], d: [M(GAR, CTL, [SPL, atk]), M(GRASS, CTL, [SPL])], plan: [[0, 0], [1, 1]] });
ctr0("카운터-대조", "카운터", MV("누르기")); ctr0("미러코트-대조", "미러코트", MV("10만볼트")); ctr0("메탈버스트-대조", "메탈버스트", MV("누르기")); ctr0("앙갚음-대조", "앙갚음", MV("누르기"));
// 대타 HP가 반격 피해보다 작을 때 — 대타 남은 HP로 잘리고 초과분은 사라지는지는 대타 HP(58)와 받은 피해로 본다
// E10-16: 대타가 깨지는 타(작은 대타) — 라이츄(최대 HP 작아 대타 HP ≈ 15)
const RAI = ["라이츄", "Raichu"];
for (const k of ["드래곤테일", "배대뒤치기"]) {
  S.push({ id: "fs2-" + k + "-대타깨짐", a: [M(GAR, CTL, [SPL, MV(k)]), M(GRASS, CTL, [SPL])], d: [M(RAI, CTL, [MV("대타출동"), SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [1, 1]] });
  S.push({ id: "fs2-" + k + "-대타유지", a: [M(GAR, CTL, [SPL, MV(k)]), M(GRASS, CTL, [SPL])], d: [M(SNOR, CTL, [MV("대타출동"), SPL]), M(RAI, CTL, [SPL])], plan: [[0, 0], [1, 1]] });
}
module.exports = { S };
