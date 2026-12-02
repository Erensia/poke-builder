// fix-85 검수 오프라인 전수: SD 식 vs 엔진 현행 vs 설계안(정수 경로·분수 경로)
const sd = (h, m) => { const r = Math.max(Math.floor(h * 48 / m), 1); return r < 2 ? 200 : r < 5 ? 150 : r < 10 ? 100 : r < 17 ? 80 : r < 33 ? 40 : 20; };
const cur = (h, m) => { const p = (h / m) * 100; return p > 70 ? 20 : p > 35 ? 40 : p > 20 ? 80 : p > 10 ? 100 : p > 4 ? 150 : 200; };
const neu = (eps) => (h, m) => { const r = Math.max(Math.floor((h * 48) / m + eps), 1); return r < 2 ? 200 : r < 5 ? 150 : r < 10 ? 100 : r < 17 ? 80 : r < 33 ? 40 : 20; };
const tbl = (lo, hi) => {
  const o = { n: 0, cur: 0, newInt: 0, fracNoEps: 0, fracEps: 0, fracNoEpsEx: [], intEpsEx: [] };
  for (let m = lo; m <= hi; m++) for (let h = 1; h <= m; h++) {
    o.n++; const s = sd(h, m);
    if (cur(h, m) !== s) o.cur++;
    if (neu(1e-9)(h, m) !== s) { o.newInt++; if (o.intEpsEx.length < 5) o.intEpsEx.push([h, m]); }
    if (neu(0)(h / m, 1) !== s) { o.fracNoEps++; if (o.fracNoEpsEx.length < 8) o.fracNoEpsEx.push([h, m]); }
    if (neu(1e-9)(h / m, 1) !== s) o.fracEps++;
  }
  return o;
};
console.log("maxHp 100~400", JSON.stringify(tbl(100, 400)));
console.log("maxHp 1~1000", JSON.stringify(tbl(1, 1000)));
// 매치업 페이지 슬라이더(정수 %): p/100 → 기대값은 'HP p%'의 SD 식 = sd(p,100)
let pg = []; for (let p = 1; p <= 100; p++) { const f = p / 100; if (neu(1e-9)(f, 1) !== sd(p, 100) || neu(0)(f, 1) !== sd(p, 100)) pg.push(p); } console.log("slider 1~100 mismatch", pg);
// 경계 분수 k/48 직접(⑤)
for (const k of [1, 2, 4, 5, 9, 10, 16, 17, 32, 33]) { const f = k / 48; console.log("k/48", k, "f*48=", f * 48, "noEps", neu(0)(f, 1), "eps", neu(1e-9)(f, 1), "sd", sd(k, 48)); }
// 현행 대비 위력 차이 분포(100~400)
const diff = {}; for (let m = 100; m <= 400; m++) for (let h = 1; h <= m; h++) { const a = cur(h, m), b = sd(h, m); if (a !== b) { const k = a + "→" + b; diff[k] = (diff[k] || 0) + 1; } } console.log("current→SD", diff);
// 1e-9 여유: 정수 경로에서 경계 아래 가장 가까운 값까지의 거리(최대 HP ≤ 1000)
let minGap = 1; for (let m = 1; m <= 1000; m++) for (let h = 1; h <= m; h++) { const x = h * 48 / m, g = Math.ceil(x) - x; if (g > 0 && g < minGap) minGap = g; } console.log("정수 경로 최소 비정수 간격", minGap);
// 이 게임 실제 최대 HP 범위에서 HP 1 차이가 몇 개인지: 183 기준 다른 값 목록
const at = (m) => { const r = []; for (let h = 1; h <= m; h++) if (cur(h, m) !== sd(h, m)) r.push(h + ":" + cur(h, m) + "→" + sd(h, m)); return r; };
for (const m of [100, 183, 235, 400]) console.log(m, at(m).join(" "));
