// fix-94 추가 검수 — regress 변경 판 원인 분류. 시드별 trace 폴더 dump-base/·dump-p1/ 가 있는 작업 폴더에서 node 로 실행
// node classify.cjs <base 덤프> <patch 덤프> : 판마다 첫 차이를 원인으로 분류
const fs = require('fs'), path = require('path');
const [A, B] = process.argv.slice(2);
const J = JSON.stringify, cats = {};
const strip = (a) => { const o = { ...a }; for (const k of ['move', 'actor', 'actorPokemonId', 'defenderPokemonId']) delete o[k]; return o; };
for (const f of fs.readdirSync(B)) {
  const a = JSON.parse(fs.readFileSync(path.join(A, f))), b = JSON.parse(fs.readFileSync(path.join(B, f)));
  let cat = 'uiLog 같음(trace만)', info = '';
  for (let i = 0; i < Math.max(a.uiLog.length, b.uiLog.length); i++) {
    const x = a.uiLog[i], y = b.uiLog[i];
    if (J(x) === J(y)) continue;
    const xa = x?.actions ?? [], ya = y?.actions ?? [];
    let j = 0; while (j < Math.max(xa.length, ya.length) && J(xa[j]) === J(ya[j])) j++;
    if (j >= Math.max(xa.length, ya.length)) { const keys = Object.keys({ ...x, ...y }).filter((k) => J(x?.[k]) !== J(y?.[k])); cat = '행동 밖:' + keys.join(','); info = J(keys.map((k) => [x?.[k], y?.[k]])).slice(0, 300); break; }
    const p = strip(xa[j] ?? {}), q = strip(ya[j] ?? {});
    const keys = Object.keys({ ...p, ...q }).filter((k) => J(p[k]) !== J(q[k])).sort();
    const m = (ya[j] ?? xa[j]).move;
    const ct = m.counters || m.countersAllCategories;
    const endured = (r) => r && (r.enduredItemName || r.enduredAbilityName || r.enduredProtectMoveName);
    const prevEnd = ya.slice(0, j + 1).some(endured);
    cat = ct ? `반격 [${keys.join(',')}]` : `반격아님${endured(ya[j]) ? '(이 타 버팀)' : prevEnd ? '(앞 행동 버팀)' : ''} [${keys.join(',')}]`;
    info = `T${i + 1} ${m.name} ${J(keys.map((k) => [k, p[k], q[k]])).slice(0, 260)}`;
    break;
  }
  (cats[cat] ||= []).push([+f.replace('.json', ''), info]);
}
for (const [c, l] of Object.entries(cats).sort((a, b) => b[1].length - a[1].length)) { console.log(l.length, c, '| 시드', l.map((x) => x[0]).sort((a, b) => a - b).slice(0, 8).join(',')); console.log('     ', l[0][0], l[0][1]); }
