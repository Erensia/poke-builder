const base = require("./e8b7-scen.cjs");
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE, "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"];
const CTL = ["먹보", abId["먹보"]], STICKY = ["점착", abId["점착"]];
const SPL = ["잠꼬대", "Sleep Talk"];
const KNOCK = ["탁쳐서떨구기", "Knock Off"], THIEF = ["도둑질", "Thief"];
const LEFT = ["먹다남은음식", "Leftovers"], ORB = ["생명의구슬", "Life Orb"];
const S = [];
const add = (id, a, d) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan: [[0, 0]], acc6: true });
for (const [k, m] of [["knock", KNOCK], ["thief", THIEF]]) {
  add(k + "-noitem-both", M(GAR, CTL, [m]), M(SNOR, CTL, [SPL]));            // 양쪽 도구 없음
  add(k + "-item-noorb", M(GAR, CTL, [m]), M(SNOR, CTL, [SPL], LEFT));        // 상대만 도구(훔치거나 떨굼)
  add(k + "-item-orb", M(GAR, CTL, [m], ORB), M(SNOR, CTL, [SPL], LEFT));     // 둘 다 도구
  add(k + "-sticky-noorb", M(GAR, CTL, [m]), M(SNOR, STICKY, [SPL], LEFT));   // 점착, 공격측 도구 없음
  add(k + "-sticky-orb", M(GAR, CTL, [m], ORB), M(SNOR, STICKY, [SPL], LEFT));
}
module.exports = { S };
