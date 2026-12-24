const path=require('path');const {Battle}=require(path.resolve(process.argv[2],'dist/sim'));const {S}=require(path.resolve(process.argv[3]));
const ev={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};
const mk=(species,ability,move,item)=>({species,ability,item:item||'',moves:[move],level:50,nature:'Serious',evs:ev,ivs});
const out={};for(const s of S){const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});const spare=mk('corviknight','pressure','splash');
 b.setPlayer('p1',{team:[mk(s.sp[1],s.ab[1],'crunch',s.ia&&s.ia[1]),spare]});b.setPlayer('p2',{team:[mk('aegislash','stancechange','kingsshield',s.ib&&s.ib[1]),spare]});if(b.requestState==='teampreview')b.makeChoices('team 12','team 12');
 b.p1.active[0].boosts.atk=s.atk;b.makeChoices('move 1','move 1');
 const st=p=>Object.entries(p.boosts).filter(([,v])=>v).map(([k,v])=>k+(v>0?'+':'')+v).join(' ')||'-';
 out[s.n]=st(b.p1.active[0])+' | '+st(b.p2.active[0])+' | '+(b.p1.active[0].item?1:0)+(b.p2.active[0].item?1:0);}
console.log(JSON.stringify(out));
