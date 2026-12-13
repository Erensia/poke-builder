// E8-b ④ 등장 시 효과 — 샘플 미사용 특성(긴장감·날씨부정·배리어프리·서투름·부자유친·페어리오라·편승·의태·괴짜·마이티체인지) 실행 대조
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], DITTO = ["메타몽", "Ditto"], PALA = ["돌핀맨", "Palafin"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), FLAME = mv("화염방사", "Flamethrower"), MOON = mv("문포스", "Moonblast"), REFLECT = mv("리플렉터", "Reflect"), SWORDS = mv("칼춤", "Swords Dance"), HYDRO = mv("아쿠아제트", "Aqua Jet");
const CTL = AB("먹보");
const SITRUS = ["자뭉열매", "Sitrus Berry"], ORB = ["생명의구슬", "Life Orb"];
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const gar = (ab, m, item = null) => M(GAR, ab, [m], item);
const ctl = (moves = [SPL], item = null) => M(SNOR, CTL, moves, item);
// 긴장감: 상대가 열매를 먹지 못한다
add("unnerve", gar(AB("긴장감"), EQ), ctl([SPL], SITRUS), [[0, 0]], { dhp: 0.6 });
add("unnerve-ctl", gar(CTL, EQ), ctl([SPL], SITRUS), [[0, 0]], { dhp: 0.6 });
// 날씨부정: 비가 와도 불꽃이 반감되지 않는다(공격측·방어측 어느 쪽이든)
const RAIN = { weather: ["비", "raindance"] };
add("cloudnine-a", gar(AB("날씨부정"), FLAME), ctl(), [[0, 0]], RAIN);
add("cloudnine-d", gar(CTL, FLAME), M(SNOR, AB("날씨부정"), [SPL]), [[0, 0]], RAIN);
add("cloudnine-ctl", gar(CTL, FLAME), ctl(), [[0, 0]], RAIN);
// 배리어프리: 등장하면 양쪽 벽을 지운다 — 방어측이 리플렉터를 친 뒤 배리어프리가 등장하고 물리 기술이 정상 피해
const bench = (ab) => [M(SNOR, CTL, [SPL]), M(GAR, ab, [EQ])];
add("screencleaner", bench(AB("배리어프리")), [M(SNOR, CTL, [REFLECT]), M(SNOR, CTL, [SPL])], [[0, 0], ["s1", 0], [0, 0]]);
add("screencleaner-ctl", bench(CTL), [M(SNOR, CTL, [REFLECT]), M(SNOR, CTL, [SPL])], [[0, 0], ["s1", 0], [0, 0]]);
// 서투름: 도구 효과가 없다(생명의구슬 반동·배율 없음)
add("klutz-orb", gar(AB("서투름"), EQ, ORB), ctl(), [[0, 0]]);
add("klutz-orb-ctl", gar(CTL, EQ, ORB), ctl(), [[0, 0]]);
// 부자유친: 두 번 때리고 둘째 타는 1/4
add("parentalbond", gar(AB("부자유친"), EQ), ctl(), [[0, 0]]);
add("parentalbond-ctl", gar(CTL, EQ), ctl(), [[0, 0]]);
// 페어리오라: 공격·방어측 어느 쪽이 지녀도 페어리 기술 ×4/3
add("fairyaura-a", gar(AB("페어리오라"), MOON), ctl(), [[0, 0]]);
add("fairyaura-d", gar(CTL, MOON), M(SNOR, AB("페어리오라"), [SPL]), [[0, 0]]);
add("fairyaura-ctl", gar(CTL, MOON), ctl(), [[0, 0]]);
// 편승: 상대가 올린 능력치를 복사
add("opportunist", M(GAR, AB("편승"), [SPL]), M(SNOR, CTL, [SWORDS]), [[0, 0]]);
add("opportunist-ctl", M(GAR, CTL, [SPL]), M(SNOR, CTL, [SWORDS]), [[0, 0]]);
// 의태: 필드에 따라 자신의 타입이 바뀐다
for (const [k, f] of [["그래스필드", "grassyterrain"], ["사이코필드", "psychicterrain"], ["일렉트릭필드", "electricterrain"]]) add("mimicry-" + k, [M(SNOR, AB("의태"), [SPL]), M(SNOR, CTL, [SPL])], ctl(), [[0, 0]], { terrain: [k, f] });
add("mimicry-필드없음", [M(SNOR, AB("의태"), [SPL]), M(SNOR, CTL, [SPL])], ctl(), [[0, 0]]);
// 괴짜: 등장하면 상대로 변신한다
add("imposter", [M(SNOR, CTL, [SPL]), M(DITTO, AB("괴짜"), [SPL])], M(GAR, CTL, [SPL]), [["s1", 0]]);
add("imposter-ctl", [M(SNOR, CTL, [SPL]), M(DITTO, CTL, [SPL])], M(GAR, CTL, [SPL]), [["s1", 0]]);
// 마이티체인지: 한 번 교체로 물러났다 돌아오면 히어로폼(공격 대폭 상승)
add("zerotohero", [M(SNOR, CTL, [SPL]), M(PALA, AB("마이티체인지"), [HYDRO])], ctl(), [["s1", 0], ["s0", 0], ["s1", 0], [0, 0]]);
add("zerotohero-noswap", [M(SNOR, CTL, [SPL]), M(PALA, AB("마이티체인지"), [HYDRO])], ctl(), [["s1", 0], [0, 0]]);
module.exports = { S };
