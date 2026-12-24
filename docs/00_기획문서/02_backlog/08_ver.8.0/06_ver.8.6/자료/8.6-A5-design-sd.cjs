const path=require('path');const {Battle}=require(path.resolve(process.argv[2],'dist/sim'));const {S}=require(path.resolve(process.argv[3]));
const ev={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};
const mk=(x,mv)=>({species:x.sp[1],ability:x.ab[1],item:'',moves:[mv],level:50,nature:'Serious',evs:ev,ivs});
const out={};for(const [n,A,B,m,r] of S){const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});
 b.randomChance=(x,y)=>r<x/y;b.prng.randomChance=b.randomChance;b.random=(x,y)=>x===undefined?r:y===undefined?Math.floor(r*x):x+Math.floor(r*(y-x));b.randomizer=d=>d;
 const spare={species:'corviknight',ability:'pressure',moves:['splash'],level:50,nature:'Serious',evs:ev,ivs};
 b.setPlayer('p1',{team:[mk(A,m[1]),spare]});b.setPlayer('p2',{team:[mk(B,'synthesis'),spare]});if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 b.makeChoices('move 1','move 1');
 const st=p=>Object.entries(p.boosts).filter(([,v])=>v).map(([k,v])=>k+(v>0?'+':'')+v).join(' ')||'-';
 out[n]=st(b.p1.active[0])+' | '+st(b.p2.active[0]);}
console.log(JSON.stringify(out));
