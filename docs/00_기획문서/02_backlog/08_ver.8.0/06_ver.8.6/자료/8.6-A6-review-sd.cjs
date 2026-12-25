// node 8.6-A6-review-sd.cjs <pokemon-showdown 빌드> scenes.json out.json
const path=require('path'),fs=require('fs');const R=path.resolve(process.argv[2]);const {Battle,Dex}=require(R+'/dist/sim');
if(!Dex.formats.get('gen9championsbssregmd').exists)throw Error('format');
const D=Dex.mod('champions');
const inv=(f,k,dt)=>{const t=require(R+'/dist/data/text/ko/'+f+'.js')[k];const o={};for(const id in t){const n=t[id]?.name;const x=dt(id);if(n&&x.exists&&(!o[n]||D[f].get(o[n]).isNonstandard))o[n]=x.id;}return o;};
const MV=inv('moves','MovesText',i=>D.moves.get(i)),AB=inv('abilities','AbilitiesText',i=>D.abilities.get(i)),IT=inv('items','ItemsText',i=>D.items.get(i));
Object.assign(MV,{베껴그리기:'doodle',깨트리기:'brickbreak',탐내기:'covet'});
const SP=require('./8.6-A6-review-species.json');const g=(m,n,w)=>{if(!m[n])throw Error(w+' '+n);return m[n]};
const S=JSON.parse(fs.readFileSync(process.argv[3]));const out={};
for(const s of S){try{
 const ms=k=>[...new Set(s.t.map(t=>t[k]).filter(m=>m!=='교체'))];
 const mk=(o,moves)=>({species:g(SP,o.sp,'종'),ability:g(AB,o.ab,'특성'),item:o.it?(o.sdit??g(IT,o.it,'도구')):'',moves:(moves.length?moves:['광합성']).map(m=>g(MV,m,'기술')),gender:o.g??'',level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});let r=s.r??0.5;
 b.randomChance=(x,y)=>r<x/y;b.random=(m,k)=>m===undefined?r:k===undefined?Math.floor(r*m):m+Math.floor(r*(k-m));b.sample=a=>a[Math.floor(r*a.length)];b.randomizer=d=>b.trunc(b.trunc(d*(85+Math.floor(r*16)))/100);b.prng.random=b.random;b.prng.randomChance=b.randomChance;b.prng.sample=b.sample;
 b.setPlayer('p1',{name:'A',team:s.a.map(o=>mk(o,ms('a')))});b.setPlayer('p2',{name:'B',team:s.b.map(o=>mk(o,ms('b')))});
 if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 const A=()=>b.p1.active[0],B=()=>b.p2.active[0];const res=[];const id=p=>s[p.side.n?'b':'a'].findIndex(o=>D.species.get(g(SP,o.sp)).baseSpecies===D.species.get(p.set.species).baseSpecies);
 const sn=p=>({sp:id(p),bo:['atk','def','spa','spd','spe','accuracy','evasion'].map(k=>p.boosts[k]).join(),ab:p.ability,it:p.item?1:0,hp:p.hp});
 if(!s.t.length)res.push({a:sn(A()),b:sn(B())});
 for(const t of s.t){r=t.r??s.r??0.5;
  for(const [p,k] of [[A(),'a'],[B(),'b']]){if(t[k+'hp'])p.hp=t[k+'hp'];if(t[k+'st'])p.setStatus(t[k+'st'],p,null,true);}
  if(t.bo)for(const k of ['a','b'])for(const x in t.bo[k]??{})(k==='a'?A():B()).boosts[x]=t.bo[k][x];
  const ch=(p,m,k)=>{if(!(m==='교체'?p.choose('switch 2'):p.choose('move '+g(MV,m,'기술')+(t[k+'mega']?' mega':'')))) {const e=p.choice.error;p.autoChoose();(res.err??=[]).push(e)}};
  ch(b.p1,t.a,'a');ch(b.p2,t.b,'b');b.commitChoices();
  let n=0;while(!b.ended&&b.requestState==='switch'&&n++<3&&[b.p1,b.p2].some(p=>p.activeRequest?.forceSwitch)&&[b.p1,b.p2].some(p=>p.activeRequest?.forceSwitch&&!p.active[0].fainted)){for(const p of [b.p1,b.p2])if(p.activeRequest?.forceSwitch)p.choose('switch 2');b.commitChoices();}
  res.push({a:sn(A()),b:sn(B())});if(b.ended||b.requestState!=='move')break;
 }
 out[s.n]=res.err?{err:res.err[0]}:res;if(process.env.LOG)console.log(s.n,b.log.slice(b.log.indexOf('|start')).filter(l=>/^\|(move|-|cant|turn|drag|switch|faint)/.test(l)).join('\n  '));
}catch(e){out[s.n]={err:e.message}}}
fs.writeFileSync(process.argv[4],JSON.stringify(out));fs.writeFileSync('ab.json',JSON.stringify(AB));
const er=Object.values(out).filter(x=>x.err).map(x=>x.err);console.log('SD',S.length,'오류',er.length,[...new Set(er)].slice(0,40).join(' / '));
