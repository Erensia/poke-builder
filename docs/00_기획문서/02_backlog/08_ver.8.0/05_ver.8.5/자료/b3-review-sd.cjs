const {Battle,Dex,PRNG}=require('/home/claude/sd/dist/sim');
const fmt=process.env.FMT||'gen9championsbssregmd';
const S=(species,ability,moves,item='')=>({species,name:species,ability,moves,item,level:50,nature:'Serious',evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
const B=S('Sceptile','Gluttony',['swordsdance']);
const L=(...m)=>S('Snorlax','Gluttony',m);
function run(name,a,b,plan,bench=B){
 const bt=new Battle({formatid:Dex.formats.get(fmt).id,seed:[1,2,3,4],strictChoices:true});
 bt.setPlayer('p1',{name:'a',team:[a,bench,S('Pikachu','Static',['swordsdance'])]});bt.setPlayer('p2',{name:'b',team:[b,B,S('Slowbro','Own Tempo',['swordsdance'])]});
 if(bt.requestState==='teampreview')bt.makeChoices('team 123','team 123');
 bt.randomizer=d=>d; // 최대 난수
 bt.randomChance=(n,d)=>n/d>=0.5; const ot=bt.modifyDamage;
 const out=[];
 for(const [x,y] of plan){const t=bt.p2.active[0],h=t.hp;bt.makeChoices(x,y);
  if(bt.requestState==='switch'){const r=bt.p1.activeRequest&&bt.p1.activeRequest.forceSwitch;bt.choose(r?'p1':'p2','switch 2');}
  const n=bt.p2.active[0];out.push(n===t?h-n.hp:n.maxhp-n.hp);}
 const p=bt.p1.active[0];
 console.log(name,'|',out.join(','),'|',p.species.name,p.ability,'ff='+!!p.volatiles.flashfire);
 if(process.env.V)console.log(bt.log.join('\n'));
}
const W=(...m)=>S('Arcanine','Flash Fire',[...m,'swordsdance']);
const F='flamethrower';
run('0 기본 발동',W(F),L(F,'splash'),[['move 2','move 1'],['move 1','move 2']]);
run('0x 미발동',W(F),L(F,'swordsdance'),[['move 1','move 2']]);
run('1 헬가 메가',S('Houndoom','Flash Fire',[F,'swordsdance'],'Houndoominite'),L(F,'swordsdance'),[['move 2','move 1'],['move 1 mega','move 2']]);
run('1x 헬가 메가 미발동',S('Houndoom','Flash Fire',[F,'swordsdance'],'Houndoominite'),L(F,'swordsdance'),[['move 2','move 2'],['move 1 mega','move 2']]);
const ML=()=>S('Milotic','Competitive',[F,'sunnyday','swordsdance']);
run('1s 메가헬가+쾌청 vs 밀로틱',S('Houndoom','Flash Fire',[F,'swordsdance'],'Houndoominite'),ML(),[['move 2','move 1'],['move 2 mega','move 2'],['move 1','move 3']]);
run('1sx 미발동',S('Houndoom','Flash Fire',[F,'swordsdance'],'Houndoominite'),ML(),[['move 2','move 3'],['move 2 mega','move 2'],['move 1','move 3']]);
run('2 샹델라 메가',S('Chandelure','Flash Fire',[F,'swordsdance'],'Chandelurite'),L(F,'swordsdance'),[['move 2','move 1'],['move 1 mega','move 2']]);
run('2h 히드런 메가',S('Heatran','Flash Fire',[F,'swordsdance'],'Heatranite'),L(F,'swordsdance'),[['move 2','move 1'],['move 1 mega','move 2']]);
for(const [k,m] of [['위액','gastroacid'],['스킬스왑','skillswap'],['고민씨','worryseed'],['심플빔','simplebeam'],['동료만들기','entrainment']])
 if(m!=='skillswap')run('3 '+k,W(F),L(F,m,'swordsdance'),[['move 2','move 1'],['move 2','move 2'],['move 1','move 3']]);
run('4 미라 접촉',S('Arcanine','Flash Fire',[F,'swordsdance','crunch']),S('Cofagrigus','Mummy',[F,'swordsdance','splash']),[['move 2','move 1'],['move 3','move 2'],['move 1','move 2']]);
run('5 교체 복귀',W(F),L(F,'swordsdance'),[['move 2','move 1'],['switch 2','move 2'],['switch 2','move 2'],['move 1','move 2']]);
run('5g 위액 뒤 교체 복귀',W(F),L(F,'gastroacid','swordsdance'),[['move 2','move 1'],['move 2','move 2'],['switch 2','move 3'],['switch 2','move 3'],['move 1','move 3']]);
run('6 배턴터치',S('Flareon','Flash Fire',['batonpass','swordsdance']),L(F,'swordsdance'),[['move 2','move 1'],['move 1','move 2'],['move 1','move 2']],S('Arcanine','Intimidate',[F]));
run('7 위액 뒤 불꽃 피격',W(F),L(F,'gastroacid','swordsdance'),[['move 2','move 1'],['move 2','move 2'],['move 2','move 1'],['move 1','move 3']]);

run('3 스킬스왑(→두꺼운지방 교체 대상)',W(F),L(F,'skillswap'),[['move 2','move 1'],['move 2','move 2'],['move 2','switch 2'],['move 2','switch 2'],['move 1','move 2']]);
run('3 스킬스왑 → 벤치 피격',W(F),L(F,'skillswap'),[['move 2','move 1'],['move 2','move 2'],['move 1','switch 3']]);
run('3x 스킬스왑 미발동 → 벤치',W(F),L('swordsdance','skillswap'),[['move 2','move 1'],['move 2','move 2'],['move 1','switch 3']]);
