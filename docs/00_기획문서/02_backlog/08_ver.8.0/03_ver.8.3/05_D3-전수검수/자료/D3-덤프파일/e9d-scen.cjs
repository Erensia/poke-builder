// E9 도구 실행 대조 4묶음 — 내던지기(던진 도구의 효과)·도구 교환(트릭·바꿔치기·탐내기)·도구 제거(부식가스)·리사이클·도구 억제(서투름·매직룸).
// 환경: E8TABLE(특성 대응표)·E9MAP(e9map.json). 대조군은 효과 없는 중립 도구(신비의물방울)나 도구 없음.
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const itemMap = {}; for (const r of JSON.parse(fs.readFileSync(process.env.E9MAP || "e9map.json", "utf8"))) itemMap[r.ko] = r.sdName;
const IT = (ko) => { if (!itemMap[ko]) throw new Error("도구 대응표에 없음 " + ko); return [ko, itemMap[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], HIPPO = ["하마돈", "Hippowdon"], PIKA = ["피카츄", "Pikachu"], KING = ["대도각참", "Kingambit"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), SLAM = mv("누르기", "Body Slam");
const FLING = mv("내던지기", "Fling"), BULL = mv("땅고르기", "Bulldoze"), SAND = mv("모래뿌리기", "Sand Attack"), TAUNT = mv("도발", "Taunt"), HBLOCK = mv("회복봉인", "Heal Block");
const MROOM = mv("매직룸", "Magic Room"), TRICK = mv("트릭", "Trick"), SWITCH = mv("바꿔치기", "Switcheroo"), COVET = mv("탐내기", "Covet"), GAS = mv("부식가스", "Corrosive Gas"), RECYCLE = mv("리사이클", "Recycle");
const CTL = AB("먹보"), NEUTRAL = "신비의물방울";
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL], item = null, sp = SNOR) => M(sp, CTL, moves, item);
// 던지는 쪽: 한카리아스(보유 도구 = 인자). 1턴째 내던지기
const thrower = (item, extra = []) => M(GAR, CTL, [FLING, ...extra], item ? IT(item) : null);
// 1) 던진 도구의 부가효과 — 상대에게 직접 적용
add("fl-lightball", thrower("전기구슬"), ctl(), [[0, 0]]);
add("fl-lightball-ctl", thrower(NEUTRAL), ctl(), [[0, 0]]);
add("fl-lightball-elec", thrower("전기구슬"), ctl([SPL], null, PIKA), [[0, 0]]);          // 전기 타입은 마비 면역
add("fl-poisonbarb", thrower("독바늘"), ctl(), [[0, 0]]);
add("fl-poisonbarb-ctl", thrower(NEUTRAL), ctl(), [[0, 0]]);
add("fl-poisonbarb-steel", thrower("독바늘"), ctl([SPL], null, KING), [[0, 0]]);           // 강철 타입은 독 면역
add("fl-kingsrock", thrower("왕의징표석"), M(SNOR, CTL, [SLAM]), [[0, 0]]);               // 먼저 던지면 풀죽음 → 상대 반격 aLost 0
add("fl-kingsrock-ctl", thrower(NEUTRAL), M(SNOR, CTL, [SLAM]), [[0, 0]]);
add("fl-kingsrock-slow", M(SNOR, CTL, [FLING], IT("왕의징표석")), M(HIPPO, CTL, [SLAM]), [[0, 0]]); // 나중에 던지면 풀죽음 무의미(상대가 이미 행동)
add("fl-kingsrock-slow-ctl", M(SNOR, CTL, [FLING], IT(NEUTRAL)), M(HIPPO, CTL, [SLAM]), [[0, 0]]);
// 2) 허브 — 하양허브(상대 랭크 하락 복구, 명중·회피 포함)·멘탈허브(도발·회복봉인 해제)
add("fl-whiteherb", thrower("하양허브", [BULL]), ctl(), [[1, 0], [0, 0]]);
add("fl-whiteherb-ctl", thrower(NEUTRAL, [BULL]), ctl(), [[1, 0], [0, 0]]);
add("fl-whiteherb-acc", thrower("하양허브", [SAND]), ctl(), [[1, 0], [0, 0]]);
add("fl-whiteherb-acc-ctl", thrower(NEUTRAL, [SAND]), ctl(), [[1, 0], [0, 0]]);
add("fl-mentalherb-taunt", thrower("멘탈허브", [TAUNT]), M(SNOR, CTL, [SLAM, SPL]), [[1, 0], [0, 0]]);
add("fl-mentalherb-taunt-ctl", thrower(NEUTRAL, [TAUNT]), M(SNOR, CTL, [SLAM, SPL]), [[1, 0], [0, 0]]);
add("fl-mentalherb-hblock", thrower("멘탈허브", [HBLOCK]), ctl(), [[1, 0], [0, 0]]);
add("fl-mentalherb-hblock-ctl", thrower(NEUTRAL, [HBLOCK]), ctl(), [[1, 0], [0, 0]]);
// 3) 던진 열매 — 맞은 쪽이 먹은 것처럼 발동(HP 조건 무시): 회복 열매·상태 회복 열매
add("fl-sitrus", thrower("자뭉열매"), ctl(), [[0, 0]], { dhp: 0.4 });
add("fl-sitrus-full", thrower("자뭉열매"), ctl(), [[0, 0]]);
add("fl-sitrus-ctl", thrower(NEUTRAL), ctl(), [[0, 0]], { dhp: 0.4 });
add("fl-oran", thrower("오랭열매"), ctl(), [[0, 0]], { dhp: 0.4 });
for (const [item, st] of [["리샘열매", ["burn", "brn"]], ["복분열매", ["burn", "brn"]], ["복슝열매", ["poison", "psn"]], ["버치열매", ["paralysis", "par"]], ["유루열매", ["sleep", "slp"]]]) {
  add(`fl-${item}`, thrower(item), ctl(), [[0, 0]], { dstatus: st });
  add(`fl-${item}-ctl`, thrower(NEUTRAL), ctl(), [[0, 0]], { dstatus: st });
}
add("fl-resistberry", thrower("오카열매"), ctl(), [[0, 0]]);                               // 반감 열매: 먹히되 효과 없음, 던진 쪽 도구만 사라진다
add("fl-ironball", thrower("검은철구"), ctl(), [[0, 0]]);                                   // 위력 130
add("fl-ironball-ctl", thrower(NEUTRAL), ctl(), [[0, 0]]);
// 4) 던지기가 실패하는 경우
add("fl-noitem", thrower(null), ctl(), [[0, 0]]);
add("fl-klutz", M(GAR, AB("서투름"), [FLING], IT(NEUTRAL)), ctl(), [[0, 0]]);
add("fl-magicroom", M(GAR, CTL, [SPL, FLING], IT(NEUTRAL)), M(SNOR, CTL, [MROOM, SPL]), [[0, 0], [1, 1]]);
// 5) 도구 교환·제거·회수
add("tr-trick", M(GAR, CTL, [TRICK], IT("생명의구슬")), ctl(), [[0, 0]]);                   // 구슬이 상대에게 → aItem 없음/dItem 있음
add("tr-trick-ctl", M(GAR, CTL, [TRICK], null), ctl(), [[0, 0]]);
add("tr-switcheroo", M(GAR, CTL, [SWITCH], IT("생명의구슬")), ctl(), [[0, 0]]);
add("tr-covet", M(GAR, CTL, [COVET]), ctl([SPL], IT("생명의구슬")), [[0, 0]]);              // 탐내기: 공격하며 도구를 훔친다
add("tr-covet-ctl", M(GAR, CTL, [COVET]), ctl(), [[0, 0]]);
add("tr-gas", M(GAR, CTL, [GAS]), ctl([SPL], IT("생명의구슬")), [[0, 0]]);                 // 부식가스: 상대 도구를 녹인다
add("tr-gas-ctl", M(GAR, CTL, [GAS]), ctl(), [[0, 0]]);
add("tr-recycle", M(GAR, CTL, [EQ]), ctl([SPL, RECYCLE], IT("자뭉열매")), [[0, 0], [0, 1]], { dhp: 0.55 }); // 1턴째 열매를 먹고, 2턴째 리사이클로 되찾는다
add("tr-recycle-ctl", M(GAR, CTL, [EQ]), ctl([SPL, RECYCLE], null), [[0, 0], [0, 1]], { dhp: 0.55 });
// 6) 도구 억제 — 매직룸(양쪽 도구 무효)·서투름(자기 도구 무효)
add("su-magicroom-orb", M(GAR, CTL, [SPL, EQ], IT("생명의구슬")), M(SNOR, CTL, [MROOM, SPL]), [[0, 0], [1, 1]]);
add("su-magicroom-orb-ctl", M(GAR, CTL, [SPL, EQ], null), M(SNOR, CTL, [MROOM, SPL]), [[0, 0], [1, 1]]);
add("su-klutz-scarf", M(SNOR, AB("서투름"), [EQ], IT("구애스카프")), M(HIPPO, CTL, [SLAM]), [[0, 0]], { dhp: 0.05 }); // 서투름이면 스카프 ×1.5 없음 → 하마돈이 먼저
add("su-klutz-scarf-ctl", M(SNOR, CTL, [EQ], IT("구애스카프")), M(HIPPO, CTL, [SLAM]), [[0, 0]], { dhp: 0.05 });
// 6-2) 회복봉인(사이코노이즈) × 멘탈허브 — Showdown 멘탈허브는 헤롱헤롱·도발·앙코르·사슬묶기·괴롭히기에 더해 회복봉인(healblock)도 푼다
const PSN = mv("사이코노이즈", "Psychic Noise"), THIEF = mv("도둑질", "Thief");
add("mh-hblock-holder", M(GAR, CTL, [PSN]), ctl([SPL], IT("멘탈허브")), [[0, 0]]);
add("mh-hblock-holder-ctl", M(GAR, CTL, [PSN]), ctl([SPL], IT(NEUTRAL)), [[0, 0]]);
add("fl-mentalherb-psnoise", thrower("멘탈허브", [PSN]), ctl(), [[1, 0], [0, 0]]);
add("fl-mentalherb-psnoise-ctl", thrower(NEUTRAL, [PSN]), ctl(), [[1, 0], [0, 0]]);
// 6-3) 도구를 훔치는 기술 × 생명의구슬 — 훔친 직후의 반동
add("tr-thief-orb", M(GAR, CTL, [THIEF]), ctl([SPL], IT("생명의구슬")), [[0, 0]]);
add("tr-thief-orb-ctl", M(GAR, CTL, [THIEF]), ctl(), [[0, 0]]);
// 6-4) 전기구슬(피카츄 공격·특공 ×2)·던진 배리열매(얼음 해동)
add("lb-lightball", M(PIKA, CTL, [mv("10만볼트", "Thunderbolt")], IT("전기구슬")), ctl(), [[0, 0]]);
add("lb-lightball-ctl", M(PIKA, CTL, [mv("10만볼트", "Thunderbolt")], null), ctl(), [[0, 0]]);
add("lb-lightball-phys", M(PIKA, CTL, [mv("아이언테일", "Iron Tail")], IT("전기구슬")), ctl(), [[0, 0]]);
add("lb-lightball-phys-ctl", M(PIKA, CTL, [mv("아이언테일", "Iron Tail")], null), ctl(), [[0, 0]]);
add("fl-aspear", thrower("배리열매"), ctl(), [[0, 0]], { dstatus: ["freeze", "frz"] });
add("fl-aspear-ctl", thrower(NEUTRAL), ctl(), [[0, 0]], { dstatus: ["freeze", "frz"] });
module.exports = { S };
