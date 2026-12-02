// fix-86 검수: 하드프레스 위력 오프라인 전수 대조 (최대 HP 100~400, 현재 HP 1~최대)
const sd = (hp, max) => Math.floor(Math.floor((100 * (100 * Math.floor(hp * 4096 / max)) + 2048 - 1) / 4096) / 100) || 1;
const neu = (base, hp, max) => { if (max <= 0) return 1; const q = Math.floor((hp * 4096) / max); return Math.floor(Math.floor((base * (base * q) + 2047) / 4096) / base) || 1; };
const cur = (base, hp, max) => max <= 0 ? 1 : Math.max(1, Math.floor((base * hp) / max));
const ev = (base, hp, max) => Math.max(1, Math.floor(base * (max > 0 ? hp / max : 1))); // matchupEvaluator 현행(분수 입력)
let n = 0, dCur = 0, low = 0, high = 0, dNew = 0, dEv = 0, evVsCur = 0, evLow = 0, evHigh = 0, fullBad = 0;
const ex = { high: [], evcur: [] };
for (let max = 100; max <= 400; max++) for (let hp = 1; hp <= max; hp++) {
  n++; const s = sd(hp, max), c = cur(100, hp, max), e = ev(100, hp, max), m = neu(100, hp, max);
  if (m !== s) dNew++;
  if (c !== s) { dCur++; if (s < c) low++; else { high++; ex.high.push(`${hp}/${max} SD ${s} EN ${c}`); } }
  if (e !== s) { dEv++; if (s < e) evLow++; else evHigh++; }
  if (e !== c) { evVsCur++; if (ex.evcur.length < 8) ex.evcur.push(`${hp}/${max} ev ${e} en ${c} sd ${s}`); }
  if (hp === max && s !== 100) fullBad++;
}
console.log({ n, newVsSd: dNew, curVsSd: dCur, pct: (100 * dCur / n).toFixed(2), sdLower: low, sdHigher: high, evVsSd: dEv, evLow, evHigh, evVsCur, fullBad });
console.log("SD>EN:", ex.high.join(" | "));
console.log("ev≠en 예:", ex.evcur.join(" | "));
for (const [hp, max] of [[141, 235], [94, 235], [188, 235], [118, 235], [235, 235], [1, 235]]) console.log(`${hp}/${max}: SD ${sd(hp, max)} 현행 ${cur(100, hp, max)} 신식 ${neu(100, hp, max)} 평가기 ${ev(100, hp, max)}`);
// 최대 HP 235 홀수 HP 중 어긋남, 짝수 포함
const odd = [], all = [];
for (let hp = 1; hp <= 235; hp++) if (sd(hp, 235) !== cur(100, hp, 235)) { all.push(hp); if (hp % 2) odd.push(hp); }
console.log("max235 어긋남 전체:", all.join(","), "홀수:", odd.join(","));
// 시험 ④ 최대 HP 별 차이 수
for (const max of [100, 183, 235, 300, 400]) { let d = 0; for (let hp = 1; hp <= max; hp++) if (sd(hp, max) !== cur(100, hp, max)) d++; console.log(`max ${max}: 현행 차이 ${d}`); }
// 위력별 분포(어긋나는 SD 값)
const byPct = {}; for (let max = 100; max <= 400; max++) for (let hp = 1; hp <= max; hp++) { const s = sd(hp, max), c = cur(100, hp, max); if (s !== c) byPct[c] = (byPct[c] || 0) + 1; }
console.log("어긋남이 나는 현행 위력값 분포:", JSON.stringify(byPct));
// 어긋남 중 100×HP/최대 HP가 정수(딱 떨어짐)인 것의 비율
{ let exact = 0, inexact = 0, ex = [];
  for (let max = 100; max <= 400; max++) for (let hp = 1; hp <= max; hp++) { if (sd(hp, max) === cur(100, hp, max)) continue; if ((100 * hp) % max === 0) exact++; else { inexact++; if (ex.length < 5) ex.push(`${hp}/${max}=${(100 * hp / max).toFixed(3)}% SD ${sd(hp, max)} EN ${cur(100, hp, max)}`); } }
  console.log({ exact, inexact }, ex.join(" | ")); }
// 정수 곱 상한
console.log("max product", 100 * 100 * 4096 + 2047, "< 2^53");
