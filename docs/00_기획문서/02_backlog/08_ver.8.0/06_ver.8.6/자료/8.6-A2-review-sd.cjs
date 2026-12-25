const path=require('path'),fs=require('fs');const R=process.argv[2];const {Battle,Dex}=require(path.resolve(R,'dist/sim'));
const inv=(f,k,dt)=>{const t=require(path.resolve(R,'dist/data/text/ko',f+'.js'))[k];const o={};for(const id in t){const n=t[id]?.name;if(n&&dt(id).exists&&!o[n])o[n]=dt(id).id;}return o;};
const D=Dex.mod('champions');const MV=inv('moves','MovesText',i=>D.moves.get(i)),AB=inv('abilities','AbilitiesText',i=>D.abilities.get(i));
const SP={한카리아스:'Garchomp',잠만보:'Snorlax',팬텀:'Gengar',조로아크:'Zoroark',따라큐:'Mimikyu',에브이:'Espeon',블래키:'Umbreon',타부자고:'Gholdengo'};
Object.assign(MV,{깨트리기:'brickbreak',탐내기:'covet'});const mv=n=>{if(!MV[n])throw Error('기술 '+n);return MV[n]};
(async()=>{const {S}=await import(path.resolve(process.argv[3]));const out={};
for(const [n,T,o={}] of S){try{
 const ac=[...new Set([...(o.known||[]),...T.map(t=>t.a)])],bc=[...new Set(T.map(t=>t.b))];
 const mk=(sp,ab,moves,item,g)=>({species:SP[sp],ability:ab,item,moves,gender:g||'',level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 const ab=x=>{if(!AB[x])throw Error('특성 '+x);return AB[x]};
 const A=mk(o.a?.sp||'한카리아스',ab(o.a?.ab||'두꺼운지방'),ac.map(mv),'metronome',o.g?'M':'M'),B=mk(o.b?.sp||'잠만보',ab(o.b?.ab||'두꺼운지방'),bc.map(mv),'','F');
 const ex=o.bench?[mk('타부자고',ab('황금몸'),['swordsdance'],'')]:[];
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});let r=0.5;
 b.randomChance=(x,y)=>r<x/y;b.random=(m,k)=>m===undefined?r:k===undefined?Math.floor(r*m):m+Math.floor(r*(k-m));b.sample=a=>a[Math.floor(r*a.length)];b.randomizer=d=>d;b.prng.random=b.random;b.prng.randomChance=b.randomChance;b.prng.sample=b.sample;
 b.setPlayer('p1',{name:'A',team:[A,...ex]});b.setPlayer('p2',{name:'B',team:[B,...ex]});
 if(b.requestState==='teampreview')b.makeChoices('team 1'+(ex.length?'2':''),'team 1'+(ex.length?'2':''));
 const a=b.p1.active[0],f=b.p2.active[0];let cur,land;const re=b.runEvent.bind(b);
 b.runEvent=function(ev,t,s,e,...z){if(ev==='ModifyDamage'&&t===a&&e?.id==='futuresight')land=(a.volatiles.metronome?.numConsecutive??0)+1;else if(ev==='ModifyDamage'&&t===a)cur=(a.volatiles.metronome?.numConsecutive??0)+1;return re(ev,t,s,e,...z)};
 const res=[];
 for(const t of T){r=t.r;cur=0;land=0;
  for(const p of [a,f]){p.hp=p.maxhp;p.status='';p.statusState={id:''};p.moveSlots.forEach(m=>m.pp=m.maxpp);for(const k in p.boosts)p.boosts[k]=0;}
  f.boosts.spe=t.bf?6:-6;f.boosts.def=f.boosts.spd=6;if(t.bhp)f.hp=t.bhp;
  delete a.volatiles.confusion;delete f.volatiles.substitute;delete a.volatiles.attract;delete a.volatiles.taunt;
  if(t.st)a.setStatus({paralysis:'par',sleep:'slp',freeze:'frz'}[t.st],a,null,true);if(a.status==='slp')a.statusState.time=a.statusState.startTime=3;
  if(t.conf){a.addVolatile('confusion');a.volatiles.confusion.time=4;}
  if(t.sub){f.addVolatile('substitute');f.volatiles.substitute.hp=t.sub;}
  b.field.weather=t.w===1?'sunnyday':t.w===2?'raindance':'';b.field.weatherState={id:b.field.weather,duration:5};b.field.terrain='';b.field.terrainState={id:''};
  b.makeRequest('move');
  if(!b.p1.choose('move '+mv(t.a)))b.p1.autoChoose();if(!b.p2.choose('move '+mv(t.b)))b.p2.autoChoose();b.commitChoices();
  res.push(land?cur+'+도착'+land:cur);if(a.fainted||f.fainted||b.ended||b.p1.active[0]!==a||b.p2.active[0]!==f||b.requestState!=='move'){res.push('끝');break;}
 }
 out[n]=res;if(process.env.LOG)console.log(n,JSON.stringify(res),b.log.filter(l=>/^\|(move|-fail|cant|-immune|-miss|turn|-prepare|-damage|-activate)/.test(l)).join(' '));
}catch(e){out[n]=['오류 '+e.message]}}
fs.writeFileSync(process.argv[4],JSON.stringify(out,null,0).replace(/\],/g,'],\n'));
})();
