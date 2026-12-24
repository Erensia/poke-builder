const path=require('path');const {Battle}=require(path.resolve(process.argv[2],'dist/sim'));const {S,M,P}=require(path.resolve(process.argv[3]));
const ev={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};
const K={Flying:'비행',Steel:'강철',Fire:'불꽃',Electric:'전기',Fighting:'격투',Ghost:'고스트',Grass:'풀',Rock:'바위',Normal:'노말'};
const mk=(n,moves)=>({species:P[n][0],ability:P[n][1],item:'',moves:moves.length?moves:['synthesis'],level:50,nature:'Serious',evs:ev,ivs});
const out={};for(const s of S){const mv=i=>[...new Set(s.t.map(t=>t[i]).filter(x=>x!==1).map(x=>M[x]))];
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});const r=0.5;b.randomChance=(x,y)=>r<x/y;b.prng.randomChance=b.randomChance;b.random=(x,y)=>x===undefined?r:y===undefined?Math.floor(r*x):x+Math.floor(r*(y-x));b.randomizer=d=>d;
 const spare={species:'corviknight',ability:'pressure',moves:['splash'],level:50,nature:'Serious',evs:ev,ivs};
 b.setPlayer('p1',{team:[mk(s.a,mv(0)),spare]});b.setPlayer('p2',{team:[mk(s.b,mv(1)),spare]});if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 if(s.st)b.p1.active[0].setStatus(s.st,null,null,true);if(s.bst)b.p2.active[0].setStatus(s.bst,null,null,true);
 const res=[];s.t.forEach((t,i)=>{if(s.at&&s.at[0]===i)b.p1.active[0].setStatus(s.at[1],null,null,true);
  const ch=(p,m)=>m===1?'switch 2':'move '+M[m];b.makeChoices(ch(b.p1.active[0],t[0]),ch(b.p2.active[0],t[1]));
  const a=b.p1.active[0];res.push((a.getTypes().filter(x=>x!=='???').map(x=>K[x]||x).join('/')||'-')+' '+(a.status||'-')+' '+(b.p2.active[0].status||'-'));});
 out[s.n]=res;}
console.log(JSON.stringify(out));
