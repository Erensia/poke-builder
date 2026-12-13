// E8-b ⑤ 턴 종료·상태 연동 — 샘플 미사용 13종 실행 대조(공생·리시버는 싱글 무동작, 픽업은 fix-69 완료로 제외)
// 선파워·수확·되새김질·볼주머니·자기과신·천정부지·점착·흡반·그림자밟기·도주·꼬르륵스위치·촉촉바디·탈피. 대조군은 무동작 특성 먹보.
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], MORP = ["모르페코", "Morpeko"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), FLAME = mv("화염방사", "Flamethrower"), SWORDS = mv("칼춤", "Swords Dance");
const KNOCK = mv("탁쳐서떨구기", "Knock Off"), THIEF = mv("도둑질", "Thief"), TRICK = mv("트릭", "Trick");
const ROAR = mv("울부짖기", "Roar"), WHIRL = mv("날려버리기", "Whirlwind"), DTAIL = mv("드래곤테일", "Dragon Tail");
const MEAN = mv("검은눈빛", "Mean Look"), SPIKES = mv("압정뿌리기", "Spikes"), AURA = mv("오라휠", "Aura Wheel");
const CTL = AB("먹보");
const SITRUS = ["자뭉열매", "Sitrus Berry"], LEFT = ["먹다남은음식", "Leftovers"], ORB = ["생명의구슬", "Life Orb"], RCARD = ["레드카드", "Red Card"];
const SUN = { weather: ["쾌청", "sunnyday"] }, RAIN = { weather: ["비", "raindance"] };
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL], item = null) => M(SNOR, CTL, moves, item);
const half = (m) => Object.assign(m, { half: true });
// 선파워: 쾌청에서 특수공격 ×1.5, 턴 종료마다 최대 HP의 1/8을 잃는다(날씨가 쾌청이 아니면 둘 다 없음)
add("solarpower-sun", M(GAR, AB("선파워"), [FLAME]), ctl(), [[0, 0]], SUN);
add("solarpower-sun-ctl", M(GAR, CTL, [FLAME]), ctl(), [[0, 0]], SUN);
add("solarpower-nosun", M(GAR, AB("선파워"), [FLAME]), ctl(), [[0, 0]]);
add("solarpower-selfloss", M(SNOR, AB("선파워"), [SWORDS]), ctl(), [[0, 0], [0, 0]], SUN);
// 수확: 먹은 열매를 턴 종료에 되살린다(쾌청이면 확실, 아니면 1/2 — 하네스는 1/2 판정이 거짓)
add("harvest-sun", half(M(SNOR, AB("수확"), [SWORDS], SITRUS)), ctl(), [[0, 0], [0, 0]], SUN);
add("harvest-nosun", half(M(SNOR, AB("수확"), [SWORDS], SITRUS)), ctl(), [[0, 0], [0, 0]]);
add("harvest-ctl", half(M(SNOR, CTL, [SWORDS], SITRUS)), ctl(), [[0, 0], [0, 0]], SUN);
// 되새김질: 열매를 먹으면 다음 턴 종료에 한 번 더 먹는다
add("cudchew", half(M(SNOR, AB("되새김질"), [SWORDS], SITRUS)), ctl(), [[0, 0], [0, 0], [0, 0]]);
add("cudchew-ctl", half(M(SNOR, CTL, [SWORDS], SITRUS)), ctl(), [[0, 0], [0, 0], [0, 0]]);
// 볼주머니: 열매를 먹을 때 최대 HP의 1/3을 추가 회복(최대 HP가 3의 배수인 종과 아닌 종 둘 다)
add("cheekpouch-snor", half(M(SNOR, AB("볼주머니"), [SWORDS], SITRUS)), ctl(), [[0, 0]]);
add("cheekpouch-gar", half(M(GAR, AB("볼주머니"), [SWORDS], SITRUS)), ctl(), [[0, 0]]);
add("cheekpouch-ctl", half(M(SNOR, CTL, [SWORDS], SITRUS)), ctl(), [[0, 0]]);
// 자기과신·천정부지: 기술로 쓰러뜨리면 공격(천정부지는 가장 높은 능력) +1
const ko2 = [ctl(), ctl()];
add("moxie", M(GAR, AB("자기과신"), [EQ]), ko2, [[0, 0]], { dhp: 0.05 });
add("moxie-ctl", M(GAR, CTL, [EQ]), ko2, [[0, 0]], { dhp: 0.05 });
add("eelevate-ko-gar", M(GAR, AB("천정부지"), [EQ]), ko2, [[0, 0]], { dhp: 0.05 });
add("eelevate-ko-snor", M(SNOR, AB("천정부지"), [FLAME]), ko2, [[0, 0]], { dhp: 0.05 });
// 천정부지의 땅 무효: 피해 무효·압정 무효·그래스필드 회복 없음
add("eelevate-eq", M(GAR, CTL, [EQ]), M(SNOR, AB("천정부지"), [SPL]), [[0, 0]]);
add("eelevate-eq-ctl", M(GAR, CTL, [EQ]), ctl(), [[0, 0]]);
add("eelevate-spikes", M(GAR, CTL, [SPIKES, SPL]), [ctl(), M(SNOR, AB("천정부지"), [SPL])], [[0, 0], [1, "s1"]]);
add("eelevate-spikes-ctl", M(GAR, CTL, [SPIKES, SPL]), [ctl(), ctl()], [[0, 0], [1, "s1"]]);
add("eelevate-grassy", M(GAR, CTL, [SWORDS]), M(SNOR, AB("천정부지"), [SPL]), [[0, 0]], { dhp: 0.5, terrain: ["그래스필드", "grassyterrain"] });
add("eelevate-grassy-ctl", M(GAR, CTL, [SWORDS]), ctl(), [[0, 0]], { dhp: 0.5, terrain: ["그래스필드", "grassyterrain"] });
// 점착: 탁쳐서떨구기·도둑질·트릭으로 도구를 잃거나 바꾸지 않는다
const held = (ab) => M(SNOR, ab, [SPL], LEFT);
for (const [k, m] of [["knockoff", KNOCK], ["thief", THIEF], ["trick", TRICK]]) {
  add("stickyhold-" + k, M(GAR, CTL, [m], ORB), held(AB("점착")), [[0, 0]]);
  add("stickyhold-" + k + "-ctl", M(GAR, CTL, [m], ORB), held(CTL), [[0, 0]]);
}
// 흡반: 울부짖기·날려버리기·드래곤테일·레드카드로 강제 교체당하지 않는다
const bench2 = (ab) => [M(SNOR, ab, [SPL]), M(GAR, CTL, [EQ])];
for (const [k, m] of [["roar", ROAR], ["whirlwind", WHIRL], ["dragontail", DTAIL]]) {
  add("suctioncups-" + k, M(GAR, CTL, [m]), bench2(AB("흡반")), [[0, 0]]);
  add("suctioncups-" + k + "-ctl", M(GAR, CTL, [m]), bench2(CTL), [[0, 0]]);
}
add("suctioncups-redcard", [M(SNOR, AB("흡반"), [FLAME]), M(GAR, CTL, [EQ])], ctl([SPL], RCARD), [[0, 0]]);
add("suctioncups-redcard-ctl", [M(SNOR, CTL, [FLAME]), M(GAR, CTL, [EQ])], ctl([SPL], RCARD), [[0, 0]]);
// 그림자밟기·도주: 상대 교체 봉쇄(상대가 같은 특성이면 예외, 도주는 그림자밟기·검은눈빛 모두 무시)
const sw = (ab) => [M(SNOR, ab, [SPL]), M(GAR, CTL, [EQ])];
add("shadowtag-trap", M(SNOR, AB("그림자밟기"), [SPL]), sw(CTL), [[0, "s1"]]);
add("shadowtag-ctl", M(SNOR, CTL, [SPL]), sw(CTL), [[0, "s1"]]);
add("shadowtag-mutual", M(SNOR, AB("그림자밟기"), [SPL]), sw(AB("그림자밟기")), [[0, "s1"]]);
add("shadowtag-runaway", M(SNOR, AB("그림자밟기"), [SPL]), sw(AB("도주")), [[0, "s1"]]);
add("meanlook-trap", M(SNOR, CTL, [MEAN, SPL]), sw(CTL), [[0, 0], [1, "s1"]]);
add("meanlook-runaway", M(SNOR, CTL, [MEAN, SPL]), sw(AB("도주")), [[0, 0], [1, "s1"]]);
// 꼬르륵스위치: 턴 종료마다 모양이 바뀌어 오라휠 타입이 전기 → 악 → 전기(땅 타입 한카리아스는 전기 무효)
add("hungerswitch", M(MORP, AB("꼬르륵스위치"), [AURA]), M(GAR, CTL, [SPL]), [[0, 0], [0, 0], [0, 0]]);
add("hungerswitch-ctl", M(MORP, CTL, [AURA]), M(GAR, CTL, [SPL]), [[0, 0], [0, 0], [0, 0]]);
// 촉촉바디(비 속 상태이상 회복)·탈피(1/3 확률 — 엔진 난수를 낮게 고정해 발동시키고, 하네스의 Showdown 33% 판정은 참)
const BURN = { dstatus: ["burn", "brn"] };
add("hydration-rain", ctl(), M(SNOR, AB("촉촉바디"), [SPL]), [[0, 0]], { ...RAIN, ...BURN });
add("hydration-norain", ctl(), M(SNOR, AB("촉촉바디"), [SPL]), [[0, 0]], BURN);
add("hydration-ctl", ctl(), ctl(), [[0, 0]], { ...RAIN, ...BURN });
add("shedskin", ctl(), M(SNOR, AB("탈피"), [SPL]), [[0, 0]], { ...BURN, rnd: 0.1 });
add("shedskin-ctl", ctl(), ctl(), [[0, 0]], { ...BURN, rnd: 0.1 });
module.exports = { S };
