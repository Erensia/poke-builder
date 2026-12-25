const path=require('path');const {Battle,Dex}=require(path.resolve(process.argv[2],'dist/sim'));const {S}=require(process.argv[3]);
if(!Dex.formats.get('gen9championsbssregmd').exists)throw Error('format');
const mk=x=>({species:x.sp[1],ability:x.ab[1],item:x.item?.[1]||'',moves:[],level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
const out={};for(const [n,A,B,T] of S){const team=(L,i)=>L.map((x,j)=>{const mon=mk(x);mon.moves=[...new Set(T.map(t=>t[i]).filter(a=>!a.sw).map(a=>a[1]))];if(!mon.moves.length)mon.moves=['synthesis'];return mon;});
 const fill=t=>t.length<2?[...t,{species:'corviknight',ability:'pressure',moves:['splash'],level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}}]:t;
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});b.randomChance=(x,y)=>0.5<x/y;b.prng.randomChance=b.randomChance;b.randomizer=d=>d;
 b.setPlayer('p1',{team:fill(team(A,0))});b.setPlayer('p2',{team:fill(team(B,1))});if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 const ch=a=>a.sw?'switch '+(a.sw+1):'move '+a[1];
 for(const [x,y] of T)b.makeChoices(ch(x),ch(y));
 const st=p=>Object.fromEntries(Object.entries(p.boosts).filter(([,v])=>v));
 const K={accuracy:'accuracy',evasion:'evasion'};
 out[n]=[st(b.p1.active[0]),st(b.p2.active[0])];}
console.log(JSON.stringify(out));
