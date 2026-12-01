// E8-b ② 능력치·데미지 배율 — 샘플 미사용 특성 실행 대조. 특성마다 (보유, 대조군 먹보) 쌍을 만든다.
// 제외: 이미 다른 PR에서 대조한 것(강철정신 fix-67, 방어 배율 12종 fix-70, 테크니션 fix-65), 싱글 무동작(마이너스·플러스·프렌드가드·굳건한신념),
//       하네스(난수 고정·성별 난수)로 못 보는 것(명중 계열 갈지자걸음·복안·노가드·의욕의 명중 몫, 대운·악취·퀵드로·투쟁심·스나이퍼는 기술 없음/난수).
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], HIPPO = ["하마돈", "Hippowdon"], PIKA = ["피카츄", "Pikachu"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), SWORDS = mv("칼춤", "Swords Dance"), SLAM = mv("누르기", "Body Slam"), REFLECT = mv("리플렉터", "Reflect");
const CTL = AB("먹보");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctlMon = () => M(SNOR, CTL, [SPL]);
// 공격측 보유자: (id, 특성, 공격기, 기본 한 턴) — 보유/대조 쌍
const atk = (id, abKo, move, extra = {}, d = ctlMon(), plan = [[0, 0]]) => {
  add(id, M(GAR, AB(abKo), [move]), d, plan, extra);
  add(id + "-ctl", M(GAR, CTL, [move]), d, plan, extra);
};
// 방어측 보유자
const def = (id, abKo, move, extra = {}, dMon = (ab) => M(SNOR, ab, [SPL]), plan = [[0, 0]]) => {
  add(id, M(GAR, CTL, [move]), dMon(AB(abKo)), plan, extra);
  add(id + "-ctl", M(GAR, CTL, [move]), dMon(CTL), plan, extra);
};
const PULSE = mv("용의파동", "Dragon Pulse"), AURA = mv("파동탄", "Aura Sphere"), CRUNCH = mv("깨물어부수기", "Crunch");
const BLITZ = mv("플레어드라이브", "Flare Blitz"), DBL = mv("이판사판태클", "Double-Edge"), HYPER = mv("하이퍼보이스", "Hyper Voice");
const CLAW = mv("드래곤클로", "Dragon Claw"), BULLDOZE = mv("땅고르기", "Bulldoze"), LOWKICK = mv("안다리걸기", "Low Kick"), ICICLE = mv("고드름침", "Icicle Spear");
// 위력 배율
atk("megalauncher-pulse", "메가런처", PULSE);
atk("megalauncher-aura", "메가런처", AURA);
atk("megalauncher-nonpulse", "메가런처", EQ);
atk("strongjaw-bite", "옹골찬턱", CRUNCH);
atk("strongjaw-nonbite", "옹골찬턱", EQ);
atk("reckless-recoil", "이판사판", DBL);
atk("reckless-blitz", "이판사판", BLITZ);
atk("reckless-norecoil", "이판사판", EQ);
atk("firemane-fire", "불꽃의갈기", BLITZ);
atk("firemane-nonfire", "불꽃의갈기", EQ);
// -스킨·촉촉보이스(노말 소리 기술 변환)
for (const [k, ko] of [["aerilate", "스카이스킨"], ["refrigerate", "프리즈스킨"], ["dragonize", "드래곤스킨"], ["liquidvoice", "촉촉보이스"]]) atk(k + "-hyper", ko, HYPER);
atk("aerilate-nonnormal", "스카이스킨", EQ);
// 공격 스탯 ×
atk("purepower", "순수한힘", EQ);
atk("hugepower", "천하장사", EQ);
atk("hustle", "의욕", EQ);
// 상황 배율
add("analytic", M(SNOR, AB("애널라이즈"), [EQ]), M(HIPPO, CTL, [SPL]), [[0, 0]]);
add("analytic-ctl", M(SNOR, CTL, [EQ]), M(HIPPO, CTL, [SPL]), [[0, 0]]);
add("analytic-first", M(GAR, AB("애널라이즈"), [EQ]), ctlMon(), [[0, 0]]);
add("analytic-first-ctl", M(GAR, CTL, [EQ]), ctlMon(), [[0, 0]]);
add("merciless-psn", M(GAR, AB("무도한행동"), [EQ]), ctlMon(), [[0, 0]], { dstatus: ["poison", "psn"] });
add("merciless-psn-ctl", M(GAR, CTL, [EQ]), ctlMon(), [[0, 0]], { dstatus: ["poison", "psn"] });
add("merciless-nopsn", M(GAR, AB("무도한행동"), [EQ]), ctlMon(), [[0, 0]]);
add("stakeout", M(GAR, AB("잠복"), [EQ]), [ctlMon(), ctlMon()], [[0, "s1"]]);
add("stakeout-ctl", M(GAR, CTL, [EQ]), [ctlMon(), ctlMon()], [[0, "s1"]]);
add("stakeout-nonswitch", M(GAR, AB("잠복"), [EQ]), ctlMon(), [[0, 0]]);
// 틈새포착: 상대의 리플렉터를 무시
add("infiltrator", M(GAR, AB("틈새포착"), [EQ, SPL]), M(SNOR, CTL, [REFLECT, SPL]), [[1, 0], [0, 1]]);
add("infiltrator-ctl", M(GAR, CTL, [EQ, SPL]), M(SNOR, CTL, [REFLECT, SPL]), [[1, 0], [0, 1]]);
// 인분: 부가효과(땅고르기의 스피드 −1, 확률 100%)를 막는다
def("shielddust", "인분", BULLDOZE);
// 원격: 접촉 기술이 접촉 반응(까칠한피부)을 일으키지 않는다
add("longreach", M(GAR, AB("원격"), [CLAW]), M(SNOR, AB("까칠한피부"), [SPL]), [[0, 0]]);
add("longreach-ctl", M(GAR, CTL, [CLAW]), M(SNOR, AB("까칠한피부"), [SPL]), [[0, 0]]);
// 몸무게(안다리걸기 = Low Kick): 피카츄 6kg ×2 → 위력 20 → 40, 한카리아스 95kg ×0.5 → 위력 80 → 60
add("heavymetal", M(GAR, CTL, [LOWKICK]), M(PIKA, AB("헤비메탈"), [SPL]), [[0, 0]]);
add("heavymetal-ctl", M(GAR, CTL, [LOWKICK]), M(PIKA, CTL, [SPL]), [[0, 0]]);
add("lightmetal", M(SNOR, CTL, [LOWKICK]), M(GAR, AB("라이트메탈"), [SPL]), [[0, 0]]);
add("lightmetal-ctl", M(SNOR, CTL, [LOWKICK]), M(GAR, CTL, [SPL]), [[0, 0]]);
// 스킬링크: 연속 기술을 항상 최대 타수로
atk("skilllink", "스킬링크", ICICLE);
// 랭크 변화: 단순 ×2·심술꾸러기 반전
add("simple", M(SNOR, AB("단순"), [SWORDS]), ctlMon(), [[0, 0]]);
add("contrary", M(SNOR, AB("심술꾸러기"), [SWORDS]), ctlMon(), [[0, 0]]);
add("swords-ctl", M(SNOR, CTL, [SWORDS]), ctlMon(), [[0, 0]]);
// 우선도·속도 순서(KO 순서 프로브: 하마돈 HP 5%에서 잠만보가 지진으로 먼저 쓰러뜨리면 하마돈의 반격을 안 맞는다 — aLost 0)
const hp = { dhp: 0.05 };
const probe = (id, ab, extra = {}, a = M(SNOR, ab, [EQ])) => add(id, a, M(HIPPO, CTL, [SLAM]), [[0, 0]], { ...hp, ...extra });
probe("swiftswim", AB("쓱쓱"), { weather: ["비", "raindance"] });
probe("swiftswim-ctl", CTL, { weather: ["비", "raindance"] });
probe("swiftswim-norain", AB("쓱쓱"));
probe("surgesurfer", AB("서핑테일"), { terrain: ["일렉트릭필드", "electricterrain"] });
probe("surgesurfer-ctl", CTL, { terrain: ["일렉트릭필드", "electricterrain"] });
probe("quickfeet", AB("속보"), {}, Object.assign(M(SNOR, AB("속보"), [SPL, EQ]), { asleep: true }));
probe("quickfeet-ctl", CTL, {}, Object.assign(M(SNOR, CTL, [SPL, EQ]), { asleep: true }));
// 시간벌기: 한카리아스가 더 빨라도 가장 나중에 움직인다(하마돈이 먼저 때림 → aLost > 0)
add("stall", M(GAR, AB("시간벌기"), [EQ]), M(HIPPO, CTL, [SLAM]), [[0, 0]], hp);
add("stall-ctl", M(GAR, CTL, [EQ]), M(HIPPO, CTL, [SLAM]), [[0, 0]], hp);
// 전투무장·조가비갑옷: 급소를 맞지 않는다(무도한행동 공격자 + 독 상태 상대 = 항상 급소). 필터: 효과가 굉장한 기술 ×0.75(얼음뭉치 vs 한카리아스 ×4)
for (const [k, ko] of [["battlearmor", "전투무장"], ["shellarmor", "조가비갑옷"]]) {
  add(k, M(GAR, AB("무도한행동"), [EQ]), M(SNOR, AB(ko), [SPL]), [[0, 0]], { dstatus: ["poison", "psn"] });
  add(k + "-ctl", M(GAR, AB("무도한행동"), [EQ]), M(SNOR, CTL, [SPL]), [[0, 0]], { dstatus: ["poison", "psn"] });
}
const ICESHARD = mv("얼음뭉치", "Ice Shard");
add("filter", M(SNOR, CTL, [ICESHARD]), M(GAR, AB("필터"), [SPL]), [[0, 0]]);
add("filter-ctl", M(SNOR, CTL, [ICESHARD]), M(GAR, CTL, [SPL]), [[0, 0]]);
module.exports = { S };
