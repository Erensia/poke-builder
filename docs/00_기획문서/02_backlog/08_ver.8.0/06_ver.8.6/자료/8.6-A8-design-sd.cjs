// node 8.6-A8-design-sd.cjs <showdown bbd68c4f 빌드> <장면.cjs> > sd.json  — 턴마다 a의 moveLastTurnResult === false
const path=require('path');const {Battle}=require(path.resolve(process.argv[2],'dist/sim'));const {S,M}=require(path.resolve(process.argv[3]));
const ev={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};
const mk=(species,ability,moves)=>({species,ability,item:'',moves:moves.length?moves:['splash'],level:50,nature:'Serious',evs:ev,ivs});
const out={};for(const s of S){const mv=i=>[...new Set(s.t.map(t=>t[i]).filter(x=>x!==1).map(x=>M[x]))];
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});const r=s.r;
 b.randomChance=(x,y)=>r<x/y;b.prng.randomChance=b.randomChance;b.random=(x,y)=>x===undefined?r:y===undefined?Math.floor(r*x):x+Math.floor(r*(y-x));b.randomizer=d=>d;
 const spare=()=>mk('corviknight','pressure',['splash']);
 try{b.setPlayer('p1',{team:[mk('ceruledge','flashfire',mv(0)),spare()]});b.setPlayer('p2',{team:[mk('snorlax','thickfat',mv(1)),spare()]});
  if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
  const me=b.p1.active[0];const res=[];
  for(const t of s.t){if(b.ended||!me.isActive||b.requestState!=='move')break;const ch=m=>m===1?'switch 2':'move '+M[m];b.makeChoices(ch(t[0]),ch(t[1]));res.push(me.isActive&&!me.fainted?me.moveLastTurnResult===false:null);}
  out[s.n]=res;}catch(e){out[s.n]='ERR '+e.message.slice(0,80);}}
console.log(JSON.stringify(out));
