// E10-a 스윕 — 가변 위력을 HP 전 구간에서 대조(기사회생·바둥바둥·해수스파우팅·분화·하드프레스). 기술 이름은 e10a2-scen.cjs의 MV를 쓰지 않고 대응표에서 직접 찾는다.
const fs = require("fs"), path = require("path");
const mapJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8"));
const enOf = Object.fromEntries(mapJson.map((r) => [r.ko, r.en]));
const MV = (ko) => [ko, enOf[ko]];
const AB = ["먹보", "greedy"]; // 무동작 특성(대응표에서 한 번 확인한 id를 쓰지 않고 e10a2-scen의 방식과 같게 읽는다)
const table = fs.readFileSync(path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const CTL = ["먹보", abId["먹보"]];
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], SPL = MV("잠꼬대");
const S = [];
const base = (id, a, d, extra) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan: [[0, 0]], ...extra });
const want = (process.env.SWEEP || "reversal,flail,eruption,waterspout,hardpress").split(",");
for (let hp = 1; hp <= 183; hp++) {
  if (want.includes("reversal")) base("reversal-" + hp, M(GAR, CTL, [MV("기사회생")]), M(SNOR, CTL, [SPL]), { ahpAbs: hp });
  if (want.includes("flail")) base("flail-" + hp, M(GAR, CTL, [MV("바둥바둥")]), M(SNOR, CTL, [SPL]), { ahpAbs: hp });
  if (want.includes("eruption")) base("eruption-" + hp, M(GAR, CTL, [MV("분화")]), M(SNOR, CTL, [SPL]), { ahpAbs: hp });
  if (want.includes("waterspout")) base("waterspout-" + hp, M(GAR, CTL, [MV("해수스파우팅")]), M(SNOR, CTL, [SPL]), { ahpAbs: hp });
}
if (want.includes("hardpress")) for (let hp = 1; hp <= 235; hp += 2) base("hardpress-" + hp, M(GAR, CTL, [MV("하드프레스")]), M(SNOR, CTL, [SPL]), { dhpAbs: hp });
module.exports = { S };
