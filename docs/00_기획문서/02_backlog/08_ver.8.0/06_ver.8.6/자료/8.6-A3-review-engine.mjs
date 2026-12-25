// node en.mjs <poke-builder> scenes.json sd.json [out]
import {createRequire} from "node:module";import {pathToFileURL} from "node:url";import path from "node:path";import fs from "node:fs";
const [,,root0,sc,sdf,outf]=process.argv;const root=path.resolve(root0);
const {createServer}=await import(pathToFileURL(createRequire(root+"/package.json").resolve("vite")).href.replace("index.cjs","dist/node/index.js"));
const S=JSON.parse(fs.readFileSync(sc)),sd=JSON.parse(fs.readFileSync(sdf)),{AB,IT}=JSON.parse(fs.readFileSync(sdf+".names"));
const server=await createServer({root,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>server.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};const M=n=>{const m=data.getMove(n);if(!m)throw Error("기술 "+n);return m};
const VM={confusion:'confusion',encore:'encore',taunt:'taunt',disable:'disable',leechseed:'leechSeed',attract:'attract',yawn:'drowsy',curse:'curse',octolock:'octolock',torment:'torment',perishsong:'*',healblock:'healBlock',lockon:'lockOn',saltcure:'saltCure',throatchop:'throatChop'};
const ST={burn:'brn',poison:'psn','badly-poisoned':'tox',paralysis:'par',sleep:'slp',freeze:'frz'};
let bad=0,err=0;const O={};const badList=[];
for(const s of S){const got=[];let acts=[];try{
 const mk=(o,mv,g)=>{if(!data.getPokemon(o.sp)||!data.getAbility(o.ab))throw Error(o.sp+o.ab);return{pokemonId:o.sp,moves:[mv,null,null,null],ability:o.ab,item:o.it??null,nature:null,points:pts,gender:g}};
 const u=k=>[...new Set(s.t.map(t=>t[k]).filter(m=>m!=="교체"))].map(M);const ex=()=>mk({sp:"타부자고",ab:"황금몸"},"칼춤",null);
 let st=bs.createBattleState({a:{slots:[mk(s.a,u("a")[0].id,"male"),ex()],movesList:[u("a"),[M("칼춤")]]},b:{slots:[mk(s.b,u("b")[0]?.id??"칼춤",s.b.sp==="골루그"||s.b.sp==="타부자고"?null:"female"),ex()],movesList:[u("b"),[M("칼춤")]]}});
 for(const t of s.t){
  if(t.st)st.a.status={condition:t.st,turnsElapsed:0};else if(st.a.status.condition==="paralysis")st.a.status={condition:null,turnsElapsed:0};
  st.a.stages.spe=t.bf?-6:6;st.b.stages.spe=t.bf?6:-6;
  if(s.bst)for(const k in s.bst)(k==="accuracy"||k==="evasion"?st.b.accuracyStages:st.b.stages)[k]=s.bst[k];
  if(t.f){st.field=t.f;st.fieldTurnsRemaining=5;} if(t.sub)st.b.substituteHp=t.sub;
  const r=t.r??s.r??0.5;const act=m=>m==="교체"?{kind:"switch",toIndex:1,index:1,partyIndex:1}:{kind:"move",move:M(m)};
  const out=rt.runTurn(st,act(t.a),act(t.b),()=>r);
  const n=out.nextState??out.partialResult?.nextState??out.state;acts.push(...(out.result??out.partialResult)?.actions??[]);
  if(!n){got.push("중단 "+Object.keys(out));break;}
  const sn=(f,k)=>({sp:n[k+"Side"]?.activeIndex??(f.slot.pokemonId===s[k].sp?0:1),hp:f.currentHp,bo:[f.stages.atk,f.stages.def,f.stages.spa,f.stages.spd,f.stages.spe,f.accuracyStages.accuracy,f.accuracyStages.evasion].join(),ty:[...f.types].sort().join(),ab:AB[f.effectiveAbilityId]??f.effectiveAbilityId,it:f.currentItemId&&!f.itemConsumed?IT[f.currentItemId]??f.currentItemId:'',st:ST[f.status.condition]??'',rs:[f.realStats.atk,f.realStats.def,f.realStats.spa,f.realStats.spd,f.realStats.spe].join(),v:Object.keys(VM).filter(v=>v==='perishsong'?f.perishCount!==undefined:f.volatile.active[VM[v]]).join(),tr:!!f.transformed,hide:bs.isSemiInvulnerable(f)?1:0});
  const A=n.a,B=n.b;if(process.env.KEYS&&!globalThis.k){globalThis.k=1;console.log(Object.keys(n),Object.keys(n.sides?.a??bs.sideOf(n,"a")))}
  if(process.env.HZ)console.log(JSON.stringify(bs.sideOf(n,"b").hazards));const hz=k=>{const x=bs.sideOf(n,k).hazards??bs.sideOf(n,k);return [x.stealthRock?'stealthrock':'',x.spikesLayers?'spikes':'',x.toxicSpikesLayers?'toxicspikes':'',x.stickyWeb?'stickyweb':''].filter(Boolean).sort().join()};
  got.push({a:sn(A,"a"),b:sn(B,"b"),side:hz("a")+"|"+hz("b")});st=n;if(!out.nextState||out.nextState.winner)break;
 }}catch(e){got.push("오류 "+e.message.slice(0,90));err++}
 O[s.n]=got;const w=sd[s.n];let d=[];
 if(!w||w.err||got.some(x=>typeof x==="string"))d.push(JSON.stringify(w?.err)+" "+got.filter(x=>typeof x==="string"));
 else {const i=Math.min(w.length,got.length)-1;for(const k of ["a","b"])for(const f in w[i][k])if(!(w[i][k].hp===0&&got[i][k].hp===0)&&w[i][k][f]!==got[i][k][f]&&!(f==="hp"&&s.nohp))d.push(`${k}.${f} SD ${w[i][k][f]||"-"} / 엔진 ${got[i][k][f]||"-"}`);if(w[i].side!==got[i].side)d.push("설치 "+w[i].side+" / "+got[i].side);}
 if(d.length){bad++;badList.push(s.n+" :: "+d.join("; "))}
 if(process.env.LOG)console.log(s.n,acts.map(x=>x.actor+":"+x.move.name+"/"+(x.blockedReason??x.hit)+(x.evadedByCharge?"/숨음":"")+"/"+x.damage).join(" "));
}
if(!process.env.QUIET)console.log(badList.join("\n"));
if(outf)fs.writeFileSync(outf,JSON.stringify(badList));console.log(root0,"불일치",bad,"/",S.length,"오류",err);await server.close();process.exit(0);
