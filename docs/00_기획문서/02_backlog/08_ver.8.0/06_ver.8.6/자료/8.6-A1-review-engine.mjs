import {createRequire} from "node:module"; import {pathToFileURL} from "node:url"; import fs from "node:fs";
const root=process.argv[2]; const {createServer}=await import(pathToFileURL(createRequire(root+"/package.json").resolve("vite")).href.replace("index.cjs","dist/node/index.js"));
const {S}=await import("./8.6-A1-review-scenes.mjs"); const sd=JSON.parse(fs.readFileSync(new URL("./8.6-A1-review-sd.json",import.meta.url)));
const server=await createServer({root,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});
const L=(p)=>server.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0}; let bad=0;
for(const [n,A,B,o={}] of S){ try{
 const mk=(x,mv)=>({pokemonId:x.sp[0],moves:[mv,null,null,null],ability:x.ab[0],item:x.it?.[0]??null,nature:null,points:pts});
 for(const x of [A,B]){if(!data.getPokemon(x.sp[0]))throw Error("종 없음 "+x.sp[0]);if(!data.getAbility(x.ab[0]))throw Error("특성 없음 "+x.ab[0]);if(x.it&&!data.getItem(x.it[0]))throw Error("도구 없음 "+x.it[0]);}
 const mvB=data.getMove(B.mv[0]);if(!mvB)throw Error("기술 없음 "+B.mv[0]);
 const R=mk({sp:["해피너스"],ab:["자연회복"]},"칼춤"); const R1=data.getPokemon("해피너스")?R:mk({sp:["잠만보"],ab:["두꺼운지방"]},"칼춤");
 const t=(m)=>o.last?[m]:[m,R1]; const mvs=(k)=>o.last?[[k]]:[[k],[data.getMove("칼춤")]];
 const st=bs.createBattleState({a:{slots:t(mk(A,"칼춤")),movesList:mvs(data.getMove("칼춤"))},b:{slots:t(mk(B,B.mv[0])),movesList:mvs(mvB)}});
 if(A.hp)st.a.currentHp=A.hp;if(B.hp)st.b.currentHp=B.hp;if(B.sub)st.b.substituteHp=B.sub;
 st.a.accuracyStages.accuracy=6; if(o.tank)st.a.stages.def=6;
 st.b.stages.spe=B.fast?6:-6;
 const out=rt.runTurn(st,{kind:"move",move:bs.STRUGGLE_MOVE},{kind:"move",move:mvB},()=>0.999);
 const x=out.result.actions.find(v=>v.actor==="a"); const f=out.nextState.sideA.party[0]; const s=sd[n];
 const got={rec:x?.selfDamage??null,hp:f.currentHp,win:out.nextState.winner??out.result.winner??""}; const sum=s.recoil.reduce((p,c)=>p+c,0);
 const fb=out.nextState.sideB.party[0];const ST={poison:'psn',burn:'brn',paralysis:'par'};const ex=[f.stages.atk,f.stages.spe,ST[f.status.condition]??'',f.effectiveAbilityId,fb.currentHp];const xd=f.currentHp>0&&[0,1,2,4].some(k=>ex[k]!==s.x[k])?' 차이:'+JSON.stringify([ex,s.x]):'';const ok=got.hp===s.hp&&!xd; const okr=(got.rec??0)===sum; if(!ok)bad++;
 console.log(ok?(okr?"  ":"~ "):"X ",n,"| 엔진 반동",got.rec,"HP",got.hp,got.win,"| SD",sum,s.hp,s.win,xd,"|",x?.blockedReason??"",out.result.actions.map(v=>v.actor).join(""));
 }catch(e){console.log("!! ",n,e.message)} }
console.log("불일치",bad,"/",S.length); await server.close();
