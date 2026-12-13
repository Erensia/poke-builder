// fix-93 검수 장면 — 강제 교체(드래곤테일·배대뒤치기·울부짖기·날려버리기) × 대타, 그리고 같은 구멍 대조(유턴류·막말내뱉기·레드카드·탈출버튼·위기회피)
// A = 공격측(한카리아스 기본), D = 상대. 둘 다 뒤에 잠만보 1마리(noBench면 상대 예비 없음).
// 1턴: A 잠꼬대 / D 대타출동, 2턴: A 기술 / D 잠꼬대(대타 장면). 대타 없는 장면은 1턴짜리.
// 옵션: aItem·dItem 없음(장면 M의 item), noBench, rnd(엔진 난수)
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "tbl");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves: moves.map(MV), item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], RAI = ["라이츄", "Raichu"], GOL = ["갑주무사", "Golisopod"];
const CRO = ["아머까오", "Corviknight"], CIN = ["에이스번", "Cinderace"];
const CTL = AB("먹보"), Z = "잠꼬대", SUB = "대타출동";
const BENCH = M(SNOR, CTL, [Z]);
const S = [];
const add = (id, a, d, plan, opt = {}) => S.push({ id, a: [a, BENCH], d: opt.noBench ? [d] : [d, BENCH], plan, ...opt });
const subScene = (id, atk, def, opt) => add(id, atk, def, [[0, 1], [1, 0]], opt);
const A = (mv, ab = CTL, item = null, sp = GAR) => M(sp, ab, [Z, mv], item);
const Dsub = (sp = SNOR, ab = CTL, item = null) => M(sp, ab, [Z, SUB], item);

// 1. 강제 교체 데미지 기술 → 대타
for (const mv of ["드래곤테일", "배대뒤치기"]) {
  subScene(`${mv}-대타-잠만보`, A(mv), Dsub(SNOR));
  subScene(`${mv}-대타-라이츄`, A(mv), Dsub(RAI));
  subScene(`${mv}-대타-아머까오`, A(mv), Dsub(CRO)); // 대타가 남는(안 깨지는) 대조
  subScene(`${mv}-대타-예비없음`, A(mv), Dsub(SNOR), { noBench: true });
  subScene(`${mv}-대타-틈새포착`, A(mv, AB("틈새포착")), Dsub(SNOR));
  add(`${mv}-대타없음`, A(mv), M(SNOR, CTL, [Z, Z]), [[1, 0]]);
  add(`${mv}-예비없음`, A(mv), M(SNOR, CTL, [Z, Z]), [[1, 0]], { noBench: true });
}
// 2. 변화기 강제 교체 → 대타(소리·bypasssub)
subScene("울부짖기-대타", A("울부짖기"), Dsub(SNOR));
subScene("날려버리기-대타", A("날려버리기"), Dsub(SNOR));
// 3. 대타를 한 번 더(대타 깨진 뒤 다음 턴 드래곤테일 → 교체)
add("드래곤테일-대타후2회", A("드래곤테일"), Dsub(RAI), [[0, 1], [1, 0], [1, 0]]);
// 4. 같은 구멍 대조 — 사용자 교체(유턴류·막말내뱉기)
for (const mv of ["유턴", "볼트체인지", "퀵턴"]) subScene(`${mv}-대타`, A(mv, CTL, null, CIN), Dsub(SNOR));
subScene("막말내뱉기-대타", A("막말내뱉기", CTL, null, CIN), Dsub(SNOR));
// 5. 같은 구멍 대조 — 방어측 반응(레드카드·탈출버튼·위기회피)이 대타 뒤에서
subScene("레드카드-대타", A("지진"), Dsub(SNOR, CTL, ["레드카드", "Red Card"]));
subScene("탈출버튼-대타", A("지진"), Dsub(SNOR, CTL, ["탈출버튼", "Eject Button"]));
subScene("위기회피-대타", A("지진"), Dsub(GOL, AB("위기회피")));
subScene("드래곤테일-대타-레드카드", A("드래곤테일"), Dsub(SNOR, CTL, ["레드카드", "Red Card"]));
subScene("드래곤테일-대타-탈출버튼", A("드래곤테일"), Dsub(SNOR, CTL, ["탈출버튼", "Eject Button"]));
subScene("드래곤테일-대타-위기회피", A("드래곤테일"), Dsub(GOL, AB("위기회피")));
module.exports = { S };
