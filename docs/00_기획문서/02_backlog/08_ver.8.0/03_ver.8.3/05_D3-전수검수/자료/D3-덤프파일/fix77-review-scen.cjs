// fix-77 검수 장면 — 전기구슬(Light Ball): 피카츄 공격·특공 스탯 ×2. 보유(전기구슬) / 대조(도구 없음 또는 중립 도구)
const ab = { 먹보: "gluttony", 서투름: "klutz", 선파워: "solarpower", 천하장사: "hugepower" };
const AB = (k) => [k, ab[k]];
const M = (sp, a, moves, item = null, extra = {}) => ({ sp, ab: AB(a), moves, item, ...extra });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], PIKA = ["피카츄", "Pikachu"];
const SPL = ["잠꼬대", "Sleep Talk"], TB = ["10만볼트", "Thunderbolt"], IT = ["아이언테일", "Iron Tail"], EQ = ["지진", "Earthquake"],
  TW = ["전기자석파", "Thunder Wave"], ST = ["지구던지기", "Seismic Toss"], SF = ["분노의앞니", "Super Fang"],
  MR = ["매직룸", "Magic Room"], FP = ["속임수", "Foul Play"], BP = ["바디프레스", "Body Press"], FL = ["내던지기", "Fling"];
const LB = ["전기구슬", "Light Ball"], MW = ["신비의물방울", "Mystic Water"];
const S = [];
const ctl = (moves = [SPL]) => M(SNOR, "먹보", moves);
const P = (moves, a = "먹보", item = LB, extra = {}) => M(PIKA, a, moves, item, extra);
// 보유/대조 한 쌍: 공격측 도구만 다르다
const pair = (id, mk, plan, extra = {}, def = ctl(), ctlItem = null) => {
  S.push({ id, a: [mk(LB), ctl()], d: [def, ctl()], plan, acc6: true, ...extra });
  S.push({ id: id + "-ctl", a: [mk(ctlItem), ctl()], d: [def, ctl()], plan, acc6: true, ...extra });
};
pair("l1-tbolt", (i) => P([TB], "먹보", i), [[0, 0]]);
pair("l2-irontail", (i) => P([IT], "먹보", i), [[0, 0]]);
pair("l3-garchomp-eq(non-pika)", (i) => M(GAR, "먹보", [EQ], i), [[0, 0]]);
pair("l3b-garchomp-irontail(non-pika)", (i) => M(GAR, "먹보", [IT], i), [[0, 0]]);
pair("l4-twave(status)", (i) => P([TW], "먹보", i), [[0, 0]]);
pair("l4b-seismictoss", (i) => P([ST], "먹보", i), [[0, 0]]);
pair("l4c-superfang", (i) => P([SF], "먹보", i), [[0, 0]]);
pair("l5-klutz", (i) => P([TB], "서투름", i), [[0, 0]]);
pair("l5b-magicroom", (i) => P([TB], "먹보", i), [[0, 1], [0, 0]], {}, ctl([SPL, MR]));
pair("l6-solarpower-sun", (i) => P([TB], "선파워", i), [[0, 0]], { weather: ["쾌청", "sunnyday"] });
pair("l6b-solarpower-nosun", (i) => P([TB], "선파워", i), [[0, 0]]);
pair("l7-foulplay(user=pika)", (i) => P([FP], "먹보", i), [[0, 0]]);
// 속임수를 맞는 쪽이 전기구슬 피카츄: 공격측은 잠만보(도구 없음). aLost로 본다
S.push({ id: "l7b-foulplay(target=pika)", a: [P([SPL], "먹보", LB), ctl()], d: [ctl([FP]), ctl()], plan: [[0, 0]], acc6: true });
S.push({ id: "l7b-foulplay(target=pika)-ctl", a: [P([SPL], "먹보", null), ctl()], d: [ctl([FP]), ctl()], plan: [[0, 0]], acc6: true });
pair("l8-bodypress", (i) => P([BP], "먹보", i), [[0, 0]]);
pair("l8b-hugepower-bodypress", (i) => P([BP], i ? "천하장사" : "먹보", null), [[0, 0]]); // 보유 = 천하장사(도구 없음), 대조 = 먹보 — 기존 특성 경로 확인용
pair("l9-fling", (i) => P([FL], "먹보", i), [[0, 0]], {}, ctl(), MW); // 대조 = 신비의물방울(던지기 위력 30)
module.exports = { S };
