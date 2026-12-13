const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE, "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], CTL = AB("먹보"), SIM = AB("단순");
const SPL = ["잠꼬대", "Sleep Talk"], SWORDS = ["칼춤", "Swords Dance"], BULLDOZE = ["땅고르기", "Bulldoze"], OVERHEAT = ["오버히트", "Overheat"], GROWL = ["울음소리", "Growl"], AGILITY = ["고속이동", "Agility"], DANCE = ["용의춤", "Dragon Dance"];
const S = [];
const add = (id, a, d, plan) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true });
const ctl = () => M(SNOR, CTL, [SPL]);
for (const [k, ab] of [["simple", SIM], ["ctl", CTL]]) {
  add("selfup-" + k, M(SNOR, ab, [SWORDS]), ctl(), [[0, 0]]);                    // 자기 상승 +2 → 단순 +4
  add("selfup3-" + k, M(SNOR, ab, [SWORDS]), ctl(), [[0, 0], [0, 0], [0, 0]]);   // 누적 상한 +6
  add("selfdrop-" + k, M(GAR, ab, [OVERHEAT]), ctl(), [[0, 0]]);                 // 자기 하락 spa −2 → −4
  add("oppdrop-" + k, M(GAR, CTL, [BULLDOZE]), M(SNOR, ab, [SPL]), [[0, 0]]);    // 상대가 건 하락 −1 → −2
  add("growl-" + k, M(SNOR, CTL, [GROWL]), M(SNOR, ab, [SPL]), [[0, 0]]);        // 변화기로 건 하락 −1 → −2
  add("agility-" + k, M(SNOR, ab, [AGILITY]), ctl(), [[0, 0]]);                  // 스피드 +2 → +4
  add("dance-" + k, M(GAR, ab, [DANCE]), ctl(), [[0, 0]]);                       // 두 능력 +1 → +2씩
}
module.exports = { S };
