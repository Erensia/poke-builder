// E10-a 후속(fix-84 연속기×대타 상세) — 대타가 깨진 뒤 남은 타에서 접촉 반응·도구 반응·잃은 HP가 어떻게 되는지
const base = require("./e10a2-scen.cjs");
const fs = require("fs"), path = require("path");
const table = fs.readFileSync(path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const mapJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8"));
const enOf = Object.fromEntries(mapJson.map((r) => [r.ko, r.en]));
const MV = (ko) => [ko, enOf[ko]];
const AB = (ko) => [ko, abId[ko]];
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], CTL = AB("먹보"), SPL = MV("잠꼬대"), SUB = MV("대타출동");
const HELMET = ["울퉁불퉁멧", "Rocky Helmet"], SITRUS = ["자뭉열매", "Sitrus Berry"];
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan, ...extra });
const sub2 = (id, ab, item, moveKo = "본러시", extra = {}) => add(id, M(GAR, CTL, [SPL, MV(moveKo)]), M(SNOR, ab, [SUB, SPL], item), [[0, 0], [1, 1]], { maxhits: true, ...extra });
sub2("sm-roughskin", AB("까칠한피부"), null);
sub2("sm-helmet", CTL, HELMET);
sub2("sm-none", CTL, null);
sub2("sm-roughskin-nosub", AB("까칠한피부"), null, "본러시", {});
add("sm-roughskin-nosub", M(GAR, CTL, [SPL, MV("본러시")]), M(SNOR, AB("까칠한피부"), [SPL, SPL]), [[0, 0], [1, 1]], { maxhits: true });
sub2("sm-sitrus", CTL, SITRUS);
sub2("sm-scaleshot", CTL, null, "스케일샷");
sub2("sm-scaleshot-rough", AB("까칠한피부"), null, "스케일샷");
sub2("sm-bulletseed", CTL, null, "씨기관총");
sub2("sm-twineedle-rough", AB("까칠한피부"), null, "더블윙");
sub2("tm-roughskin", AB("까칠한피부"), null, "스위프뺨치기");
sub2("tm-helmet", CTL, HELMET, "스위프뺨치기");
sub2("tm-none", CTL, null, "스위프뺨치기");
sub2("tm-sitrus", CTL, SITRUS, "스위프뺨치기");
add("tm-roughskin-nosub", M(GAR, CTL, [SPL, MV("스위프뺨치기")]), M(SNOR, AB("까칠한피부"), [SPL, SPL]), [[0, 0], [1, 1]], { maxhits: true });
module.exports = { S };
// 철제광선(fix-83) — 반동 조건
{
  const { S: S3 } = module.exports;
  const SB = MV("철제광선"), PROT = MV("방어");
  const mk = (id, ab, dmoves, extra = {}) => S3.push({ id, a: [M(GAR, ab, [SB]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, dmoves), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ...extra });
  mk("sb-plain", CTL, [SPL]);
  mk("sb-rockhead", AB("돌머리"), [SPL]);
  mk("sb-magicguard", AB("매직가드"), [SPL]);
  mk("sb-protect", CTL, [PROT, SPL]);
  mk("sb-sub", CTL, [SUB, SPL], {});
  S3.push({ id: "sb-sub2", a: [M(GAR, CTL, [SPL, SB]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SUB, SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [1, 1]] });
  S3.push({ id: "sb-lowhp", a: [M(GAR, CTL, [SB]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ahp: 0.2 });
}
// 힘흡수(fix-82)
{
  const { S: S4 } = module.exports;
  const SAP = MV("힘흡수"), BR = ["큰뿌리", "Big Root"];
  const sap = (id, ab, item, ahp, extra = {}) => S4.push({ id, a: [M(GAR, CTL, [SAP], item), M(SNOR, CTL, [SPL])], d: [M(SNOR, ab, [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ahp, ...extra });
  sap("sap-ooze-full", AB("해감액"), null, undefined);
  sap("sap-ooze-full-bigroot", AB("해감액"), BR, undefined);
  sap("sap-ooze-half-bigroot", AB("해감액"), BR, 0.8);
  sap("sap-plain-half", CTL, null, 0.5);
  S4.push({ id: "sap-seven", a: [M(GAR, CTL, [SAP]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], ahp: 0.1 });
}
// 흡수 × 해감액 × 큰뿌리 순서(fix-81·82)
{
  const { S: S5 } = module.exports;
  const BR = ["큰뿌리", "Big Root"], GIGA = MV("기가드레인"), KISS = MV("드레인키스");
  S5.push({ id: "dr-ooze-bigroot", a: [M(GAR, CTL, [GIGA], BR), M(SNOR, CTL, [SPL])], d: [M(SNOR, AB("해감액"), [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ahp: 0.5 });
  S5.push({ id: "dr-ooze-plain", a: [M(GAR, CTL, [GIGA]), M(SNOR, CTL, [SPL])], d: [M(SNOR, AB("해감액"), [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ahp: 0.5 });
  S5.push({ id: "dr-bigroot-plain", a: [M(GAR, CTL, [GIGA], BR), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ahp: 0.5 });
  S5.push({ id: "dr-ooze-full", a: [M(GAR, CTL, [GIGA]), M(SNOR, CTL, [SPL])], d: [M(SNOR, AB("해감액"), [SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0]] });
}
// 작아지기 후 교체했다 돌아와도 보너스가 남는가(Showdown은 휘발성이 교체로 사라진다)
{
  const { S: S2 } = module.exports;
  const BODY = MV("누르기");
  S2.push({ id: "min-switch-back", a: [M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [MV("작아지기"), SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [0, "s1"], [0, "s1"], [1, 1]] });
  S2.push({ id: "min-stay", a: [M(GAR, CTL, [SPL, BODY]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [MV("작아지기"), SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [0, 1], [0, 1], [1, 1]] });
}
