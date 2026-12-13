// E9 도구 실행 대조 3묶음 — 날씨 연장 바위 2종(뜨거운바위·보송보송바위)·큰뿌리·멘탈허브·구애스카프 기술 고정.
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const itemMap = {}; for (const r of JSON.parse(fs.readFileSync(process.env.E9MAP || "e9map.json", "utf8"))) itemMap[r.ko] = r.sdName;
const IT = (ko) => { if (!itemMap[ko]) throw new Error("도구 대응표에 없음 " + ko); return [ko, itemMap[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), HYPER = mv("하이퍼보이스", "Hyper Voice");
const CTL = AB("먹보");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL], item = null) => M(SNOR, CTL, moves, item);
// 날씨 연장: 날씨 기술을 쓴 쪽이 바위를 들면 5턴 → 8턴. 건조피부(쾌청 1/8 피해)·모래바람 1/16 피해가 몇 턴 이어지는지로 관측(한 턴째 기술 사용 + 이후 잠꼬대)
const nine = (first) => [[first, 0], ...Array(9).fill([1, 0])];
add("wr-heatrock", M(SNOR, CTL, [mv("쾌청", "Sunny Day"), SPL], IT("뜨거운바위")), M(SNOR, AB("건조피부"), [SPL]), nine(0));
add("wr-heatrock-ctl", M(SNOR, CTL, [mv("쾌청", "Sunny Day"), SPL], null), M(SNOR, AB("건조피부"), [SPL]), nine(0));
add("wr-smoothrock", M(SNOR, CTL, [mv("모래바람", "Sandstorm"), SPL], IT("보송보송바위")), ctl(), nine(0));
add("wr-smoothrock-ctl", M(SNOR, CTL, [mv("모래바람", "Sandstorm"), SPL], null), ctl(), nine(0));
// 큰뿌리: 흡수 회복 ×1.3 (엔진 floor / Showdown round 차이는 대조군도 같으므로 보유-대조 차이로 본다)
add("br-bigroot", Object.assign(M(GAR, CTL, [mv("기가드레인", "Giga Drain")], IT("큰뿌리")), { half: true }), ctl(), [[0, 0]]);
add("br-bigroot-ctl", Object.assign(M(GAR, CTL, [mv("기가드레인", "Giga Drain")], null), { half: true }), ctl(), [[0, 0]]);
// 멘탈허브: 도발을 맞으면 풀리고 허브 소모(aItem)
add("mh-mentalherb", M(SNOR, CTL, [SPL], IT("멘탈허브")), M(GAR, CTL, [mv("도발", "Taunt")]), [[0, 0]]);
add("mh-mentalherb-ctl", M(SNOR, CTL, [SPL], null), M(GAR, CTL, [mv("도발", "Taunt")]), [[0, 0]]);
// 구애스카프: 첫 기술에 고정 — 2턴째에 다른 기술을 고르면 Showdown은 불법 선택(오류)이고 엔진은 막힌다
add("cs-lock", M(SNOR, CTL, [EQ, HYPER], IT("구애스카프")), ctl(), [[0, 0], [1, 0]]);
add("cs-lock-ctl", M(SNOR, CTL, [EQ, HYPER], null), ctl(), [[0, 0], [1, 0]]);
module.exports = { S };
