import {createRequire} from "node:module";import {pathToFileURL} from "node:url";import path from "node:path";import fs from "node:fs";
const [,,root0,sc,sdf]=process.argv;const root=path.resolve(root0);
const {createServer}=await import(pathToFileURL(createRequire(root+"/package.json").resolve("vite")).href.replace("index.cjs","dist/node/index.js"));
const {S}=await import(pathToFileURL(path.resolve(sc)).href);const sd=JSON.parse(fs.readFileSync(sdf));
const server=await createServer({root,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>server.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};let bad=0,err=0;
const M=n=>{const m=data.getMove(n);if(!m)throw Error("기술 "+n);return m};
for(const [n,T,o={}] of S){let got=[];try{
 const ac=[...new Set([...(o.known||[]),...T.map(t=>t.a)])],bc=[...new Set(T.map(t=>t.b))];
 const mk=(sp,ab,mv,item,g)=>{if(!data.getPokemon(sp)||!data.getAbility(ab))throw Error(sp+ab);return{pokemonId:sp,moves:[mv,null,null,null],ability:ab,item,nature:null,points:pts,gender:g}};
 const ex=o.bench?[mk("타부자고","황금몸","칼춤",null)]:[],em=ex.map(()=>[M("칼춤")]);
 let st=bs.createBattleState({a:{slots:[mk(o.a?.sp||"한카리아스",o.a?.ab||"두꺼운지방",ac[0],"메트로놈","male"),...ex],movesList:[ac.map(M),...em]},b:{slots:[mk(o.b?.sp||"잠만보",o.b?.ab||"두꺼운지방",bc[0],null,"female"),...ex],movesList:[bc.map(M),...em]}});
 const pp=[{...st.a.remainingPp},{...st.b.remainingPp}];const id=st.a.slot.pokemonId;
 for(const t of T){
  [st.a,st.b].forEach((p,i)=>{p.currentHp=p.maxHp;p.status={condition:null,turnsElapsed:0};p.remainingPp={...pp[i]};for(const k in p.stages)p.stages[k]=0;p.accuracyStages={accuracy:0,evasion:0};});
  st.b.stages.spe=t.bf?6:-6;st.b.stages.def=st.b.stages.spd=6;if(t.bhp)st.b.currentHp=t.bhp;
  const v={...st.a.volatile.active};delete v.confusion;delete v.attract;delete v.taunt;if(t.conf)v.confusion={turnsRemaining:4,turnsElapsed:0};st.a.volatile={active:v};
  st.b.substituteHp=t.sub;if(t.st)st.a.status={condition:t.st,turnsElapsed:0};
  st.weather=t.w===1?"쾌청":t.w===2?"비":undefined;st.weatherTurnsRemaining=t.w?5:undefined;st.field=undefined;st.fieldTurnsRemaining=undefined;
  const out=rt.runTurn(st,{kind:"move",move:M(t.a)},{kind:"move",move:M(t.b)},()=>t.r);
  const s=out.nextState??out.partialResult??out.state;const acts=(out.result??out.partialResult)?.actions??[];const mine=acts.filter(x=>x.actor==="a"&&!x.blockedReason&&(x.damage>0||x.hitSubstitute||x.disguiseBroke));
  const na=s?.a;const land=(out.result?.endOfTurn??[]).some(x=>x.futureSightMoveName&&x.damage>0);const cnt=mine.length?na?.lastMoveStreak??-1:0;got.push(land?cnt+'+도착'+(na.lastMoveStreak??1):cnt);
  if(process.env.LOG)console.log(n,acts.map(x=>x.actor+":"+x.move.name+"/"+(x.blockedReason??x.hit)+"/"+x.damage).join(" "));
  if(!out.nextState||na.currentHp<=0||s.b.currentHp<=0||na.slot.pokemonId!==id||out.nextState.winner){got.push("끝");break;} st=out.nextState;
 }}catch(e){got.push("오류 "+e.message.slice(0,60));err++}
 const w=sd[n]??[];const c=x=>JSON.stringify(x);const len=Math.min(got.filter(x=>x!=="끝").length,w.filter(x=>x!=="끝").length);
 const ok=!c(w).includes("오류")&&!c(got).includes("오류")&&c(got.slice(0,len))===c(w.slice(0,len));if(!ok){bad++;}
 if(!ok||process.env.ALL)console.log(ok?"  ":"X ",n,"| SD",c(w),"| 엔진",c(got));}
console.log(root0,"불일치",bad,"/",S.length,"오류",err);await server.close();
