// node 8.6-A10-review-sd.cjs <pokemon-showdown bbd68c4f 빌드> scenes.json sd.json
const path=require('path'),fs=require('fs');const R=path.resolve(process.argv[2]);const {Battle,Dex}=require(R+'/dist/sim');
const D=Dex.mod('champions');if(!Dex.formats.get('gen9championsbssregmd').exists)throw Error('format');
const inv=(f,dt)=>{const t=Object.values(require(R+'/dist/data/text/ko/'+f+'.js'))[0];const o={};for(const id in t){const n=t[id]?.name;const x=dt(id);if(n&&x.exists&&(!o[n]||dt(o[n]).isNonstandard))o[n]=x.id;}return o;};
const MV=inv('moves',i=>D.moves.get(i)),AB=inv('abilities',i=>D.abilities.get(i)),IT=inv('items',i=>D.items.get(i)),SP=inv('pokedex',i=>D.species.get(i));
Object.assign(SP,{히스이윈디:'arcaninehisui',히스이블레이범:'typhlosionhisui'});
const g=(m,n,w)=>{if(!m[n])throw Error(w+' '+n);return m[n]};
const K={Normal:'노말',Fire:'불꽃',Water:'물',Grass:'풀',Electric:'전기',Ice:'얼음',Fighting:'격투',Poison:'독',Ground:'땅',Flying:'비행',Psychic:'에스퍼',Bug:'벌레',Rock:'바위',Ghost:'고스트',Dragon:'드래곤',Dark:'악',Steel:'강철',Fairy:'페어리'};
const RK=Object.fromEntries(Object.entries(MV).map(([a,b])=>[b,a]));
const S=JSON.parse(fs.readFileSync(process.argv[3]));const out={};
for(const s of S){try{
 const mk=o=>({species:g(SP,o.sp,'종'),ability:g(AB,o.ab,'특성'),item:o.it?g(IT,o.it,'도구'):'',moves:o.mv.map(m=>g(MV,m,'기술')),gender:D.species.get(g(SP,o.sp,'종')).gender||(o.gd==='F'?'F':'M'),level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});let r=s.r??0.5;
 b.randomChance=(x,y)=>r<x/y;b.random=(m,k)=>m===undefined?r:k===undefined?Math.floor(r*m):m+Math.floor(r*(k-m));b.sample=a=>a[Math.floor(r*a.length)];b.randomizer=d=>b.trunc(b.trunc(d*(85+Math.floor(r*16)))/100);b.prng.random=b.random;b.prng.randomChance=b.randomChance;b.prng.sample=b.sample;
 b.setPlayer('p1',{name:'A',team:s.a.map(mk)});b.setPlayer('p2',{name:'B',team:s.b.map(mk)});
 if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 const P=[b.p1,b.p2];const res=[];
 // 턴 도중 멈춘 상태(기절 교체 등)면 아직 '이번 턴' 값이다
 const lr=p=>b.requestState==='move'?p.moveLastTurnResult:p.moveThisTurnResult;
 const sn=(p,k)=>({f:lr(p)===false,raw:lr(p)===false?'실패':'실패 아님('+lr(p)+')',sp:s[k].findIndex(o=>g(SP,o.sp)===p.baseSpecies.id),ty:p.getTypes().filter(x=>x!=='???').map(x=>K[x]).sort().join('/')||'-',st:p.status||'-',hp:p.hp,sub:p.volatiles.substitute?1:0,pp:Object.fromEntries(p.moveSlots.map(m=>[RK[m.id]??m.id,m.pp]))});
 for(const t of s.t){r=t.r??s.r??0.5;
  P.forEach((q,i)=>{const k='ab'[i];const p=q.active[0];if(t[k+'st']&&!p.status){p.setStatus(t[k+'st'],p,null,true);}if(t[k+'hp'])p.hp=t[k+'hp'];if(t[k+'stg'])Object.assign(p.boosts,t[k+'stg']);if(t[k+'sub']&&!p.volatiles.substitute)p.addVolatile('substitute',p);});
  P.forEach((q,i)=>{const m=t['ab'[i]];if(!(m==='교체'?q.choose('switch 2'):q.choose('move '+g(MV,m,'기술')))){(res.err??=[]).push(q.choice.error);q.autoChoose();}});
  const L0=b.log.length;b.commitChoices();const LG=b.log.slice(L0);
  res.push({dmg:LG.filter(l=>l.startsWith("|-damage|p2a")).map(l=>l.split("|")[3]),log:LG.filter(l=>/^\|(move|-|cant)/.test(l)),mid:b.requestState==='switch'&&P.every(q=>!q.active[0].fainted),a:sn(b.p1.active[0],'a'),b:sn(b.p2.active[0],'b')});if(b.ended||b.requestState!=='move')break;
 }
 out[s.n]=res.err?{err:res.err[0]}:res;if(process.env.LOG)console.log(s.n,'\n  '+b.log.slice(b.log.indexOf('|start')).filter(l=>/^\|(move|-|cant|turn|drag|switch|faint)/.test(l)).join('\n  '));
}catch(e){out[s.n]={err:e.message}}}
fs.writeFileSync(process.argv[4],JSON.stringify(out));
const er={};Object.values(out).filter(x=>x.err).forEach(x=>er[x.err]=(er[x.err]??0)+1);console.log('SD',S.length,'오류',JSON.stringify(er).slice(0,1500));
