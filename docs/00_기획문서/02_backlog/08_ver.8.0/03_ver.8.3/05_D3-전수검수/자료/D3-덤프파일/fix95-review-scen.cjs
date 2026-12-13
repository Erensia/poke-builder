// fix-95 검수 장면 — 매직미러로 반사된 변화기가 원래 사용자에게 돌아갈 때의 상성 면역·흡수 특성(E10-18)
// A(p1) = 변화기 사용자, D(p2) = 매직미러 보유자. 기술·특성 이름은 대응표에서 자동으로 찾는다(TBL=<자료/D3-검수자료>).
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL;
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SP = {
  하마돈: ["하마돈", "Hippowdon"], 한카리아스: ["한카리아스", "Garchomp"], 메더: ["메더", "Stunfisk"], 가라르메더: ["가라르메더", "Stunfisk-Galar"],
  글라이온: ["글라이온", "Gliscor"], 잠만보: ["잠만보", "Snorlax"], 나무킹: ["나무킹", "Sceptile"], 팬텀: ["팬텀", "Gengar"], 대도각참: ["대도각참", "Kingambit"],
  리자몽: ["리자몽", "Charizard"], 라이츄: ["라이츄", "Raichu"], 에브이: ["에브이", "Espeon"], 브리무음: ["브리무음", "Hatterene"],
  샹델라: ["샹델라", "Chandelure"], 윈디: ["윈디", "Arcanine"], 쥬피썬더: ["쥬피썬더", "Jolteon"], 에몽가: ["에몽가", "Emolga"],
  깨비물거미: ["깨비물거미", "Araquanid"], 고고트: ["고고트", "Gogoat"],
};
const CTL = AB("먹보"), MM = AB("매직미러");
const SPL = MV("잠꼬대"), TW = MV("전기자석파");
const S = [];
const bench = () => M(SP.나무킹, CTL, [SPL]);
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a, bench()], d: [d, bench()], plan, ...extra });
const mirror = (moves = [SPL], sp = SP.에브이, ab = MM) => M(sp, ab, moves);

// ① 땅 타입 사용자의 전기자석파 → 매직미러(설계서 §1 표 + 복합 타입)
for (const k of ["하마돈", "한카리아스", "메더", "가라르메더", "글라이온"]) add(`tw-땅-${k}`, M(SP[k], CTL, [TW]), mirror());
// 매직미러 쪽을 잠만보로(e10c 원 장면과 같은 구성)
add("tw-땅-하마돈-잠만보MM", M(SP.하마돈, CTL, [TW]), mirror([SPL], SP.잠만보));
add("tw-땅-한카리아스-브리무음", M(SP.한카리아스, CTL, [TW]), mirror([SPL], SP.브리무음));
// ② 비땅 사용자(불변 대조)
for (const k of ["잠만보", "나무킹", "팬텀", "대도각참", "리자몽"]) add(`tw-비땅-${k}`, M(SP[k], CTL, [TW]), mirror());
// ③ 전기 타입 사용자
add("tw-전기-라이츄", M(SP.라이츄, CTL, [TW]), mirror());
// ④ 땅 사용자의 저리가루(타입 면역 없음)
add("ss-땅-하마돈", M(SP.하마돈, CTL, [MV("저리가루")]), mirror());
add("ss-땅-가라르메더", M(SP.가라르메더, CTL, [MV("저리가루")]), mirror());
// ⑤ 직접 사용(매직미러 없음)
for (const k of ["하마돈", "한카리아스", "가라르메더"]) add(`tw-직접-${k}`, M(SP.잠만보, CTL, [TW]), M(SP[k], CTL, [SPL]));
// ⑥ 반사 + 기존 사유(대타): 1턴 대타출동, 2턴 전기자석파
add("tw-대타-잠만보", M(SP.잠만보, CTL, [MV("대타출동"), TW]), mirror(), [[0, 0], [1, 0]]);
add("tw-대타-하마돈", M(SP.하마돈, CTL, [MV("대타출동"), TW]), mirror(), [[0, 0], [1, 0]]);
// ⑦ 타입이 바뀐 사용자: 1턴 상대가 물붓기(땅 → 물), 2턴 전기자석파 반사
add("tw-물붓기후-하마돈", M(SP.하마돈, CTL, [SPL, TW]), mirror([MV("물붓기"), SPL]), [[0, 0], [1, 1]]);
// ⑧ 땅 타입 매직미러 보유자(직접 경로 902행이 반사 전 막는지)
add("tw-땅MM-하마돈", M(SP.잠만보, CTL, [TW]), mirror([SPL], SP.하마돈));
add("tw-땅MM-가라르메더", M(SP.잠만보, CTL, [TW]), mirror([SPL], SP.가라르메더));
add("ss-땅MM-하마돈", M(SP.잠만보, CTL, [MV("저리가루")]), mirror([SPL], SP.하마돈));
// ⑨ 반사된 기술 × 사용자의 흡수 특성(TryHit 단계, 상성 면역보다 먼저)
add("ab-타오르는불꽃-샹델라", M(SP.샹델라, AB("타오르는불꽃"), [MV("도깨비불"), MV("화염방사")]), mirror([SPL, SPL]), [[0, 0], [1, 1]]);
add("ab-타오르는불꽃-윈디", M(SP.윈디, AB("타오르는불꽃"), [MV("도깨비불"), MV("화염방사")]), mirror([SPL, SPL]), [[0, 0], [1, 1]]);
add("ab-피뢰침-라이츄-전자파", M(SP.라이츄, AB("피뢰침"), [TW]), mirror());
add("ab-피뢰침-라이츄-괴전파", M(SP.라이츄, AB("피뢰침"), [MV("괴전파")]), mirror());
add("ab-축전-쥬피썬더", M(SP.쥬피썬더, AB("축전"), [TW]), mirror(), [[0, 0]], { ahp: 0.5 });
add("ab-축전-쥬피썬더-풀HP", M(SP.쥬피썬더, AB("축전"), [TW]), mirror());
add("ab-전기엔진-에몽가", M(SP.에몽가, AB("전기엔진"), [TW]), mirror());
add("ab-저수-깨비물거미", M(SP.깨비물거미, AB("저수"), [MV("물붓기")]), mirror(), [[0, 0]], { ahp: 0.5 });
add("ab-초식-고고트-씨뿌리기", M(SP.고고트, AB("초식"), [MV("씨뿌리기")]), mirror());
add("ab-초식-고고트-고민씨", M(SP.고고트, AB("초식"), [MV("고민씨")]), mirror());
// 직접 사용 대조(흡수는 직접 경로에서는 이미 맞다)
add("ab-직접-피뢰침", M(SP.잠만보, CTL, [TW]), M(SP.라이츄, AB("피뢰침"), [SPL]));
add("ab-직접-타오르는불꽃", M(SP.잠만보, CTL, [MV("도깨비불")]), M(SP.샹델라, AB("타오르는불꽃"), [SPL]));
// ⑩ 짓궂은마음 × 반사(반사된 기술은 짓궂은마음 표식이 꺼진다) · 의태(필드로 타입이 바뀐 가라르메더)
add("pr-짓궂은마음-악MM", M(SP.잠만보, AB("짓궂은마음"), [TW]), mirror([SPL], ["앱솔", "Absol"]));
add("pr-악사용자-짓궂은마음", M(SP.대도각참, AB("짓궂은마음"), [TW]), mirror());
add("mi-의태-그래스필드", M(SP.가라르메더, AB("의태"), [SPL, TW]), mirror([MV("그래스필드"), SPL]), [[0, 0], [1, 1]]);
add("mi-의태-필드없음", M(SP.가라르메더, AB("의태"), [TW]), mirror());
module.exports = { S };
