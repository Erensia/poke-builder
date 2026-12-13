// fix-70 사전 측정: 엔진의 방어 배율 모델(integerHitDamage 배선) vs Showdown 단계 모델. 스탯·위력·난수 전수 비교.
import { createServer } from "vite";
const root = "E:/05_poke-builder";
const server = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const F = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const { integerHitDamage: eng, modify4096, chain4096 } = F;
  const tr = Math.trunc;
  const rnds = [85, 90, 93, 100];
  const base = (over = {}) => ({ attackTerm: 0, defenseKey: "def", defenseRankMultiplier: 1, baseMultiplier: 1, bulkMultiplier: 1, weatherMultiplier: 1, critMultiplier: 1, stabMultiplier: 1, typeEffectiveness: 1, finalMultiplier: 1, ...over });
  // Showdown 참조: atk·def는 이미 정수, 위력은 modify. 기본 공식 + 난수 + 최종은 엔진과 같은 순서(이 비교는 변경 단계만 본다)
  const sd = ({ atk, def, power, roll, srcAtk = 1, srcBP = 1 }) => {
    const A = srcAtk === 1 ? atk : modify4096(atk, srcAtk);
    const BP = srcBP === 1 ? power : modify4096(power, srcBP, "power");
    let d = tr(tr((22 * BP * A) / Math.max(1, def)) / 50) + 2;
    d = tr((d * roll) / 100);
    return Math.max(1, d);
  };
  const rows = [];
  const run = (name, srcAtk, srcBP, engOpts) => {
    let n = 0, diff = 0, maxd = 0;
    for (let atk = 20; atk <= 400; atk += 1) for (const def of [60, 77, 100, 131, 150, 201, 255]) for (const power of [40, 60, 75, 90, 100, 120]) for (const roll of rnds) {
      const e = eng(base({ attackTerm: atk, ...engOpts }), power, def, roll / 100);
      const s = sd({ atk, def, power, roll, srcAtk, srcBP });
      n++; if (e !== s) { diff++; maxd = Math.max(maxd, Math.abs(e - s)); }
    }
    rows.push({ name, 경우: n, 불일치: diff, "비율%": +(diff / n * 100).toFixed(2), 최대차: maxd });
  };
  run("공격 스탯 ×0.5 vs 엔진 방어 ×2 (두꺼운지방·수포·내열·정화의소금)", 0.5, 1, { bulkMultiplier: 2 });
  run("위력 ×1.25 vs 엔진 방어 ×0.8 (건조피부)", 1, 1.25, { bulkMultiplier: 0.8 });
  // 방어 스탯 단계 특성(1.5·2): 엔진 bulk == Showdown ModifyDef — 같은 modify4096 경로
  for (const [name, m] of [["방어 스탯 ×1.5 (이상한비늘·풀모피)", 1.5], ["방어 스탯 ×2 (퍼코트)", 2]]) {
    let n = 0, diff = 0;
    for (let atk = 20; atk <= 400; atk += 7) for (const def of [60, 77, 100, 131, 150, 201, 255]) for (const power of [40, 75, 120]) for (const roll of rnds) {
      const e = eng(base({ attackTerm: atk, bulkMultiplier: m }), power, def, roll / 100);
      const D = modify4096(def, m);
      let d = tr(tr((22 * power * atk) / Math.max(1, D)) / 50) + 2; d = tr((d * roll) / 100);
      n++; if (e !== Math.max(1, d)) diff++;
    }
    rows.push({ name, 경우: n, 불일치: diff, "비율%": +(diff / n * 100).toFixed(2), 최대차: 0 });
  }
  console.table(rows);
} finally { await server.close(); }
