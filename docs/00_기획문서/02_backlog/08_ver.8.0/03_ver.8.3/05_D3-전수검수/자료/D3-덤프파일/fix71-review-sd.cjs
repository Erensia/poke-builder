// fix-71 검수 — Showdown 965a535 실행 대조(gen9championsbssregmc, 난수 93%·급소 없음). 4개 시나리오 스크립트를 이어 붙였다 — 각 블록을 따로 저장해 node로 실행.

// ===== sd71.cjs =====
const PS = '/home/claude/ps/dist/sim';
const {BattleStream, getPlayerStreams, Teams, Battle} = require(PS);
const fmt = 'gen9championsbssregmc';
function mk(team){return Teams.pack(team.map(s=>({level:50,evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},nature:'Serious',item:'',gender:'',...s})));}
function run(name, p1, p2, turns, inspect){
  const b = new Battle({formatid: fmt, seed:[1,2,3,4]});
  b.randomChance=(n,d)=>n>=d; b.randomizer=(bd)=>Math.floor(Math.floor(bd*93)/100);
  b.setPlayer('p1',{team:mk(p1)}); b.setPlayer('p2',{team:mk(p2)});
  b.makeChoices('team 123','team 123');
  for (const [c1,c2] of turns){ b.makeChoices(c1,c2); if(inspect) inspect(b); }
  const log=b.log.filter(l=>/\|(move|-damage|switch|drag|detailschange|-activate|faint|-formechange|turn)\|/.test(l));
  console.log('== '+name); console.log(log.join('\n'));
  return b;
}
const P = {species:'Palafin',ability:'Zero to Hero',moves:['aquajet','flipturn','heavyslam','protect']};
const ST = (b,tag)=>{for(const s of b.sides) for(const p of s.pokemon) if(p.baseSpecies.baseSpecies==='Palafin') console.log(tag,s.id,p.species.name,JSON.stringify(p.storedStats),'w',p.weighthg,'hp',p.hp+'/'+p.maxhp);};
// A: switch round trip then aqua jet
run('A round trip', [P,{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [{species:'Gyarados',moves:['splash']},{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [['move aquajet','move splash'],['switch 2','move splash'],['switch 2','move splash'],['move aquajet','move splash']], b=>ST(b,'  st'));
// B: flip turn out
run('B flipturn', [P,{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [{species:'Gyarados',moves:['splash']},{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [['move flipturn','move splash'],['switch 2','move splash']], b=>ST(b,'  st'));
// C: roar drag out
run('C roar', [P,{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [{species:'Arcanine',moves:['roar']},{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [['move protect','move roar'],['switch Palafin','move roar']], b=>ST(b,'  st'));
// D: faint, no change (check stats on fainted)
run('D faint', [{...P,moves:['splash'],}],
  [{species:'Garchomp',moves:['outrage']},{species:'Snorlax',moves:['protect']},{species:'Gyarados',moves:['protect']}],
  [['move splash','move outrage']], b=>ST(b,'  st'));
// E: heavy slam from hero palafin vs Gyarados (235kg) & vice versa weight
run('E heavyslam', [P,{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [{species:'Corviknight',moves:['heavyslam']},{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [['move heavyslam','move heavyslam'],['switch 2','move heavyslam'],['switch 2','move heavyslam'],['move heavyslam','move heavyslam']], b=>ST(b,'  st'));
// F: stealth rock + message order on re-entry
run('F rocks order', [P,{species:'Snorlax',moves:['protect']},{species:'Garchomp',moves:['protect']}],
  [{species:'Garchomp',ability:'Rough Skin',moves:['stealthrock','splash']},{species:'Snorlax',moves:['protect']},{species:'Gyarados',ability:'Intimidate',moves:['protect']}],
  [['move protect','move stealthrock'],['switch 2','move splash'],['switch 2','move splash']]);

// ===== sd71b.cjs =====
const {Teams, Battle} = require('/home/claude/ps/dist/sim');
const mk=t=>Teams.pack(t.map(s=>({level:50,evs:{},nature:'Serious',item:'',gender:'',...s})));
const b=new Battle({formatid:'gen9championsbssregmc',seed:[1,2,3,4]});
b.randomChance=(n,d)=>n>=d; b.randomizer=bd=>Math.floor(Math.floor(bd*93)/100);
b.setPlayer('p1',{team:mk([{species:'Palafin',ability:'Zero to Hero',moves:['splash']},{species:'Pawmot',moves:['revivalblessing','splash']},{species:'Snorlax',moves:['splash']}])});
b.setPlayer('p2',{team:mk([{species:'Garchomp',moves:['earthquake','splash']},{species:'Snorlax',moves:['splash']},{species:'Gyarados',moves:['splash']}])});
b.makeChoices('team 123','team 123');
b.p1.active[0].hp=1;
b.makeChoices('move splash','move earthquake');
b.makeChoices('switch Pawmot','');
b.makeChoices('move revivalblessing','move splash');
b.makeChoices('switch Palafin','move splash');
console.log(b.log.filter(l=>/\|(move|switch|faint|detailschange|-activate|-heal|turn)\|/.test(l)&&!/\/100/.test(l)).join('\n'));
const p=b.p1.pokemon.find(p=>p.baseSpecies.baseSpecies==='Palafin'); console.log(p.species.name,p.storedStats);

// ===== sd71c.cjs =====
const {Teams, Battle} = require('/home/claude/ps/dist/sim');
const mk=t=>Teams.pack(t.map(s=>({level:50,evs:{},nature:'Serious',item:'',gender:'',...s})));
const b=new Battle({formatid:'gen9championsbssregmc',seed:[1,2,3,4]});
b.randomChance=(n,d)=>n>=d; b.randomizer=bd=>Math.floor(Math.floor(bd*93)/100);
const SN={species:'Snorlax',ability:'Gluttony',moves:['sleeptalk']};
b.setPlayer('p1',{team:mk([{species:'Palafin',ability:'Zero to Hero',moves:['aquajet']},SN,SN])});
b.setPlayer('p2',{team:mk([SN,SN,SN])});
b.makeChoices('team 123','team 123');
for (const c of ['move aquajet','switch 2','switch 2','move aquajet']) b.makeChoices(c,'move sleeptalk');
console.log(b.log.filter(l=>/-damage\|p2a|detailschange|-activate/.test(l)&&!/\/100$/.test(l)).join('\n'));

// ===== sd71d.cjs =====
const {Teams, Battle} = require('/home/claude/ps/dist/sim');
const mk=t=>Teams.pack(t.map(s=>({level:50,evs:{},nature:'Serious',item:'',gender:'',...s})));
const b=new Battle({formatid:'gen9championsbssregmc',seed:[1,2,3,4]});
b.randomChance=(n,d)=>n>=d; b.randomizer=bd=>Math.floor(Math.floor(bd*93)/100);
const SN={species:'Snorlax',ability:'Gluttony',moves:['sleeptalk']};
b.setPlayer('p1',{team:mk([{species:'Palafin',ability:'Zero to Hero',moves:['sleeptalk']},SN,SN])});
b.setPlayer('p2',{team:mk([{species:'Snorlax',ability:'Gluttony',moves:['heavyslam']},SN,SN])});
b.makeChoices('team 123','team 123');
const bp=[]; const orig=b.actions.getDamage.bind(b.actions);
b.actions.getDamage=(s,t,m,...r)=>{const mv=b.dex.getActiveMove(m);return orig(s,t,m,...r)};
b.onEvent ? 0:0;
for (const c of ['move sleeptalk','switch 2','switch 2','move sleeptalk']) b.makeChoices(c,'move heavyslam');
console.log(b.log.filter(l=>/-damage\|p1a: Palafin|detailschange/.test(l)&&!/\/100$/.test(l)).join('\n'));
