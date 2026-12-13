// fix-80(트림) 검수 장면 — 공격측 기술 0번은 항상 트림. plan의 문자열: "s" = 교체, "m<n>" = n번 기술 + 메가진화
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE, "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const CTL = ["먹보", abId["먹보"]];
const M = (sp, moves, item = null, extra = {}) => ({ sp, ab: CTL, moves, item, ...extra });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"];
const BELCH = ["트림", "Belch"], SPL = ["잠꼬대", "Sleep Talk"], ICE = ["냉동빔", "Ice Beam"], FLING = ["내던지기", "Fling"], TEA = ["다과회", "Teatime"];
const KNOCK = ["탁쳐서떨구기", "Knock Off"], THIEF = ["도둑질", "Thief"], BUG = ["벌레먹기", "Bug Bite"], PLUCK = ["쪼아대기", "Pluck"];
const SLAM = ["누르기", "Body Slam"], STUFF = ["볼가득넣기", "Stuff Cheeks"], GLARE = ["뱀눈초리", "Glare"], REST = ["잠자기", "Rest"], PROTECT = ["방어", "Protect"];
const SIT = ["자뭉열매", "Sitrus Berry"], YACHE = ["플카열매", "Yache Berry"], LUM = ["리샘열매", "Lum Berry"], CHESTO = ["유루열매", "Chesto Berry"];
const BALLOON = ["풍선", "Air Balloon"], MEGA = ["한카리아스나이트", "Garchompite"];
const S = [];
const add = (id, a, d, plan) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, [SPL])], plan, acc6: true });
// ① ② 먹은 적 없음
add("b01-noberry", M(GAR, [BELCH]), M(SNOR, [SPL]), [[0, 0]]);
add("b02-held", M(GAR, [BELCH], SIT), M(SNOR, [SPL]), [[0, 0]]);
add("b02-protect", M(GAR, [BELCH]), M(SNOR, [PROTECT]), [[0, 0]]);
// ③ 자뭉열매 발동 뒤(HP 1/2에서 시작)
add("b03-sitrus-eaten", M(GAR, [BELCH, SPL], SIT, { half: true }), M(SNOR, [SPL]), [[1, 0], [0, 0]]);
// ④ 반감 열매
add("b04-yache", M(GAR, [BELCH, SPL], YACHE), M(SNOR, [ICE, SPL]), [[1, 0], [0, 1]]);
// ⑤ 던진 열매: 맞은 쪽 / 던진 쪽
add("b05-fling-target", M(GAR, [BELCH, SPL]), M(SNOR, [FLING, SPL], SIT), [[1, 0], [0, 1]]);
add("b05-fling-thrower", M(GAR, [BELCH, FLING], SIT), M(SNOR, [SPL]), [[1, 0], [0, 0]]);
// ⑥ 다과회: 내가 / 상대가
add("b06-teatime-self", M(GAR, [BELCH, TEA], SIT), M(SNOR, [SPL]), [[1, 0], [0, 0]]);
add("b06-teatime-opp", M(GAR, [BELCH, SPL], SIT), M(SNOR, [TEA, SPL]), [[1, 0], [0, 1]]);
// ⑦ 먹고 교체했다 돌아옴
add("b07-switch", [M(GAR, [BELCH, TEA], SIT), M(SNOR, [SPL])], M(SNOR, [SPL]), [[1, 0], ["s", 0], ["s", 0], [0, 0]]);
// ⑧ 잃은 쪽 / 먹은 쪽(벌레먹기 2턴째 상대 트림 → aLost)
add("b08-knockoff", M(GAR, [BELCH, SPL], SIT), M(SNOR, [KNOCK, SPL]), [[1, 0], [0, 1]]);
add("b08-thief", M(GAR, [BELCH, SPL], SIT), M(SNOR, [THIEF, SPL]), [[1, 0], [0, 1]]);
add("b08-bugbite-victim", M(GAR, [BELCH, SPL], SIT), M(SNOR, [BUG, BELCH]), [[1, 0], [0, 1]]);
add("b08-pluck-eater", M(GAR, [BELCH, PLUCK]), M(SNOR, [SPL], SIT), [[1, 0], [0, 0]]);
add("b08-balloon", M(GAR, [BELCH, SPL], BALLOON), M(SNOR, [SLAM, SPL]), [[1, 0], [0, 1]]);
// 메가진화 뒤(던진 열매를 먹고 다음 턴 메가진화 + 트림)
add("b09-mega", M(GAR, [BELCH, SPL], MEGA), M(SNOR, [FLING, SPL], SIT), [[1, 0], ["m0", 1]]);
// 다른 먹는 경로: 볼가득넣기·상태 열매(마비 치료)·유루열매(잠자기)
add("b10-stuffcheeks", M(GAR, [BELCH, STUFF], SIT), M(SNOR, [SPL]), [[1, 0], [0, 0]]);
add("b11-lum", M(GAR, [BELCH, SPL], LUM), M(SNOR, [GLARE, SPL]), [[1, 0], [0, 1]]);
add("b12-chesto-rest", M(GAR, [BELCH, REST], CHESTO, { half: true }), M(SNOR, [SPL]), [[1, 0], [0, 0]]);
// (별건 확인) 볼주머니 보유자가 열매(리샘열매)를 던짐 — 던진 쪽은 먹지 않으므로 볼주머니 회복도 없다(SD)
const CHEEK = ["볼주머니", abId["볼주머니"]];
add("b13-cheekpouch-fling", Object.assign(M(GAR, [BELCH, FLING], LUM, { half: true }), { ab: CHEEK }), M(SNOR, [SPL]), [[1, 0], [0, 0]]);
module.exports = { S };
