// fix-102 검수 — SD champions 우격다짐 대상(secondaries || hasSheerForceBoost) vs 엔진 추론(설계 전 hasSheerForceSecondaryEffect). node fix102-review-sdcmp.cjs <저장소>
const fs=require('fs'), path=require('path');
const ROOT=process.argv[2];
const {Dex}=require(process.env.SD + '/dist/sim');
const d=Dex.mod('champions');
const rows=f=>fs.readFileSync(f,'utf8').trim().split('\n').slice(1).map(l=>l.split(','));
const idToIdent=Object.fromEntries(rows('/tmp/papi/moves.csv').map(r=>[r[0],r[1]]));
const ko=new Map(); for(const r of rows('/tmp/papi/move_names.csv')) if(r[1]==='3') ko.set(r[2].replace(/\s/g,''), idToIdent[r[0]]);
const m=require(ROOT+'/src/data/moves.json'); const arr=Array.isArray(m)?m:Object.values(m);
const eng=(x)=>{ if(x.power===null && x.fixedDamage===undefined) return false;
 if(x.inflictsStatus?.length) return true; if(x.inflictsVolatile?.some(v=>v.target==='opponent')) return true;
 if(x.statChanges?.some(s=>s.target==='opponent')) return true; if(x.statChanges?.some(s=>s.target==='self'&&(s.delta??0)>0)) return true;
 return !!(x.setsSaltCure||x.setsSyrupCoat); };
const miss=[], diff=[], extra={selfDel:[],boost:[],mapped:0};
for(const x of arr){ const ident=ko.get(x.name.replace(/\s/g,'')); const s=ident&&d.moves.get(ident.replace(/-/g,''));
 if(!s||!s.exists){miss.push(x.name);continue;} extra.mapped++;
 const sdv=!!(s.secondaries||s.hasSheerForce||s.hasSheerForceBoost);
 if(s.hasSheerForce||s.hasSheerForceBoost) extra.boost.push([x.name,s.id,s.hasSheerForce,s.hasSheerForceBoost]);
 if(s.secondaries && s.self) extra.selfDel.push([x.name,s.id,JSON.stringify(s.self), x.category]);
 if(sdv!==eng(x)) diff.push([x.name,s.id,'sd='+sdv,'eng='+eng(x), x.category, x.power]);
}
console.log('total',arr.length,'mapped',extra.mapped,'miss',miss.join(' '));
console.log('diff',diff); console.log('static flags',extra.boost); console.log('secondaries+self',extra.selfDel);
module.exports={ko,arr,d};
