// fix-91 검수 장면 — 특성 변경(스킬스왑·역할·동료만들기) 뒤 새 특성의 시작 효과. 공격측 A = 한카리아스(빠름), 상대 D = 잠만보(느림), 둘 다 뒤에 잠만보 1마리
// 기술·특성 이름은 대응표에서 자동으로 찾는다(TBL = 자료/D3-검수자료)
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "tbl");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves: moves.map(MV), item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], DITTO = ["메타몽", "Ditto"], MIMI = ["따라큐", "Mimikyu"];
const CTL = AB("먹보"), Z = "잠꼬대";
const BENCH = M(SNOR, CTL, [Z]);
const S = [];
// a/d: [기술 4개 이하], plan: [[a기술, d기술], ...], opt: aSetAb(시작 뒤 조용히 특성 덮기)·afaint(A 쪽 뒤 1마리 기절)
const add = (id, a, d, plan, opt = {}) => S.push({ id, a: [a, BENCH], d: [d, BENCH], plan, ...opt });

// 1. 규칙 재현(스킬스왑) — 다른 날씨/필드로 덮은 뒤 상대 특성을 얻는다: [덮기, 스킬스왑, 마무리]
const sw = (id, ab, setup, fin) => add(id, M(GAR, CTL, [setup, "스킬스왑", fin]), M(SNOR, AB(ab), [Z]), [[0, 0], [1, 0], [2, 0]]);
sw("ss-가뭄", "가뭄", "비바라기", "화염방사");
sw("ss-잔비", "잔비", "쾌청", "파도타기");
sw("ss-일렉트릭메이커", "일렉트릭메이커", "그래스필드", "10만볼트");
sw("ss-그래스메이커", "그래스메이커", "일렉트릭필드", "에너지볼");
sw("ss-사이코메이커", "사이코메이커", "일렉트릭필드", "사이코키네시스");
sw("ss-모래날림", "모래날림", "비바라기", Z);
sw("ss-눈퍼뜨리기", "눈퍼뜨리기", "쾌청", "냉동빔");
sw("ss-위협", "위협", "작아지기", "누르기");
sw("ss-감미로운꿀", "감미로운꿀", "작아지기", Z);
sw("ss-틀깨기", "틀깨기", "작아지기", Z);
sw("ss-날씨부정", "날씨부정", "비바라기", "파도타기");
// 배리어프리: D가 1턴에 리플렉터, A가 2턴에 스킬스왑으로 배리어프리를 얻는다
add("ss-배리어프리", M(GAR, CTL, [Z, "스킬스왑", "지진"]), M(SNOR, AB("배리어프리"), [Z, "리플렉터"]), [[0, 1], [1, 0], [2, 0]]);
// 총대장: A 편 뒤 1마리 기절 상태에서 스킬스왑으로 얻는다 → 다음 지진 위력
add("ss-총대장", M(GAR, CTL, [Z, "스킬스왑", "지진"]), M(SNOR, AB("총대장"), [Z]), [[0, 0], [1, 0], [2, 0]], { afaint: true });
add("ctl-총대장없음", M(GAR, CTL, [Z, Z, "지진"]), M(SNOR, CTL, [Z]), [[0, 0], [1, 0], [2, 0]], { afaint: true });
// 대조
add("ctl-변경없음-불꽃", M(GAR, CTL, ["비바라기", Z, "화염방사"]), M(SNOR, CTL, [Z]), [[0, 0], [1, 0], [2, 0]]);
// 2. 역할(공격측이 얻는다)
const rp = (id, ab, setup, fin) => add(id, M(GAR, CTL, [setup, "역할", fin]), M(SNOR, AB(ab), [Z]), [[0, 0], [1, 0], [2, 0]]);
rp("rp-가뭄", "가뭄", "비바라기", "화염방사");
rp("rp-위협", "위협", "작아지기", "누르기");
rp("rp-일렉트릭메이커", "일렉트릭메이커", "그래스필드", "10만볼트");
rp("rp-감미로운꿀", "감미로운꿀", "작아지기", Z);
// 3. 동료만들기(상대가 얻는다) — A는 시작부터 그 특성
const en = (id, ab, setup, fin) => add(id, M(GAR, AB(ab), [setup, "동료만들기", fin]), M(SNOR, CTL, [Z]), [[0, 0], [1, 0], [2, 0]]);
en("en-가뭄", "가뭄", "비바라기", "화염방사");
en("en-위협", "위협", "작아지기", "누르기");
en("en-일렉트릭메이커", "일렉트릭메이커", "그래스필드", "10만볼트");
en("en-모래날림", "모래날림", "비바라기", Z);
// 4. 순서 — 스킬스왑 양쪽이 시작 특성
add("ord-위협x가뭄", M(GAR, AB("위협"), ["비바라기", "스킬스왑", "화염방사"]), M(SNOR, AB("가뭄"), [Z]), [[0, 0], [1, 0], [2, 0]]);
add("ord-가뭄x잔비", M(GAR, AB("가뭄"), ["설경", "스킬스왑", "화염방사"]), M(SNOR, AB("잔비"), [Z]), [[0, 0], [1, 0], [2, 0]]);
add("ord-잔비x가뭄", M(GAR, AB("잔비"), ["설경", "스킬스왑", "파도타기"]), M(SNOR, AB("가뭄"), [Z]), [[0, 0], [1, 0], [2, 0]]);
add("ord-일렉x그래스", M(GAR, AB("일렉트릭메이커"), ["사이코필드", "스킬스왑", "10만볼트"]), M(SNOR, AB("그래스메이커"), [Z]), [[0, 0], [1, 0], [2, 0]]);
add("ord-위협x위협", M(GAR, AB("위협"), [Z, "스킬스왑"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]]);
add("ord-가뭄x가뭄", M(GAR, AB("가뭄"), ["비바라기", "스킬스왑", "화염방사"]), M(SNOR, AB("가뭄"), [Z]), [[0, 0], [1, 0], [2, 0]]);
// 5. 같은 날씨/필드(불변): 이미 쾌청/일렉트릭필드 위에서 얻는다
add("same-가뭄", M(GAR, CTL, ["쾌청", "스킬스왑", "화염방사"]), M(SNOR, AB("가뭄"), [Z]), [[0, 0], [1, 0], [2, 0]]);
add("same-일렉", M(GAR, CTL, ["일렉트릭필드", "스킬스왑", "10만볼트"]), M(SNOR, AB("일렉트릭메이커"), [Z]), [[0, 0], [1, 0], [2, 0]]);
// 6. 제외·실패(불변 대조)
add("x-위액", M(GAR, CTL, ["비바라기", "위액", "화염방사"]), M(SNOR, AB("가뭄"), [Z]), [[0, 0], [1, 0], [2, 0]]);
add("x-심플빔", M(GAR, CTL, ["작아지기", "심플빔"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]]);
add("x-고민씨", M(GAR, CTL, ["작아지기", "고민씨"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]]);
add("x-역할같은특성", M(GAR, AB("위협"), [Z, "역할"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]]);
add("x-동료같은특성", M(GAR, AB("위협"), [Z, "동료만들기"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]]);
add("x-스킬스왑탈", M(GAR, AB("위협"), [Z, "스킬스왑"]), M(MIMI, AB("탈"), [Z]), [[0, 0], [1, 0]]);
add("x-역할트레이스", M(GAR, CTL, [Z, "역할"]), M(SNOR, AB("트레이스"), [Z]), [[0, 0], [1, 0]], { dSetAb: AB("트레이스") });
// 7. 얻은 특성이 트레이스·괴짜(시작 뒤 조용히 A 특성을 덮어 재현)
add("tr-트레이스", M(GAR, CTL, [Z, "스킬스왑"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]], { aSetAb: AB("트레이스") });
add("tr-괴짜", M(GAR, CTL, [Z, "스킬스왑"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]], { aSetAb: AB("괴짜") });
// 8. 위협 반응 — A가 반응 특성 X, D가 위협 → 스킬스왑 뒤 A의 위협이 X를 가진 D에게
for (const x of ["정신력", "파수견", "주눅", "오기", "승기", "클리어바디", "미러아머"])
  add("rx-" + x, M(GAR, AB(x), [Z, "스킬스왑"]), M(SNOR, AB("위협"), [Z]), [[0, 0], [1, 0]]);
add("rx-하양허브", M(GAR, CTL, [Z, "스킬스왑"]), M(SNOR, AB("위협"), [Z], ["하양허브", "White Herb"]), [[0, 0], [1, 0]]);
add("rx-대타", M(GAR, CTL, [Z, "스킬스왑"]), M(SNOR, AB("위협"), [Z, "대타출동"]), [[0, 1], [1, 0]]);
// 9. 형제 경로(설계 범위 밖): 떠도는영혼·변신·괴짜 등장
add("sib-떠도는영혼", M(GAR, AB("위협"), ["누르기"]), M(SNOR, AB("떠도는영혼"), [Z]), [[0, 0]]);
add("sib-변신", M(GAR, CTL, ["변신"]), M(SNOR, AB("위협"), [Z]), [[0, 0]]);
add("sib-변신-가뭄", M(GAR, CTL, ["비바라기", "변신"]), M(SNOR, AB("가뭄"), [Z]), [[0, 0], [1, 0]]);
S.push({ id: "sib-괴짜등장", a: [M(DITTO, AB("괴짜"), ["변신"]), BENCH], d: [M(SNOR, AB("위협"), [Z]), BENCH], plan: [[0, 0]] });
module.exports = { S };
