const PS=process.argv[2]; const {Battle,Teams,Dex}=require(PS+'/dist/sim'); const {S}=require('./fix72-review-scen.cjs');
const set=(x)=>`${x.sp[1]}${x.item?' @ '+x.item[1]:''}\nAbility: ${x.ab[1]}\nLevel: 50\n- ${x.mv[1]}`;
const out={};
for(const [id,a,d] of S){
  const b=new Battle({formatid:'gen9championsbssregmc',seed:[1,2,3,4]});
  b.setPlayer('p1',{name:'p1',team:Teams.import(set(a))}); b.setPlayer('p2',{name:'p2',team:Teams.import(set(d))});
  if(b.requestState==='teampreview') b.makeChoices('default','default');
  b.randomizer=(x)=>x; b.randomChance=(n,mm)=>!(n===1&&(mm===24||mm===8||mm===2));
  const D=b.p2.active[0], A=b.p1.active[0], d0=D.hp, a0=A.hp;
  let bp=null; const orig=b.chainModify.bind(b);
  b.makeChoices('move 1','move 1');
  const log=b.log.filter(l=>/enditem|Sticky|-item|activate/.test(l)).map(l=>l.replace(/\|/g,' ').trim());
  out[id]={dLost:d0-D.hp,dHp:D.hp,dMax:D.maxhp,dItem:D.item||null,aItem:A.item||null,aLost:a0-A.hp,log};
}
console.log(JSON.stringify(out,null,1));
