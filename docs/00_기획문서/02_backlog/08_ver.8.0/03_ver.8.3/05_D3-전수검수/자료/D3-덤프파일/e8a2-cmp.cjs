// E8-a ② 능력치·데미지 배율 대조 도구 (2026-11-29). 경로는 이 PC 임시 폴더 기준이라 실행 시 바꾼다. 사용법은 영역 문서 §16 참고.
const s=require('./sd-out.json'),e=require('./en-out.json');
let diff=0;const rows=[];
for(const k in s){const a=s[k],b=e[k]||{};const same=(a.sA||'')===(b.sA||'')&&(a.sD||'')===(b.sD||'')&&a.hpA===b.hpA&&a.dmg===b.dmg&&a.fa===b.fa&&a.fd===b.fd;if(!same)diff++;rows.push(`${same?'  ':'≠ '}${k.padEnd(26)} SD ${String(a.dmg??a.err).padStart(4)} | EN ${String(b.dmg??b.err).padStart(4)}  (atk ${a.atk}/${b.atk}, hpA SD ${a.hpA} EN ${b.hpA} st SD ${a.sA||'-'}/${a.sD||'-'} EN ${b.sA||'-'}/${b.sD||'-'} KO a/d SD ${a.fa}/${a.fd} EN ${b.fa}/${b.fd})`);}
console.log(rows.join('\n'));console.log('차이',diff,'/',rows.length);
