// E8-b ① 피격 접촉 반응 — 샘플 미사용 17종(먹보 제외) 실행 대조. 방어(또는 공격)측 잠만보에 특성만 끼운다. 확률 발동 특성은 engine 난수 0.2(<0.3, 급소 1/24 초과)로 발동시키고 loose 비교(피해 제외·상태는 유무만).
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"];
const SPL = mv("잠꼬대", "Sleep Talk"), IRONHEAD = mv("아이언헤드", "Iron Head"), EQ = mv("지진", "Earthquake"), DOUBLEEDGE = mv("이판사판태클", "Double-Edge"), FLAME = mv("화염방사", "Flamethrower"), DARKP = mv("악의파동", "Dark Pulse"), TOXICS = mv("독압정", "Toxic Spikes"), WISP = mv("도깨비불", "Will-O-Wisp"), THUNDER = mv("10만볼트", "Thunderbolt");
const CTL = AB("먹보"), ROUGH = AB("까칠한피부"), LEFT = ["신비의물방울", "Mystic Water"], SITRUS = ["자뭉열매", "Sitrus Berry"];
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const atk = (m, ab = ROUGH, item = null) => M(GAR, ab, [m], item);
const def = (ab, item = null) => M(SNOR, AB(ab), [SPL], item);
const ctl = (item = null) => M(SNOR, CTL, [SPL], item);
// 나쁜손버릇: 접촉 시 공격자 도구를 빼앗는다 / 매지션: 자신이 때릴 때 상대 도구를 빼앗는다
add("pickpocket", atk(IRONHEAD, ROUGH, LEFT), def("나쁜손버릇"), [[0, 0]]);
add("pickpocket-ctl", atk(IRONHEAD, ROUGH, LEFT), ctl(), [[0, 0]]);
add("pickpocket-noncontact", atk(EQ, ROUGH, LEFT), def("나쁜손버릇"), [[0, 0]]);
add("magician", atk(IRONHEAD, AB("매지션")), M(SNOR, CTL, [SPL], LEFT), [[0, 0]]);
add("magician-ctl", atk(IRONHEAD, CTL), M(SNOR, CTL, [SPL], LEFT), [[0, 0]]);
// 돌머리: 반동 없음
add("rockhead", atk(DOUBLEEDGE, AB("돌머리")), ctl(), [[0, 0]]);
add("rockhead-ctl", atk(DOUBLEEDGE, CTL), ctl(), [[0, 0]]);
// 내열: 불꽃 피해 반감 + 화상 피해 반감
add("heatproof-flame", atk(FLAME), def("내열"), [[0, 0]]);
add("heatproof-burn", atk(WISP), def("내열"), [[0, 0, ]], { acc6: true });
add("heatproof-burn-ctl", atk(WISP), ctl(), [[0, 0]]);
// 포이즌힐: 독 상태 회복
add("poisonheal", atk(EQ), def("포이즌힐"), [[0, 0]], { dstatus: ["poison", "psn"] });
add("poisonheal-ctl", atk(EQ), ctl(), [[0, 0]], { dstatus: ["poison", "psn"] });
// 발끈: HP 절반 아래로 맞으면 특공 +1
add("berserk", atk(EQ), def("발끈"), [[0, 0]], { dhp: 0.6 });
add("berserk-ctl", atk(EQ), ctl(), [[0, 0]], { dhp: 0.6 });
// 유폭·내용물분출: 방어측이 쓰러질 때 반응
add("aftermath", atk(IRONHEAD), def("유폭"), [[0, 0]], { dhp: 0.02 });
add("aftermath-noncontact", atk(EQ), def("유폭"), [[0, 0]], { dhp: 0.02 });
add("innardsout", atk(EQ), def("내용물분출"), [[0, 0]], { dhp: 0.2 });
add("innardsout-ctl", atk(EQ), ctl(), [[0, 0]], { dhp: 0.2 });
// 넘치는씨: 맞으면 그래스필드
add("seedsower", atk(EQ), def("넘치는씨"), [[0, 0]]);
add("seedsower-ctl", atk(EQ), ctl(), [[0, 0]]);
// 미라·떠도는영혼: 접촉 시 특성 변경/교환
add("mummy", atk(IRONHEAD), def("미라"), [[0, 0]]);
add("mummy-noncontact", atk(EQ), def("미라"), [[0, 0]]);
add("wanderingspirit", atk(IRONHEAD), def("떠도는영혼"), [[0, 0]]);
add("wanderingspirit-noncontact", atk(EQ), def("떠도는영혼"), [[0, 0]]);
// 주눅: 벌레·고스트·악 기술에 맞으면 스피드 +1 / 위협을 받아도
add("rattled-dark", atk(DARKP), def("주눅"), [[0, 0]]);
add("rattled-ctl", atk(DARKP), ctl(), [[0, 0]]);
add("rattled-ground", atk(EQ), def("주눅"), [[0, 0]]);
add("rattled-intimidate", [M(SNOR, CTL, [SPL]), M(GAR, AB("위협"), [SPL])], def("주눅"), [["s1", 0]]);
// 확률 발동(loose): 불꽃몸·포자·하바네로분출(피격), 독수(공격측)
const L = { rnd: 0.2, loose: true };
add("flamebody-contact", atk(IRONHEAD), def("불꽃몸"), [[0, 0]], L);
add("flamebody-noncontact", atk(EQ), def("불꽃몸"), [[0, 0]], L);
add("effectspore-contact", atk(IRONHEAD), def("포자"), [[0, 0]], L);
add("spicyspray-contact", atk(IRONHEAD), def("하바네로분출"), [[0, 0]], L);
add("spicyspray-noncontact", atk(EQ), def("하바네로분출"), [[0, 0]], L);
add("poisontouch", atk(IRONHEAD, AB("독수")), ctl(), [[0, 0]], L);
add("poisontouch-noncontact", atk(EQ, AB("독수")), ctl(), [[0, 0]], L);
add("ctl-contact-loose", atk(IRONHEAD), ctl(), [[0, 0]], L);
module.exports = { S };
