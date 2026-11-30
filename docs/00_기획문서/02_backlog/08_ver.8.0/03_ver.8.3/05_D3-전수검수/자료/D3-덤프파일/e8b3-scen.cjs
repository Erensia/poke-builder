// E8-b ③ 샘플 미사용 무효·면역·흡수 특성 실행 대조 — 방어측 잠만보에 특성만 바꿔 끼우고(대조군은 무동작 특성 먹보), 특성별 대표 기술을 맞힌다.
// 특성 영문 id는 E8-특성대응표.md에서 기계적으로 읽는다(한글명 직관 혼동 방지).
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], GENGAR = ["팬텀", "Gengar"];
const SPL = mv("잠꼬대", "Sleep Talk"), ROUGH = AB("까칠한피부");
const CTL = AB("먹보");
const GROWL = mv("애교부리기", "Charm"), TAILW = mv("싫은소리", "Screech"), FAKE = mv("속이기", "Fake Out"), SWAG = mv("뽐내기", "Swagger"), TOXIC = mv("맹독", "Toxic");
const TWAVE = mv("전기자석파", "Thunder Wave"), POWDER = mv("수면가루", "Sleep Powder"), HYPNO = mv("최면술", "Hypnosis"), FLAME = mv("화염방사", "Flamethrower"), WISP = mv("도깨비불", "Will-O-Wisp"), HYDRO = mv("하이드로펌프", "Hydro Pump");
const TBOLT = mv("10만볼트", "Thunderbolt"), EQ = mv("지진", "Earthquake"), HVOICE = mv("하이퍼보이스", "Hyper Voice"), SHADOW = mv("섀도볼", "Shadow Ball"), FACADE = mv("객기", "Facade"), ROAR = mv("울부짖기", "Roar"), SAND = mv("모래바람", "Sandstorm"), SUN = mv("쾌청", "Sunny Day"), TACKLEISH = mv("누르기", "Body Slam");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, ["두꺼운지방", "Thick Fat"], [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, ["두꺼운지방", "Thick Fat"], [SPL])], plan, acc6: true, ...extra });
const gar = (m) => M(GAR, ROUGH, [m]);
const hold = (abKo, item = null) => M(SNOR, AB(abKo), [SPL], item);
const ctl = (item = null) => M(SNOR, CTL, [SPL], item);
// [특성, 기술들, 설명]
const rows = [
  ["괴력집게", [GROWL, TAILW]], ["부풀린가슴", [GROWL, TAILW]], ["하얀연기", [GROWL, TAILW]],
  ["불굴의마음", [FAKE]], ["마이페이스", [SWAG]], ["면역", [TOXIC]], ["유연", [TWAVE]], ["의기양양", [POWDER, HYPNO]],
  ["수포", [FLAME, WISP]], ["건조피부", [HYDRO, FLAME]], ["저수", [HYDRO]], ["전기엔진", [TBOLT]], ["피뢰침", [TBOLT]], ["흙먹기", [EQ]],
  ["방진", [POWDER]], ["방음", [HVOICE]], ["방탄", [SHADOW]],
];
for (const [ab, moves] of rows) for (const m of moves) {
  add(`h-${ab}-${m[0]}`, gar(m), hold(ab), [[0, 0]]);
}
add("h-ctl-애교부리기", gar(GROWL), ctl(), [[0, 0]]); add("h-ctl-싫은소리", gar(TAILW), ctl(), [[0, 0]]); add("h-ctl-전기자석파", gar(TWAVE), ctl(), [[0, 0]]); add("h-ctl-수면가루", gar(POWDER), ctl(), [[0, 0]]); add("h-ctl-화염방사", gar(FLAME), ctl(), [[0, 0]]); add("h-ctl-하이드로펌프", gar(HYDRO), ctl(), [[0, 0]]);
add("h-ctl-10만볼트", gar(TBOLT), ctl(), [[0, 0]]); add("h-ctl-지진", gar(EQ), ctl(), [[0, 0]]); add("h-ctl-맹독", gar(TOXIC), ctl(), [[0, 0]]); add("h-ctl-뽐내기", gar(SWAG), ctl(), [[0, 0]]); add("h-ctl-속이기", gar(FAKE), ctl(), [[0, 0]]); add("h-ctl-섀도볼", gar(SHADOW), ctl(), [[0, 0]]); add("h-ctl-하이퍼보이스", gar(HVOICE), ctl(), [[0, 0]]);
// 위협(등장 시): 공격측 대기석의 위협 포켓몬을 내보내 방어측 특성의 면역·반응을 본다
const INT = AB("위협");
for (const ab of ["마이페이스", "배짱", "파수견", "불굴의마음"]) add("intim-" + ab, [M(SNOR, AB("먹보"), [SPL]), M(GAR, INT, [SPL])], hold(ab), [["s1", 0]]);
add("intim-ctl", [M(SNOR, AB("먹보"), [SPL]), M(GAR, INT, [SPL])], ctl(), [["s1", 0]]);
// 파수견: 강제 교체 면역
add("h-파수견-울부짖기", [gar(ROAR), M(SNOR, ["두꺼운지방", "Thick Fat"], [SPL])], [hold("파수견"), M(SNOR, ["두꺼운지방", "Thick Fat"], [SPL])], [[0, 0]]);
add("h-ctl-울부짖기", [gar(ROAR), M(SNOR, ["두꺼운지방", "Thick Fat"], [SPL])], [ctl(), M(SNOR, ["두꺼운지방", "Thick Fat"], [SPL])], [[0, 0]]);
// 배짱: 고스트에게 노말 기술
add("h-배짱-객기", M(SNOR, AB("배짱"), [FACADE]), M(GENGAR, AB("부유"), [SPL]), [[0, 0]]);
add("h-배짱-ctl", M(SNOR, CTL, [FACADE]), M(GENGAR, AB("부유"), [SPL]), [[0, 0]]);
// 리프가드: 쾌청 중 상태이상 면역 / 방진: 모래바람 날씨 피해
add("h-리프가드-수면가루-쾌청", gar(POWDER), hold("리프가드"), [[0, 0]], { weather: ["쾌청", "sunnyday"] });
add("h-ctl-수면가루-쾌청", gar(POWDER), ctl(), [[0, 0]], { weather: ["쾌청", "sunnyday"] });
add("h-방진-모래바람", gar(GROWL), hold("방진"), [[0, 0]], { weather: ["모래바람", "sandstorm"] });
add("h-ctl-모래바람", gar(GROWL), ctl(), [[0, 0]], { weather: ["모래바람", "sandstorm"] });
// 숙성: 자뭉열매 효과 2배(HP 40%에서 먹는다)
add("h-숙성-자뭉열매", gar(GROWL), hold("숙성", ["자뭉열매", "Sitrus Berry"]), [[0, 0]], { dhp: 0.4 });
add("h-ctl-자뭉열매", gar(GROWL), ctl(["자뭉열매", "Sitrus Berry"]), [[0, 0]], { dhp: 0.4 });
module.exports = { S };
