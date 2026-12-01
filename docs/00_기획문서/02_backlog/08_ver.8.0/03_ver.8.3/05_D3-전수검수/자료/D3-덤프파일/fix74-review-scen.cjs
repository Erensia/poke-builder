// fix-74 검수 추가 장면 — 설계서 §1 표 밖의 경로(차지 1턴째·비축·경혈찌르기·미러아머·틀깨기·심플빔·배북·위협·명중/회피)
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE, "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], CORV = ["아머까오", "Corviknight"], EXC = ["몰드류", "Excadrill"], MAL = ["칼라마네로", "Malamar"], DUN = ["다부니", "Dudunsparce"];
const CTL = AB("먹보"), SIM = AB("단순"), CON = AB("심술꾸러기"), MIR = AB("미러아머"), MOLD = AB("틀깨기"), INT = AB("위협");
const SPL = ["잠꼬대", "Sleep Talk"], SWORDS = ["칼춤", "Swords Dance"], BULLDOZE = ["땅고르기", "Bulldoze"];
const METEOR = ["메테오빔", "Meteor Beam"], STOCK = ["비축하기", "Stockpile"], SPIT = ["토해내기", "Spit Up"], ACU = ["경혈찌르기", "Acupressure"];
const SNARL = ["바크아웃", "Snarl"], BELLY = ["배북", "Belly Drum"], SBEAM = ["심플빔", "Simple Beam"], MUD = ["진흙뿌리기", "Mud-Slap"], MINI = ["작아지기", "Minimize"];
const S = [];
const add = (id, a, d, plan) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan, acc6: true });
const ctl = () => M(SNOR, CTL, [SPL]);
for (const [k, ab] of [["simple", SIM], ["contrary", CON], ["ctl", CTL]]) {
  add("meteor-" + k, M(SNOR, ab, [METEOR]), ctl(), [[0, 0], [0, 0]]);                       // 차지 1턴째 특공 +1
  add("stock-" + k, M(SNOR, ab, [STOCK, SPIT]), ctl(), [[0, 0], [0, 0], [0, 0], [1, 0]]);   // 비축 3번 → 토해내기
  add("acu-" + k, M(SNOR, ab, [ACU]), ctl(), [[0, 0]]);                                     // 무작위 능력 +2
  add("belly-" + k, M(SNOR, ab, [BELLY]), ctl(), [[0, 0]]);                                 // setTo 6(SD boost 12)
  add("mirror-" + k, M(SNOR, ab, [SNARL]), M(CORV, MIR, [SPL]), [[0, 0]]);              // 미러아머 반사 −1 → 시전자
  add("mold-" + k, M(EXC, MOLD, [BULLDOZE]), M(SNOR, ab, [SPL]), [[0, 0]]);                 // 틀깨기 공격의 하락
  add("intim-" + k, M(SNOR, ab, [SPL]), M(SNOR, INT, [SPL]), [[0, 0]]);                     // 상대 위협(등장) −1
  add("acc-" + k, M(SNOR, CTL, [MUD]), M(SNOR, ab, [MINI]), [[0, 0]]);                      // 명중 −1·회피 +2
}
add("sbeam", M(DUN, CTL, [SBEAM]), M(SNOR, CTL, [SWORDS]), [[0, 0], [0, 0]]);              // 심플빔 → 상대 칼춤(⑨)
module.exports = { S };
