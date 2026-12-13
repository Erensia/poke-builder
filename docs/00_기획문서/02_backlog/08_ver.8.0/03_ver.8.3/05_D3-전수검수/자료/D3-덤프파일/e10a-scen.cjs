// E10 기술 실행 대조 1묶음 — Champions가 동작을 바꾼 기술(트림·저주·사슬묶기·앙코르·배수의진·소금절이). 대조군은 효과 없는 기술이나 무동작 특성 먹보.
// 환경: E8TABLE(특성 대응표). 기술 한영 대응은 E10 대응표(e10map.cjs) 결과를 손으로 옮겼고 지문 대조(cmp)로 검증한다.
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], GENGAR = ["팬텀", "Gengar"], VAPOR = ["샤미드", "Vaporeon"], KING = ["대도각참", "Kingambit"];
const SPL = mv("잠꼬대", "Sleep Talk"), SLAM = mv("누르기", "Body Slam"), EQ = mv("지진", "Earthquake");
const BELCH = mv("트림", "Belch"), CURSE = mv("저주", "Curse"), DISABLE = mv("사슬묶기", "Disable"), ENCORE = mv("앙코르", "Encore"), NORETREAT = mv("배수의진", "No Retreat"), SALT = mv("소금절이", "Salt Cure");
const SITRUS = ["자뭉열매", "Sitrus Berry"];
const CTL = AB("먹보");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL], item = null, sp = SNOR) => M(sp, CTL, moves, item);
// 트림: 열매를 먹지 않아도 쓸 수 있다(Champions는 onDisableMove 제거)
add("belch-noberry", M(GAR, CTL, [BELCH]), ctl(), [[0, 0]]);
add("belch-berry-held", M(GAR, CTL, [BELCH], SITRUS), ctl(), [[0, 0]]);
// 저주: 고스트면 HP 1/2를 내고 상대에게 저주(턴 종료 1/4), 아니면 공격·방어 +1·스피드 −1
add("curse-ghost", M(GENGAR, CTL, [CURSE]), ctl(), [[0, 0], [0, 0], [0, 0]]);
add("curse-nonghost", M(SNOR, CTL, [CURSE]), ctl(), [[0, 0]]);
// 사슬묶기: Champions는 막힌 기술을 고를 수는 있고 쓰려 할 때 막힌다(onBeforeMove). 1턴째 상대가 누르기를 쓰고 2턴째 사슬묶기, 3턴째 상대가 누르기를 다시 시도
add("disable", M(GAR, CTL, [SPL, DISABLE]), M(SNOR, CTL, [SLAM, SPL]), [[0, 0], [1, 0], [0, 0]]);
add("disable-ctl", M(GAR, CTL, [SPL, DISABLE]), M(SNOR, CTL, [SLAM, SPL]), [[0, 0], [0, 0], [0, 0]]);
// 앙코르: Champions는 걸린 즉시 이번 턴 큐의 행동을 바꾼다 — 2턴째에 한카리아스(먼저)가 앙코르, 상대는 잠꼬대를 골랐지만 누르기로 바뀐다
add("encore", M(GAR, CTL, [SPL, ENCORE]), M(SNOR, CTL, [SLAM, SPL]), [[0, 0], [1, 1]]);
add("encore-ctl", M(GAR, CTL, [SPL, SPL]), M(SNOR, CTL, [SLAM, SPL]), [[0, 0], [1, 1]]);
// 배수의진: 능력치 전부 +1, 교체 불가(Champions는 trapped만) — 상승만 관측
add("noretreat", M(GAR, CTL, [NORETREAT]), ctl(), [[0, 0]]);
// 소금절이: 턴 종료마다 최대 HP 1/16, 물·강철 타입은 1/8
add("saltcure-normal", M(GAR, CTL, [SALT]), ctl(), [[0, 0], [0, 0], [0, 0]]);
add("saltcure-water", M(GAR, CTL, [SALT]), M(VAPOR, CTL, [SPL]), [[0, 0], [0, 0], [0, 0]]);
add("saltcure-steel", M(GAR, CTL, [SALT]), M(KING, CTL, [SPL]), [[0, 0], [0, 0], [0, 0]]);
module.exports = { S };
