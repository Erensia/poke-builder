const {Battle}=require(require('path').resolve(process.argv[2],'dist/sim'));
(async()=>{const {S}=await import('./8.6-A1-review-scenes.mjs');const out={};
for(const [n,A,B,o={}] of S){
 const mk=(x,mv)=>({species:x.sp[1],ability:x.ab[1],item:x.it?.[1]||'',moves:[mv],level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 const res={species:'Blissey',ability:'Natural Cure',item:'',moves:['Swords Dance'],level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0}};
 const t=(m)=>o.last?[m]:[m,{...res}];
 const b=new Battle({formatid:'gen9championsbssregmd',seed:[1,2,3,4]});
 b.setPlayer('p1',{name:'A',team:t(mk(A,'Swords Dance'))});b.setPlayer('p2',{name:'B',team:t(mk(B,B.mv[1]))});
 if(b.requestState==='teampreview'){b.makeChoices('team 1'+(o.last?'':'2'),'team 1'+(o.last?'':'2'));}
 const a=b.p1.active[0],f=b.p2.active[0];const max=a.maxhp;
 if(A.hp)a.hp=A.hp;if(B.hp)f.hp=B.hp;if(o.tank){a.maxhp=a.maxhp;a.boosts.def=6;}
 a.moveSlots.forEach(m=>m.pp=0);
 f.boosts.spe=B.fast?6:-6;a.boosts.accuracy=6;
 if(B.sub){f.addVolatile('substitute');f.volatiles.substitute.hp=B.sub;}
 const rec=[];const dd=b.directDamage.bind(b);b.directDamage=(d,tt,s,e)=>{const r=dd(d,tt,s,e);if(e?.id==='strugglerecoil')rec.push(r||0);return r;};
 b.makeRequest?.('move');
 b.randomizer=(d)=>d;b.randomChance=()=>false;const p0=b.log.length;b.makeChoices('default','default');
 const lg=b.log.slice(p0).filter(l=>/^\|(-|move|faint|win|switch|cant)/.test(l));
 out[n]={x:[a.boosts.atk,a.boosts.spe,a.status||'',a.ability,f.hp],max,recoil:rec,hp:a.hp,win:b.winner||'',item:a.item||'',exit:!!(a.switchFlag)&&a.hp>0,struggled:lg.some(l=>/\|Struggle/.test(l)),log:lg};
}
require('fs').writeFileSync(__dirname+'/8.6-A1-review-sd.json',JSON.stringify(out,null,1));
for(const k in out){const r=out[k];console.log(k,'|',r.max,JSON.stringify(r.recoil),r.hp,r.win,r.item,r.exit?'EXIT':'',r.struggled?'':'!!no struggle')}
})();
