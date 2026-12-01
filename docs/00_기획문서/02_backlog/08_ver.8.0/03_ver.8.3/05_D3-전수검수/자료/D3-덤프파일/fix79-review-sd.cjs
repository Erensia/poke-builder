// node fix79-review-sd.cjs <Showdown 빌드 폴더>
const PS=process.argv[2]; const {Battle,Teams}=require(PS+'/dist/sim'); const {S}=require('./fix79-review-scen.cjs');
const set=(x)=>`${x.sp[1]}${x.item?' @ '+x.item[1]:''}\nAbility: ${x.ab[1]}\nLevel: 50\n${x.mv.map(v=>'- '+v[1]).join('\n')}`;
const out={};
for(const sc of S){
  const b=new Battle({formatid:'gen9championsbssregmc',seed:[1,2,3,4]});
  b.setPlayer('p1',{name:'p1',team:Teams.import(set(sc.a))}); b.setPlayer('p2',{name:'p2',team:Teams.import(set(sc.d))});
  if(b.requestState==='teampreview') b.makeChoices('default','default');
  b.randomizer=(x)=>x; b.randomChance=(n,mm)=>!(n===1&&(mm===24||mm===8||mm===2));
  const D=b.p2.active[0], A=b.p1.active[0]; const per=[]; let bp=[];
  const orig=b.runEvent.bind(b);
  b.runEvent=function(ev,...r){const v=orig(ev,...r); if(ev==='BasePower') bp.push(v); return v;};
  for(const [ai,di] of sc.turns){ const d0=D.hp; bp=[]; b.makeChoices('move '+(ai+1),'move '+(di+1)); per.push({dLost:d0-D.hp,bp:bp.slice(),dItem:D.item||null}); }
  out[sc.id]=per;
}
console.log(JSON.stringify(out));
