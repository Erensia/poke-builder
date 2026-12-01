// fix-78 검수 장면(일회용) — E9-03 멘탈허브×회복봉인, E9-04 훔친 생명의구슬 반동, E9-05 과사열매 PP.
// 환경: E8TABLE(특성 대응표)·E9MAP(E9-도구대응표.json). 실행기: fix78-review-sd.cjs / fix78-review-engine.mjs
// 장면 확장 필드: dvol/avol(턴 전 휘발 상태), dpp/app({기술 인덱스: PP}), ahp/dhp(최대 HP 비율), dsub(대타 세움)
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const itemMap = {}; for (const r of JSON.parse(fs.readFileSync(process.env.E9MAP || "e9map.json", "utf8"))) itemMap[r.ko] = r.sdName;
const IT = (ko) => { if (!itemMap[ko]) throw new Error("도구 대응표에 없음 " + ko); return [ko, itemMap[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], HIPPO = ["하마돈", "Hippowdon"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), SLAM = mv("누르기", "Body Slam"), REC = mv("HP회복", "Recover");
const FLING = mv("내던지기", "Fling"), TAUNT = mv("도발", "Taunt"), TRICK = mv("트릭", "Trick"), TORMENT = mv("트집", "Torment");
const PSN = mv("사이코노이즈", "Psychic Noise"), THIEF = mv("도둑질", "Thief"), COVET = mv("탐내기", "Covet");
const BUGBITE = mv("벌레먹기", "Bug Bite"), TEA = mv("다과회", "Teatime"), SUB = mv("대타출동", "Substitute");
const CTL = AB("먹보"), NEUTRAL = "신비의물방울";
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const both = (id, f) => { f(id, "멘탈허브"); f(id + "-ctl", NEUTRAL); };

// ── E9-03 멘탈허브 × 회복봉인 ──
// ① 보유: 사이코노이즈 → 보유자가 같은 턴 HP회복(느림) — 허브가 풀면 회복 성공
both("mh-hold-rec", (id, it) => add(id, M(GAR, CTL, [PSN]), M(SNOR, CTL, [REC], IT(it)), [[0, 0]], { dhp: 0.5 }));
// ③ 던진 허브: 1턴 사이코노이즈, 2턴 내던지기(허브) 뒤 상대 HP회복
// (SD는 회복봉인 중 HP회복을 선택 단계에서 막으므로, 관측은 2턴 끝 먹다남은음식 회복 여부로 한다 — 회복량은 엔진 1/6·SD 1/16 별건)
both("mh-fling-lefties", (id, it) => add(id, M(GAR, CTL, [PSN, FLING], IT(it)), M(SNOR, CTL, [SPL], IT("먹다남은음식")), [[0, 0], [1, 0]], { dhp: 0.5 }));
both("mh-hold-lefties", (id, it) => add(id, M(GAR, CTL, [PSN]), M(SNOR, CTL, [SPL], IT(it)), [[0, 0]], { dhp: 0.5 }));
// 일괄 해제 경계: 도발·회복봉인이 이미 걸린 채로 멘탈허브를 받는다(트릭) — SD는 받는 순간(onUpdate) 둘 다 해제
both("mh-trick-multi", (id, it) => add(id, M(GAR, CTL, [TRICK], IT(it)), M(SNOR, CTL, [SPL, REC]), [[0, 1]], { dhp: 0.5, dvol: ["taunt", "healblock"] }));
// 일괄 해제 경계: 도발이 걸린 채로 도둑질로 멘탈허브를 훔친다 — 훔친 쪽(공격자) 기준
both("mh-thief-taunted", (id, it) => add(id, M(GAR, CTL, [THIEF, SPL]), M(SNOR, CTL, [SPL], IT(it)), [[0, 0], [0, 0]], { avol: ["taunt"] }));

// ── E9-04 훔친 생명의구슬 ──
for (const [mvv, tag] of [[THIEF, "thief"], [COVET, "covet"]]) {
  add(`lo-${tag}`, M(GAR, CTL, [mvv]), M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]]);
  add(`lo-${tag}-other`, M(GAR, CTL, [mvv]), M(SNOR, CTL, [SPL], IT(NEUTRAL)), [[0, 0]]);
  add(`lo-${tag}-none`, M(GAR, CTL, [mvv]), M(SNOR, CTL, [SPL]), [[0, 0]]);
}
add("lo-thief-mguard", M(GAR, AB("매직가드"), [THIEF]), M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]]);
add("lo-thief-sforce", M(GAR, AB("우격다짐"), [THIEF]), M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]]);
// ⑥ 반동으로 공격자 기절(파티 2마리 → 교체 요청, 1마리 → 패배)
add("lo-thief-faint", M(GAR, CTL, [THIEF]), M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]], { ahpAbs: 1 });
add("lo-thief-faint-solo", [M(GAR, CTL, [THIEF])], M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]], { ahpAbs: 1 });
// 상대 기절(도둑질로 쓰러뜨림) — 훔치는가·반동이 있는가
add("lo-thief-kofoe", M(GAR, CTL, [THIEF]), M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]], { dhpAbs: 1 });
// 대타: 훔치지 못함 → 반동 없음
add("lo-thief-sub", M(GAR, CTL, [SPL, THIEF]), M(SNOR, CTL, [SUB, SPL], IT("생명의구슬")), [[0, 0], [1, 1]]);
// 매지션(도둑질이 아닌 기술로 상대 구슬을 가져감) — 반동 여부
add("lo-magician", M(GAR, AB("매지션"), [EQ]), M(SNOR, CTL, [SPL], IT("생명의구슬")), [[0, 0]]);
// 탈(미믹큐) — 피해 0으로 막혀도 훔치는가
add("lo-thief-disguise", M(GAR, CTL, [THIEF]), M(["따라큐", "Mimikyu"], AB("탈"), [SPL], IT("생명의구슬")), [[0, 0]]);

// ── E9-05 과사열매 PP ──
// 상대 기술 [잠꼬대, 누르기]. dpp로 남은 PP를 정한다. 상대는 1턴째 잠꼬대(PP 1 소모)를 쓴다(던지기보다 늦다).
add("lp-fling-zero", M(GAR, CTL, [FLING], IT("과사열매")), M(SNOR, CTL, [SPL, SLAM]), [[0, 0]], { dpp: { 0: 5, 1: 0 } });
add("lp-fling-first", M(GAR, CTL, [FLING], IT("과사열매")), M(SNOR, CTL, [SPL, SLAM]), [[0, 0]], { dpp: { 0: 5, 1: 3 } });
add("lp-fling-second", M(GAR, CTL, [FLING], IT("과사열매")), M(SNOR, CTL, [SPL, SLAM]), [[0, 0]], { dpp: { 1: 3 } });
add("lp-fling-full", M(GAR, CTL, [FLING], IT("과사열매")), M(SNOR, CTL, [SPL, SLAM]), [[0, 0]]);
add("lp-fling-ctl", M(GAR, CTL, [FLING], IT(NEUTRAL)), M(SNOR, CTL, [SPL, SLAM]), [[0, 0]], { dpp: { 0: 5, 1: 0 } });
add("lp-fling-ripen", M(GAR, CTL, [FLING], IT("과사열매")), M(SNOR, AB("숙성"), [SPL, SLAM]), [[0, 0]], { dpp: { 1: 0 } });
// ⑩ 벌레먹기(공격자가 먹음)·다과회(양쪽이 먹음)
add("lp-bugbite", M(GAR, CTL, [BUGBITE, SLAM]), M(SNOR, CTL, [SPL], IT("과사열매")), [[0, 0]], { app: { 1: 0 } });
add("lp-bugbite-ctl", M(GAR, CTL, [BUGBITE, SLAM]), M(SNOR, CTL, [SPL], IT(NEUTRAL)), [[0, 0]], { app: { 1: 0 } });
add("lp-teatime", M(GAR, CTL, [TEA, SLAM], IT("과사열매")), M(SNOR, CTL, [SPL, SLAM], IT("과사열매")), [[0, 0]], { app: { 1: 0 }, dpp: { 1: 0 } });
// ⑫ 보유 자동 발동(불변): 누르기 PP 1 → 사용해 0 → 즉시 +10
add("lp-hold-auto", M(GAR, CTL, [SPL]), M(SNOR, CTL, [SLAM, SPL], IT("과사열매")), [[0, 0]], { dpp: { 0: 1 } });
module.exports = { S };
// ── 추가(검수): 나쁜손버릇이 공격자의 생명의구슬을 가져가면 반동이 없는가(E9-04의 거울 경우) ──
const CLAW = mv("드래곤클로", "Dragon Claw"), WEAV = ["포푸니라", "Weavile"];
S.push({ id: "lo-pickpocket", a: [M(GAR, CTL, [CLAW], IT("생명의구슬")), M(SNOR, CTL, [SPL])], d: [M(WEAV, AB("나쁜손버릇"), [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], acc6: true });
S.push({ id: "lo-pickpocket-ctl", a: [M(GAR, CTL, [CLAW], IT("생명의구슬")), M(SNOR, CTL, [SPL])], d: [M(WEAV, CTL, [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], acc6: true });
// ── 추가(검수): 변신(괴짜 메타몽)한 쪽에 과사열매를 던진다 — 변신 기술의 최대 PP는 5 ──
const DITTO = ["메타몽", "Ditto"];
S.push({ id: "lp-ditto", a: [M(GAR, CTL, [FLING, SPL], IT("과사열매")), M(SNOR, CTL, [SPL])], d: [M(DITTO, AB("괴짜"), [FLING, SPL]), M(SNOR, CTL, [SPL])], plan: [[1, 1], [0, 1]], acc6: true });
