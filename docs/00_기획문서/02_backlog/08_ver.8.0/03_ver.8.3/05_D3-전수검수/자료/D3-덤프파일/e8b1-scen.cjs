// E8-b 1단계: 플래그 없음·onAlly* 특성 실행 대조 — 강철정신·스위트베일·아로마베일·픽업 (엔진 이름·Showdown 이름 짝은 지문 검증)
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], THICK = ["두꺼운지방", "Thick Fat"], GAR = ["한카리아스", "Garchomp"], ROUGH = ["까칠한피부", "Rough Skin"];
const SPL = mv("잠꼬대", "Sleep Talk"), IRONHEAD = mv("아이언헤드", "Iron Head"), FLAME = mv("화염방사", "Flamethrower"), STEELW = mv("스틸윙", "Steel Wing"), BULLET = mv("불릿펀치", "Bullet Punch");
const PERR = ["나이킹", "Perrserker"], STEELY = ["강철정신", "Steely Spirit"], BATTLEARMOR = ["전투무장", "Battle Armor"];
const ALC = ["마휘핑", "Alcremie"], SWEET = ["스위트베일", "Sweet Veil"], AROMA = ["아로마베일", "Aroma Veil"], LIMBER = ["유연", "Limber"];
const POWDER = mv("수면가루", "Sleep Powder"), YAWN = mv("하품", "Yawn"), HYPNO = mv("최면술", "Hypnosis"), TAUNT = mv("도발", "Taunt");
const DED = ["데덴네", "Dedenne"], PICKUP = ["픽업", "Pickup"], STATIC = ["정전기", "Static"], TBOLT = mv("10만볼트", "Thunderbolt"), SITRUS = ["자뭉열매", "Sitrus Berry"], BERRY2 = ["오랭열매", "Oran Berry"];
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: [a, M(SNOR, THICK, [SPL])], d: [d, M(SNOR, THICK, [SPL])], plan, ...extra });
const perr = (ab, m) => M(PERR, ab, [m]);
add("steely-ironhead", perr(STEELY, IRONHEAD), M(SNOR, THICK, [SPL]), [[0, 0]]);
add("steely-ironhead-ctl", perr(BATTLEARMOR, IRONHEAD), M(SNOR, THICK, [SPL]), [[0, 0]]);
add("steely-bulletpunch", perr(STEELY, BULLET), M(SNOR, THICK, [SPL]), [[0, 0]]);
add("steely-bulletpunch-ctl", perr(BATTLEARMOR, BULLET), M(SNOR, THICK, [SPL]), [[0, 0]]);
add("steely-flame-nonsteel", perr(STEELY, FLAME), M(SNOR, THICK, [SPL]), [[0, 0]]);
add("steely-flame-ctl", perr(BATTLEARMOR, FLAME), M(SNOR, THICK, [SPL]), [[0, 0]]);
const gar = (m) => M(GAR, ROUGH, [m]);
const alc = (ab) => M(ALC, ab, [SPL]);
for (const [n, m] of [["powder", POWDER], ["yawn", YAWN], ["hypno", HYPNO]]) {
  add("sweet-" + n, gar(m), alc(SWEET), [[0, 0]], { acc6: true });
  add("sweet-" + n + "-ctl", gar(m), alc(AROMA), [[0, 0]], { acc6: true });
}
add("aroma-taunt", gar(TAUNT), alc(AROMA), [[0, 0]]);
add("aroma-taunt-ctl", gar(TAUNT), alc(SWEET), [[0, 0]]);
add("pickup-berry", M(DED, PICKUP, [TBOLT]), M(SNOR, THICK, [SPL], SITRUS), [[0, 0]], { dhp: 0.51 });
add("pickup-berry-ctl", M(DED, STATIC, [TBOLT]), M(SNOR, THICK, [SPL], SITRUS), [[0, 0]], { dhp: 0.51 });
module.exports = { S };
