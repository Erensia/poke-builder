// fix-70 검수 엔진 대조(일회용) — pb 루트에서: node <이 파일> <sd.json>
// CUR = 엔진 현행 배선(hitResolution과 같은 조립), DES = 설계서 §3안, FIX = DES + 부자유친 둘째 타를 기본 피해(+2 뒤) ×0.25로
import { createServer } from "vite";
import fs from "node:fs";
const sdRows = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const F = await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const AM = await server.ssrLoadModule("/src/lib/abilityModifiers.ts");
  const IE = await server.ssrLoadModule("/src/lib/itemEffects.ts");
  const { integerHitDamage, modify4096, chain4096 } = F;
  const tr = Math.trunc, fl = (x) => Math.floor(x + 1e-9);
  // integerHitDamage 복제 + 부자유친 기본 피해 배율(bond) — Showdown modifyDamage 순서
  const hitWithBond = (p, power, def, roll, bond) => {
    const bp = Math.max(1, modify4096(power, p.baseMultiplier, "power"));
    const D = Math.max(1, modify4096(def, p.bulkMultiplier));
    let d = fl(fl((22 * bp * fl(p.attackTerm)) / D) / 50) + 2;
    if (bond !== 1) d = modify4096(d, bond);
    d = fl((d * roll * 100) / 100);
    if (p.stabMultiplier !== 1) d = modify4096(d, p.stabMultiplier);
    d = fl(d * p.typeEffectiveness);
    if (p.finalMultiplier !== 1) d = modify4096(d, p.finalMultiplier, "final");
    return Math.max(1, d);
  };
  const ATK_SHARE = new Set(["두꺼운지방", "수포", "내열", "정화의소금"]);
  const C = {
    "thickfat-spa": { aa: "먹보", da: "두꺼운지방", mv: "화염방사" },
    "thickfat-atk-ice": { aa: "먹보", da: "두꺼운지방", mv: "냉동펀치" },
    heatproof: { aa: "먹보", da: "내열", mv: "불꽃펀치" },
    "waterbubble-def": { aa: "먹보", da: "수포", mv: "화염방사" },
    purifyingsalt: { aa: "먹보", da: "정화의소금", mv: "섀도볼" },
    "blaze+thickfat": { aa: "맹화", da: "두꺼운지방", mv: "화염방사", hp: 1 / 3 - 0.01 },
    "blaze-only": { aa: "맹화", da: "먹보", mv: "화염방사", hp: 1 / 3 - 0.01 },
    dryskin: { aa: "먹보", da: "건조피부", mv: "화염방사" },
    "dryskin+charcoal": { aa: "먹보", da: "건조피부", mv: "화염방사", item: "목탄" },
    "waterbubble-atk": { aa: "수포", da: "먹보", mv: "파도타기" },
    "waterbubble-atk+mysticwater": { aa: "수포", da: "먹보", mv: "파도타기", item: "신비의물방울" },
    "furcoat-phys": { aa: "먹보", da: "퍼코트", mv: "누르기", stab: 1.5 },
    "furcoat-psyshock": { aa: "먹보", da: "퍼코트", mv: "사이코쇼크" },
    "marvelscale-psyshock": { aa: "먹보", da: "이상한비늘", mv: "사이코쇼크", status: true },
    "grasspelt-psyshock": { aa: "먹보", da: "풀모피", mv: "사이코쇼크", field: "그래스필드" },
    multiscale: { aa: "먹보", da: "멀티스케일", mv: "누르기", stab: 1.5 },
    auraguard: { aa: "먹보", da: "파동의방호", mv: "누르기", stab: 1.5 },
    "fluffy-firepunch": { aa: "먹보", da: "복슬복슬", mv: "불꽃펀치" },
    punkrock: { aa: "먹보", da: "펑크록", mv: "하이퍼보이스", stab: 1.5 },
    "pbond-hit1": { aa: "부자유친", da: "먹보", mv: "누르기", stab: 1.5 },
    "pbond-hit2": { aa: "부자유친", da: "먹보", mv: "누르기", stab: 1.5, hit2: true },
    "pbond-hit2-tech": { aa: "테크니션", da: "먹보", mv: "속이기", stab: 1.5, hit2: true },
  };
  const variants = (id, a, d, roll) => {
    const c = C[id];
    const move = data.getMove(c.mv);
    const A = data.getAbility(c.aa), Dab = data.getAbility(c.da);
    const off = AM.resolveAbilityOffense(A, move, undefined, c.hp ?? 1);
    const df = AM.resolveAbilityDefense(Dab, move, true, !!c.status, c.field);
    const item = c.item ? IE.getItemBasePowerMultiplier(data.getItem(c.item), move) : 1;
    const base = { defenseKey: "def", defenseRankMultiplier: 1, weatherMultiplier: 1, critMultiplier: 1, stabMultiplier: c.stab ?? 1, typeEffectiveness: 1 };
    // 현행
    const cur = { ...base, attackTerm: a * off.statMultiplier, baseMultiplier: chain4096("power", off.multiplier / off.statMultiplier, item), bulkMultiplier: df.multiplier / df.finalMultiplier, finalMultiplier: chain4096("final", 1 / df.finalMultiplier) };
    // 설계서안
    const atkShare = ATK_SHARE.has(c.da) ? df.multiplier : 1;
    const powShare = c.da === "건조피부" ? df.multiplier : 1;
    const statOff = off.statMultiplier * (c.aa === "수포" ? off.multiplier : 1);
    const des = { ...base, attackTerm: modify4096(a, chain4096("other", statOff, 1 / atkShare)), baseMultiplier: chain4096("power", off.multiplier / statOff, item, 1 / powShare), bulkMultiplier: df.multiplier / df.finalMultiplier / atkShare / powShare, finalMultiplier: chain4096("final", 1 / df.finalMultiplier) };
    const r = roll / 100;
    if (!c.hit2) { const x = integerHitDamage(cur, move.power, d, r), y = integerHitDamage(des, move.power, d, r); return { cur: x, des: y, fix: y }; }
    const P = move.power;
    return {
      cur: integerHitDamage(cur, Math.round(P * 0.25), d, r),                                   // 현행: 위력 Math.round(P/4)
      des: integerHitDamage({ ...des, baseMultiplier: chain4096("power", off.multiplier / statOff, item, 0.25) }, P, d, r), // 설계서 §3-4: 위력 체인에 ×0.25
      fix: hitWithBond(des, P, d, r, 0.25),                                                     // Showdown modifyDamage
    };
  };
  const agg = {};
  for (const row of sdRows) {
    const v = variants(row.id, row.a, row.d, row.roll);
    const g = (agg[row.id] ??= { 경우: 0, 현행불일치: 0, 현행최대: 0, 설계불일치: 0, 설계최대: 0, 수정불일치: 0, 예: "" });
    g.경우++;
    for (const [k, n, m] of [["cur", "현행불일치", "현행최대"], ["des", "설계불일치", "설계최대"], ["fix", "수정불일치", null]]) {
      if (v[k] !== row.sd) { g[n]++; if (m) g[m] = Math.max(g[m], Math.abs(v[k] - row.sd)); if (k === "des" && !g.예) g.예 = `a${row.a} d${row.d} r${row.roll}: SD ${row.sd} / 현행 ${v.cur} / 설계 ${v.des}`; }
    }
  }
  console.table(agg);
} finally { await server.close(); }
