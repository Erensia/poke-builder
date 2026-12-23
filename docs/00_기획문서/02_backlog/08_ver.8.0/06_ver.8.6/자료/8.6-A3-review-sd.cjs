// node sd.cjs <pokemon-showdown 빌드> scenes.json out.json
const path=require('path'),fs=require('fs');const R=path.resolve(process.argv[2]);const {Battle,Dex}=require(R+'/dist/sim');
const D=Dex.mod('champions');
const inv=(f,k,dt)=>{const t=require(R+'/dist/data/text/ko/'+f+'.js')[k];const o={};for(const id in t){const n=t[id]?.name;const x=dt(id);if(n&&x.exists&&(!o[n]||D[f].get(o[n]).isNonstandard))o[n]=x.id;}return o;};
const MV=inv('moves','MovesText',i=>D.moves.get(i)),AB=inv('abilities','AbilitiesText',i=>D.abilities.get(i)),IT=inv('items','ItemsText',i=>D.items.get(i));
Object.assign(MV,{베껴그리기:'doodle',깨트리기:'brickbreak',탐내기:'covet'});
const SP={한카리아스:'Garchomp',잠만보:'Snorlax',팬텀:'Gengar',에브이:'Espeon',골루그:'Golurk',괴력몬:'Machamp',타부자고:'Gholdengo',드래펄트:'Dragapult',레지락:'Regirock',이상해꽃:'Venusaur',포트데스:'Polteageist',깜까미:'Sableye',두드리짱:'Tinkaton'};
const g=(m,n,w)=>{if(!m[n])throw Error(w+' '+n);return m[n]};
const TY={Normal:'노말',Fire:'불꽃',Water:'물',Electric:'전기',Grass:'풀',Ice:'얼음',Fighting:'격투',Poison:'독',Ground:'땅',Flying:'비행',Psychic:'에스퍼',Bug:'벌레',Rock:'바위',Ghost:'고스트',Dragon:'드래곤',Dark:'악',Steel:'강철',Fairy:'페어리'};
const VOL=['confusion','encore','taunt','disable','leechseed','attract','yawn','curse','octolock','torment','perishsong','healblock','lockon','saltcure','throatchop'];
module.exports={VOL};
const S=JSON.parse(fs.readFileSync(process.argv[3]));const out={};
for(const s of S){try{
 const mk=(o,moves,gd)=>({species:g(SP,o.sp,'종'),ability:g(AB,o.ab,'특성'),item:o.it?g(IT,o.it,'도구'):'',moves:[...new Set(moves)].map(m=>g(MV,m,'기술')),gender:gd,level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 const ex=mk({sp:'타부자고',ab:'황금몸'},['칼춤'],'');
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});let r=s.r??0.5;
 b.randomChance=(x,y)=>r<x/y;b.random=(m,k)=>m===undefined?r:k===undefined?Math.floor(r*m):m+Math.floor(r*(k-m));b.sample=a=>a[Math.floor(r*a.length)];b.randomizer=d=>b.trunc(b.trunc(d*(85+Math.floor(r*16)))/100);b.prng.random=b.random;b.prng.randomChance=b.randomChance;b.prng.sample=b.sample;
 b.setPlayer('p1',{name:'A',team:[mk(s.a,s.t.map(t=>t.a).filter(m=>m!=='교체'),'M'),ex]});b.setPlayer('p2',{name:'B',team:[mk(s.b,s.t.map(t=>t.b).filter(m=>m!=='교체'),s.b.sp==='골루그'||s.b.sp==='타부자고'?'':'F'),ex]});
 if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 const A=()=>b.p1.active[0],B=()=>b.p2.active[0];const ids=[A().name,B().name];const res=[];
 for(const t of s.t){
  if(t.st){A().setStatus({paralysis:'par'}[t.st],A(),null,true)}else if(A().status==='par'){A().status=''}
  r=t.r??s.r??0.5;
  A().boosts.spe=t.bf?-6:6;B().boosts.spe=t.bf?6:-6;
  if(s.bst)for(const k in s.bst)B().boosts[k]=s.bst[k];
  if(t.f){b.field.terrain=g({사이코필드:'psychicterrain',미스트필드:'mistyterrain',일렉트릭필드:'electricterrain',그래스필드:'grassyterrain'},t.f,'필드');b.field.terrainState={id:b.field.terrain,duration:5};}
  if(t.sub){B().addVolatile('substitute');B().volatiles.substitute.hp=t.sub;}
  b.makeRequest('move');
  const ch=(p,m)=>{if(!(m==='교체'?p.choose('switch 2'):p.choose('move '+g(MV,m,'기술')))) {const e=p.choice.error;p.autoChoose();if(!p.activeRequest?.active?.[0]?.trapped&&!/locked|can't/.test(e||''))(res.err??=[]).push(e)}};
  ch(b.p1,t.a);ch(b.p2,t.b);b.commitChoices();
  const sn=p=>({sp:p.name===ids[p.side.n]?0:1,hp:p.hp,bo:[...['atk','def','spa','spd','spe','accuracy','evasion'].map(k=>p.boosts[k])].join(),ty:p.getTypes().map(x=>TY[x]??x).sort().join(),ab:p.ability,it:p.item,st:p.status,rs:[p.storedStats.atk,p.storedStats.def,p.storedStats.spa,p.storedStats.spd,p.storedStats.spe].join(),v:VOL.filter(v=>p.volatiles[v]).join(),tr:!!p.transformed,hide:p.isSemiInvulnerable()?1:0});
  res.push({a:sn(A()),b:sn(B()),side:[b.p1,b.p2].map(p=>Object.keys(p.sideConditions).filter(x=>/stealth|spikes|web/.test(x)).sort().join()).join('|')});
  if(b.ended||b.requestState!=='move')break;
 }
 out[s.n]=res;if(process.env.LOG)console.log(s.n,b.log.slice(b.log.indexOf('|start')).filter(l=>/^\|(move|-|cant|turn|drag|switch|faint)/.test(l)).join(' '));
}catch(e){out[s.n]={err:e.message}}}
fs.writeFileSync(process.argv[4],JSON.stringify(out));
fs.writeFileSync(process.argv[4]+'.names',JSON.stringify({AB,IT}));
console.log('SD',S.length,'오류',Object.values(out).filter(x=>x.err).length,[...new Set(Object.values(out).filter(x=>x.err).map(x=>JSON.stringify(x.err)))].slice(0,30).join(' / '));
