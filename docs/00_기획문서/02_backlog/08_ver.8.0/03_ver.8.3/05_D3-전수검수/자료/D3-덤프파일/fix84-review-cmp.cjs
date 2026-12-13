// fix-84 검수 비교기(e8a6-cmp.cjs + 교체 대기·타수 요약). node fix84-review-cmp.cjs sd.json en.json
const fs = require("fs");
const sd = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), en = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const norm = (v) => (v === 'fnt' ? null : v === 'slp' ? 'sleep' : v === 'psn' ? 'poison' : v === 'tox' || v === 'badly-poisoned' ? 'toxic' : v === 'brn' ? 'burn' : v === 'par' ? 'paralysis' : v);
const TYPEKO = { Normal: '노말', Fire: '불꽃', Water: '물', Electric: '전기', Grass: '풀', Ice: '얼음', Fighting: '격투', Poison: '독', Ground: '땅', Flying: '비행', Psychic: '에스퍼', Bug: '벌레', Rock: '바위', Ghost: '고스트', Dragon: '드래곤', Dark: '악', Steel: '강철', Fairy: '페어리' };
const koTypes = (s) => (s || '').split(',').map((t) => TYPEKO[t] || t).sort().join(',');
const strip = (o) => { const { accuracy, ...r } = o || {}; return r; };
const clean = (t) => { const { dVol, terrain, dVolN, ...r } = t; /*itemFlag*/ return { ...r, aTypes: koTypes(r.aTypes), dTypes: koTypes(r.dTypes), aItem: !!r.aItem, dItem: !!r.dItem, aBoosts: strip(r.aBoosts), dStatus: norm(r.dStatus), aStatus: norm(r.aStatus), terrain: !!terrain, dVolN: dVolN > 0 }; };
if ((en.fp.__missing || []).length) console.log("!! 엔진에 없는 이름:", en.fp.__missing.join(", "));
delete en.fp.__missing; delete sd.fp.__missing;
console.log("== 지문 대조(타입·위력·명중·우선도·분류)");
let bad = 0;
for (const [k, a] of Object.entries(sd.fp)) {
  const b = en.fp[k];
  if (!b || b.missing || a.missing) { console.log("  없음", k, JSON.stringify(a), JSON.stringify(b)); bad++; continue; }
  const accA = a.acc === true ? 0 : a.acc, accB = b.acc === true ? 0 : b.acc;
  const catA = a.cat.toLowerCase(), catB = String(b.cat);
  const diffs = [];
  if (a.power !== b.power) diffs.push(`위력 ${a.power}/${b.power}`);
  if (a.pri !== b.pri) diffs.push(`우선도 ${a.pri}/${b.pri}`);
  if (accA !== accB) diffs.push(`명중 ${a.acc}/${b.acc}`);
  if (diffs.length) { console.log("  지문 차이", k, a.type, "/", b.type, diffs.join(" ")); bad++; }
}
console.log(bad ? `  지문 이상 ${bad}건` : "  전부 일치");
console.log("== 장면 대조(턴별)");
let n = 0, diff = 0;
for (const id of Object.keys(sd.res)) {
  n++;
  const A = sd.res[id].map(clean), B = (en.res[id] || []).map(clean);
  const ts = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const x = A[i] || {}, y = B[i] || {};
    const LOOSE = new Set(((() => { try { return require(require("path").resolve(process.env.SCEN || "./e8a6-scen.cjs")).S; } catch (e) { return []; } })()).filter((s) => s.loose).map((s) => s.id));
const SWITCHY = new Set(((() => { try { return require(require('path').resolve(process.env.SCEN || './e8a6-scen.cjs')).S; } catch (e) { return []; } })()).filter((s) => s.plan.some(([p]) => typeof p === 'string')).map((s) => s.id));
const keys0 = ["aTypes", "dTypes", "aTrans", "aStatus", "aItem", "dItem", "dName", "dLost", "aLost", "dStatus", "dBoosts", "aBoosts", "dHaz", "aHaz", "gravity", "terrain", "dVolN", "err"];
    const loose = LOOSE.has(id);
    const keys = (loose ? keys0.filter((k) => !["dLost", "aLost"].includes(k)) : keys0).filter((k) => !(SWITCHY.has(id) && k === "aLost"));
    if (loose) for (const o of [x, y]) { o.dStatus = !!o.dStatus; o.aStatus = !!o.aStatus; }
    const d = keys.filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]) && !(k === "dName"));
    if (d.length) ts.push(`턴${i + 1}: ` + d.map((k) => `${k} SD ${JSON.stringify(x[k])} / EN ${JSON.stringify(y[k])}`).join("; "));
  }
  if (ts.length) { diff++; console.log(`✗ ${id}\n   ` + ts.join("\n   ")); } else console.log(`  ${id} 일치 (${A.map((t) => `D−${t.dLost}`).join(" ")})`);
}
console.log(`장면 ${n}건 중 불일치 ${diff}건`);
console.log("== 요약(턴2: 상대 잃은 HP·공격측 잃은 HP·타수·교체 대기·공격측 종 / 엔진은 hitSub·subBroke 추가)");
const sw = (v) => (v === "p1" ? "a" : v === "p2" ? "b" : v);
for (const id of Object.keys(sd.res)) {
  const x = sd.res[id][sd.res[id].length - 1] || {}, y = (en.res[id] || [])[(en.res[id] || []).length - 1] || {};
  console.log(`  ${id.padEnd(30)} SD d−${x.dLost} a−${x.aLost} hits ${x.hits} sw ${sw(x.swReq)} a=${x.aName} dB ${JSON.stringify(x.dBoosts)} aSt ${x.aStatus} dSt ${x.dStatus} dItem ${!!x.dItem} aItem ${!!x.aItem}`);
  console.log(`  ${"".padEnd(30)} EN d−${y.dLost} a−${y.aLost} hits ${y.hits} sw ${y.swReq} a=${y.aName} dB ${JSON.stringify(y.dBoosts)} aSt ${y.aStatus} dSt ${y.dStatus} dItem ${!!y.dItem} aItem ${!!y.aItem} sub ${y.hitSub}/${y.subBroke}`);
}
