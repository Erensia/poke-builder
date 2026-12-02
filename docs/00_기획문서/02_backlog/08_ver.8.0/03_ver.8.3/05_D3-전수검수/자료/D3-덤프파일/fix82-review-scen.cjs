// fix-82 검수 장면(힘흡수 × 큰뿌리·해감액·랭크·보정·대타·매직가드·틀깨기). 대응표는 자료 폴더에서 찾는다(손 매핑 없음).
const fs = require("fs"), path = require("path");
const DIR = process.env.TABLES || "/home/claude/erensia/poke-builder/docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/자료/D3-검수자료";
const abId = {}; for (const m of fs.readFileSync(path.join(DIR, "E8-특성대응표.md"), "utf8").matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(DIR, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => [ko, enOf[ko]], AB = (ko) => [ko, abId[ko]];
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], AZU = ["마릴리", "Azumarill"], PIKA = ["피카츄", "Pikachu"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), SAP = MV("힘흡수"), SUB = MV("대타출동"), SD_ = MV("칼춤"), PROT = MV("방어");
const BR = ["큰뿌리", "Big Root"], LB = ["전기구슬", "Light Ball"];
const S = [];
const one = (id, aAb, aItem, dSp, dAb, dItem, extra = {}) => S.push({ id, a: [M(GAR, aAb, [SAP, SPL], aItem), M(SNOR, CTL, [SPL])], d: [M(dSp, dAb, [SPL, SD_, SUB, PROT], dItem), M(SNOR, CTL, [SPL])], plan: [[0, 0]], ...extra });
// §1 표 재현
one("t1-plain-half", CTL, null, SNOR, CTL, null, { ahp: 0.5 });
one("t2-bigroot-20", CTL, BR, SNOR, CTL, null, { ahp: 0.2 });
one("t2b-bigroot-10", CTL, BR, SNOR, CTL, null, { ahp: 0.05 });
one("t3-ooze-full", CTL, null, SNOR, AB("해감액"), null);
one("t4-ooze-full-br", CTL, BR, SNOR, AB("해감액"), null);
one("t5-ooze-80-br", CTL, BR, SNOR, AB("해감액"), null, { ahp: 0.8 });
one("t6-ooze-hp80", CTL, null, SNOR, AB("해감액"), null, { ahpAbs: 80 });
one("t6b-ooze-hp131", CTL, null, SNOR, AB("해감액"), null, { ahpAbs: 131 });
one("t0-full-plain", CTL, null, SNOR, CTL, null);
S.push({ id: "t7-seven", a: [M(GAR, CTL, [SAP]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL]), M(SNOR, CTL, [SPL])], plan: Array(8).fill([0, 0]), ahp: 0.1 });
// ⑧ 대타·방어
one("t8-sub", CTL, null, SNOR, CTL, null, { ahp: 0.5, plan: [[1, 2], [0, 0]] });
one("t8-sub-ooze", CTL, null, SNOR, AB("해감액"), null, { plan: [[1, 2], [0, 0]] });
one("t8-protect-ooze", CTL, null, SNOR, AB("해감액"), null, { plan: [[0, 3]] });
// ⑨ 랭크 +2 (마릴리: 공격 실능 70)
one("t9-plus2", CTL, null, AZU, CTL, null, { ahp: 0.1, plan: [[1, 1], [0, 0]] });
one("t9-plus2-ooze", CTL, null, AZU, AB("해감액"), null, { plan: [[1, 1], [0, 0]] });
one("t9-plus2-br", CTL, BR, AZU, CTL, null, { ahp: 0.1, plan: [[1, 1], [0, 0]] });
// 보정 제외(getStat unmodified): 천하장사·전기구슬
one("m1-hugepower", CTL, null, AZU, AB("천하장사"), null, { ahp: 0.1 });
one("m1-hugepower-plus2", CTL, null, AZU, AB("천하장사"), null, { ahp: 0.1, plan: [[1, 1], [0, 0]] });
one("m2-lightball", CTL, null, PIKA, CTL, LB, { ahp: 0.1 });
one("m2-lightball-ooze", CTL, null, PIKA, AB("해감액"), LB);
// 공격측 특성
one("g1-magicguard-ooze", AB("매직가드"), null, SNOR, AB("해감액"), null);
one("g2-moldbreaker-ooze", AB("틀깨기"), null, SNOR, AB("해감액"), null);
one("g3-magicguard-plain", AB("매직가드"), null, SNOR, CTL, null, { ahp: 0.5 });
module.exports = { S };
