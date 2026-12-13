// E10-b 후속(fix-91) — 특성이 바뀔 때 새 특성의 시작 효과가 도는가: 대조군(특성 변경 없음)과 나란히
const base = require("./e10b2-scen.cjs");
const fs = require("fs"), path = require("path");
const table = fs.readFileSync(path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => [ko, enOf[ko]]; const AB = (ko) => [ko, abId[ko]];
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], CTL = AB("먹보"), SPL = MV("잠꼬대");
const S = [];
const add = (id, a, d, plan) => S.push({ id, a: [a, M(SNOR, CTL, [SPL])], d: [d, M(SNOR, CTL, [SPL])], plan });
add("ctl-불꽃-먹보", M(GAR, CTL, [SPL, MV("화염방사")]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 0]]);
add("ctl-불꽃-가뭄보유", M(GAR, AB("가뭄"), [SPL, MV("화염방사")]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 0]]);
add("ctl-불꽃-스킬스왑가뭄", M(GAR, CTL, [MV("스킬스왑"), MV("화염방사")]), M(SNOR, AB("가뭄"), [SPL, SPL]), [[0, 0], [1, 0]]);
add("ctl-불꽃-역할가뭄", M(GAR, CTL, [MV("역할"), MV("화염방사")]), M(SNOR, AB("가뭄"), [SPL, SPL]), [[0, 0], [1, 0]]);
add("ctl-위협-스킬스왑", M(GAR, CTL, [MV("스킬스왑"), SPL]), M(SNOR, AB("위협"), [SPL, SPL]), [[0, 0], [1, 0]]);
add("ctl-위협-동료만들기", M(GAR, AB("위협"), [MV("동료만들기"), SPL]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 0]]);
add("ctl-필드-스킬스왑", M(GAR, CTL, [MV("스킬스왑"), SPL]), M(SNOR, AB("일렉트릭메이커"), [SPL, SPL]), [[0, 0], [1, 0]]);
// 올바른 검증: 처음 날씨/필드를 다른 것으로 덮은 뒤 특성을 바꾼다 — 새 특성이 시작 효과를 다시 내면 날씨/필드가 되돌아온다
const sw = (id, ab, setup, finisher, setPlan) => S.push({ id, a: [M(GAR, CTL, [setup, MV("스킬스왑"), finisher]), M(SNOR, CTL, [SPL])], d: [M(SNOR, AB(ab), [SPL, SPL, SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [1, 1], [2, 2]] });
sw("re-가뭄", "가뭄", MV("비바라기"), MV("화염방사"));
sw("re-잔비", "잔비", MV("쾌청"), MV("파도타기"));
sw("re-일렉트릭메이커", "일렉트릭메이커", MV("그래스필드"), MV("10만볼트"));
sw("re-그래스메이커", "그래스메이커", MV("일렉트릭필드"), MV("에너지볼"));
sw("re-위협", "위협", MV("작아지기"), MV("누르기"));
// 대조: 처음부터 그 특성을 가진 쪽(전투 시작 효과)만 있는 경우 — 덮은 뒤 되돌아오지 않는다
S.push({ id: "re-대조-가뭄없음", a: [M(GAR, CTL, [MV("비바라기"), SPL, MV("화염방사")]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL, SPL, SPL]), M(SNOR, CTL, [SPL])], plan: [[0, 0], [1, 1], [2, 2]] });
// 꿀꺽(비축 1·2·3 회복): 비축하기 n번 뒤 꿀꺽 — 최대 HP 홀수(183)에서 1/4·1/2 반올림 확인
for (const n of [1, 2, 3]) S.push({ id: "swallow-" + n, a: [M(GAR, CTL, [MV("비축하기"), MV("꿀꺽")]), M(SNOR, CTL, [SPL])], d: [M(SNOR, CTL, [SPL, SPL]), M(SNOR, CTL, [SPL])], plan: [...Array(n).fill([0, 0]), [1, 0]], ahp: 0.2 });
module.exports = { S };
