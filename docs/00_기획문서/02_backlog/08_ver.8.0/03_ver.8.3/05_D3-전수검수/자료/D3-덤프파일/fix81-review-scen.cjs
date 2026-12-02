// fix-81 검수 장면 — 흡수 회복 반올림/대타 올림/큰뿌리·해감액 순서/부자유친. 기술·특성 이름은 대응표로 찾는다(손 매핑 금지).
const fs = require("fs"), path = require("path");
const DUMP = process.env.DUMP || path.join(__dirname, "../D3-덤프파일");
const table = fs.readFileSync(path.join(DUMP, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const mv = JSON.parse(fs.readFileSync(path.join(DUMP, "../D3-검수자료/E10-기술대응표.json"), "utf8"));
const enOf = Object.fromEntries(mv.map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], KANG = ["캥카", "Kangaskhan"], CLEF = ["픽시", "Clefable"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), SUB = MV("대타출동");
const BR = ["큰뿌리", "Big Root"], KSTONE = ["캥카나이트", "Kangaskhanite"];
const bench = () => M(SNOR, CTL, [SPL]);
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: [a, bench()], d: [d, bench()], plan, ...extra });
const DRAINS = ["기가드레인", "드레인펀치", "드레인키스", "원념의칼", "흡혈", "파라볼라차지", "우드혼", "휘적휘적포"];
// ① ② 8종(공격자 HP 절반)
for (const k of DRAINS) add("d-" + k, M(GAR, CTL, [MV(k)]), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.5 });
// ③ 큰뿌리
for (const k of ["기가드레인", "드레인키스"]) add("br-" + k, M(GAR, CTL, [MV(k)], BR), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.5 });
// ④ ⑤ 해감액 (큰뿌리 없음/있음, 절반/풀피)
add("ooze", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, AB("해감액"), [SPL]), [[0, 0]], { ahp: 0.5 });
add("ooze-br", M(GAR, CTL, [MV("기가드레인")], BR), M(SNOR, AB("해감액"), [SPL]), [[0, 0]], { ahp: 0.5 });
add("ooze-full", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, AB("해감액"), [SPL]), [[0, 0]]);
add("ooze-br-full", M(GAR, CTL, [MV("기가드레인")], BR), M(SNOR, AB("해감액"), [SPL]), [[0, 0]]);
add("ooze-kiss-br", M(GAR, CTL, [MV("드레인키스")], BR), M(SNOR, AB("해감액"), [SPL]), [[0, 0]], { ahp: 0.5 });
// 사용자 HP가 깎일 양보다 적을 때(해감액 상한)
add("ooze-lowhp", M(GAR, CTL, [MV("기가드레인")], BR), M(SNOR, AB("해감액"), [SPL]), [[0, 0]], { ahpAbs: 5 });
// ⑥ 상대 HP 9 / 1
add("low9", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.5, dhpAbs: 9 });
add("low1", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.5, dhpAbs: 1 });
add("low1-br", M(GAR, CTL, [MV("기가드레인")], BR), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.5, dhpAbs: 1 });
// 풀피 사용자(회복 0)
add("full", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, CTL, [SPL]), [[0, 0]]);
// ⑧ 회복봉인
add("healblock", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, CTL, [SPL]), [[0, 0]], { ahp: 0.5, healblock: true });
add("healblock-ooze", M(GAR, CTL, [MV("기가드레인")]), M(SNOR, AB("해감액"), [SPL]), [[0, 0]], { ahp: 0.5, healblock: true });
// 대타: 피해 < 대타 HP / 대타 HP로 잘림 / 대타 뒤 해감액 / 대타 + 큰뿌리
add("sub", M(GAR, CTL, [SPL, MV("기가드레인")]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5 }]]);
add("sub-kiss", M(GAR, CTL, [SPL, MV("드레인키스")]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5 }]]);
add("sub-cap", M(GAR, CTL, [SPL, MV("드레인키스")]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5, subHp: 11 }]]);
add("sub-cap-giga", M(GAR, CTL, [SPL, MV("기가드레인")]), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5, subHp: 9 }]]);
add("sub-ooze", M(GAR, CTL, [SPL, MV("기가드레인")]), M(SNOR, AB("해감액"), [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5 }]]);
add("sub-ooze-full", M(GAR, CTL, [SPL, MV("드레인키스")]), M(SNOR, AB("해감액"), [SUB, SPL]), [[0, 0], [1, 1]]);
add("sub-br", M(GAR, CTL, [SPL, MV("드레인키스")], BR), M(SNOR, CTL, [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5 }]]);
add("sub-ooze-br", M(GAR, CTL, [SPL, MV("드레인키스")], BR), M(SNOR, AB("해감액"), [SUB, SPL]), [[0, 0], [1, 1, { ahp: 0.5 }]]);
// 부자유친(메가캥카, 드레인펀치): 대타 안 깨짐 / 첫 타에 깨짐 → 둘째 타 본체 / 대타 없음
add("pb-plain", M(KANG, CTL, [MV("드레인펀치")], KSTONE), M(SNOR, CTL, [SPL]), [[0, 0, { mega: true, ahp: 0.5 }]]);
add("pb-sub-keep", M(KANG, CTL, [SPL, MV("드레인펀치")], KSTONE), M(SNOR, CTL, [SUB, SPL]), [[0, 0, { mega: true }], [1, 1, { ahp: 0.5, subHp: 100 }]]);
add("pb-sub-break", M(KANG, CTL, [SPL, MV("드레인펀치")], KSTONE), M(SNOR, CTL, [SUB, SPL]), [[0, 0, { mega: true }], [1, 1, { ahp: 0.5, subHp: 11 }]]);
add("pb-sub-break2", M(KANG, CTL, [SPL, MV("드레인펀치")], KSTONE), M(SNOR, CTL, [SUB, SPL]), [[0, 0, { mega: true }], [1, 1, { ahp: 0.5, subHp: 21 }]]);
add("pb-ooze", M(KANG, CTL, [MV("드레인펀치")], KSTONE), M(SNOR, AB("해감액"), [SPL]), [[0, 0, { mega: true, ahp: 0.5 }]]);
// 매직가드 + 해감액(별건 확인용)
add("mg-ooze", M(CLEF, AB("매직가드"), [MV("드레인키스")]), M(SNOR, AB("해감액"), [SPL]), [[0, 0]], { ahp: 0.5 });
// 반동 불변 대조(브레이브버드는 33%)
for (const k of ["브레이브버드", "이판사판태클"]) if (enOf[k]) add("recoil-" + k, M(GAR, CTL, [MV(k)]), M(SNOR, CTL, [SPL]), [[0, 0]]);
// ⑦ 대타 올림: 종 sweep
if (process.env.SWEEP) {
  const csv = fs.readFileSync(process.env.SWEEP, "utf8").replace(/^﻿/, "").trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  const pj = JSON.parse(fs.readFileSync(process.env.PJSON, "utf8")); const ids = new Set((Array.isArray(pj) ? pj : Object.values(pj)).map((p) => p.id));
  for (const [ko, en] of csv) if (ids.has(ko) && en) for (const k of ["드레인키스", "기가드레인"]) {
    S.push({ id: `sw-${k}-${ko}`, sweep: true, a: [M(GAR, CTL, [SPL, MV(k)]), bench()], d: [M([ko, en], CTL, [SUB, SPL]), bench()], plan: [[0, 0], [1, 1, { ahp: 0.5 }]] });
    S.push({ id: `sb-${k}-${ko}`, sweep: true, a: [M(GAR, CTL, [MV(k)]), bench()], d: [M([ko, en], CTL, [SPL]), bench()], plan: [[0, 0]], ahp: 0.5 });
  }
}
module.exports = { S };
