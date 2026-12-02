// fix-89 검수용 장면: 배북(공격 +6 실패·HP 경계·심술꾸러기)·소울비트(모든 랭크 +6·비용 비율) 대조
// 기술·특성 한영 이름은 E10-기술대응표.json·E8-특성대응표.md에서 자동 조회한다(TBL 환경변수 = 자료/D3-검수자료 경로).
// 추가 장면 옵션(fix89-review-sd.cjs·fix89-review-engine.mjs 공통): aboost {atk:6,…}(공격측 랭크 사전 설정), amaxAbs(공격측 최대 HP 덮어쓰기)
const fs = require("fs"), path = require("path");
const TBL = process.env.TBL || path.join(__dirname, "../D3-검수자료");
const table = fs.readFileSync(path.join(TBL, "E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(TBL, "E10-기술대응표.json"), "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const GAR = ["한카리아스", "Garchomp"], SNOR = ["잠만보", "Snorlax"], SLOW = ["야도란", "Slowbro"], AZU = ["마릴리", "Azumarill"];
const KOM = ["짜랑고우거", "Kommo-o"], MAL = ["칼라마네로", "Malamar"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), BD = MV("배북"), CS = MV("소울비트");
const ctl = () => M(SNOR, CTL, [SPL]);
const S = [];
const add = (id, a, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a, ctl()], d: [ctl(), ctl()], plan, ...extra });
const ALL6 = { atk: 6, def: 6, spa: 6, spd: 6, spe: 6 };

// ── A. 배북 — 설계서 §1 표 재현(한카리아스 183, 홀수)
add("bd-full", M(GAR, CTL, [BD]));
add("bd-half91", M(GAR, CTL, [BD]), [[0, 0]], { ahpAbs: 91 });
add("bd-92", M(GAR, CTL, [BD]), [[0, 0]], { ahpAbs: 92 });
add("bd-93", M(GAR, CTL, [BD]), [[0, 0]], { ahpAbs: 93 });
add("bd-30pct54", M(GAR, CTL, [BD]), [[0, 0]], { ahpAbs: 54 });
add("bd-twice", M(GAR, CTL, [BD]), [[0, 0], [0, 0]]);
add("bd-thrice", M(GAR, CTL, [BD]), [[0, 0], [0, 0], [0, 0]]);
// ── B. 공격 랭크 경계
add("bd-atk6-full", M(GAR, CTL, [BD]), [[0, 0]], { aboost: { atk: 6 } });
add("bd-atk6-92", M(GAR, CTL, [BD]), [[0, 0]], { aboost: { atk: 6 }, ahpAbs: 92 });
add("bd-atk6-91", M(GAR, CTL, [BD]), [[0, 0]], { aboost: { atk: 6 }, ahpAbs: 91 });
add("bd-atk5-full", M(GAR, CTL, [BD]), [[0, 0]], { aboost: { atk: 5 } });
add("bd-atk5-92", M(GAR, CTL, [BD]), [[0, 0]], { aboost: { atk: 5 }, ahpAbs: 92 });
add("bd-atkm6-full", M(GAR, CTL, [BD]), [[0, 0]], { aboost: { atk: -6 } });
add("bd-all6-full", M(GAR, CTL, [BD]), [[0, 0]], { aboost: ALL6 });
// ── C. 짝수 최대 HP(야도란 170) 경계: 85 실패 / 86 성공
add("bd-even-85", M(SLOW, AB("둔감"), [BD]), [[0, 0]], { ahpAbs: 85 });
add("bd-even-86", M(SLOW, AB("둔감"), [BD]), [[0, 0]], { ahpAbs: 86 });
add("bd-even-full", M(SLOW, AB("둔감"), [BD]));
add("bd-even-twice", M(SLOW, AB("둔감"), [BD]), [[0, 0], [0, 0]]);
// ── D. 샘플 파티 개체(마릴리 천하장사)
add("bd-azu-twice", M(AZU, AB("천하장사"), [BD]), [[0, 0], [0, 0]]);
add("bd-azu-atk6", M(AZU, AB("천하장사"), [BD]), [[0, 0]], { aboost: { atk: 6 } });
// ── E. 심술꾸러기(학습 0종 — 조건이 원시 랭크 +6 기준인지 확인용)
add("bd-contrary-twice", M(MAL, AB("심술꾸러기"), [BD]), [[0, 0], [0, 0]]);
add("bd-contrary-atk6", M(MAL, AB("심술꾸러기"), [BD]), [[0, 0]], { aboost: { atk: 6 } });
// ── F. 소울비트 불변 대조 + 모든 랭크 +6
add("cs-stat8", M(GAR, CTL, [CS]), Array(8).fill([0, 0]));
add("cs-full", M(KOM, AB("방탄"), [CS]));
add("cs-all6-full", M(KOM, AB("방탄"), [CS]), [[0, 0]], { aboost: ALL6 });
add("cs-four6-full", M(KOM, AB("방탄"), [CS]), [[0, 0]], { aboost: { atk: 6, def: 6, spa: 6, spd: 6, spe: 5 } });
add("cs-atk6-full", M(KOM, AB("방탄"), [CS]), [[0, 0]], { aboost: { atk: 6 } });
// 심술꾸러기 소울비트(학습 0종 — 반전 후 판정 확인용): 모두 −6이면 실패, 모두 +6이면 성공(−1씩)
add("cs-contrary-allm6", M(MAL, AB("심술꾸러기"), [CS]), [[0, 0]], { aboost: { atk: -6, def: -6, spa: -6, spd: -6, spe: -6 } });
add("cs-contrary-all6", M(MAL, AB("심술꾸러기"), [CS]), [[0, 0]], { aboost: ALL6 });
// ── G. 소울비트 비용 비율(SD 33/100 vs 엔진 0.3333) — 최대 HP를 직접 덮어 경계 확인
for (const mx of [150, 154, 167, 182, 183]) for (const hp of [mx, Math.floor((mx * 33) / 100), Math.floor((mx * 33) / 100) + 1, Math.floor(mx * 0.3333), Math.floor(mx * 0.3333) + 1])
  if (!S.some((s) => s.id === `cs-max${mx}-hp${hp}`)) add(`cs-max${mx}-hp${hp}`, M(KOM, AB("방탄"), [CS]), [[0, 0]], { amaxAbs: mx, ahpAbs: hp });

module.exports = { S };
