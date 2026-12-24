// node 8.6-A7-review-engine.mjs <poke-builder> scenes.json sd.json [bad.json]
import {pathToFileURL} from "node:url";import path from "node:path";import fs from "node:fs";
const [,,root0,sc,sdf,outf]=process.argv;const root=path.resolve(root0);
const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const S=JSON.parse(fs.readFileSync(sc)),sd=JSON.parse(fs.readFileSync(sdf));
const server=await createServer({root,cacheDir:"/tmp/vc-"+path.basename(root)+process.pid,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>server.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};const M=n=>{const m=data.getMove(n);if(!m)throw Error("기술 "+n);return m};
const ST={par:'paralysis',slp:'sleep',psn:'poison',brn:'burn',frz:'freeze',tox:'badly-poisoned'},SH=Object.fromEntries(Object.entries(ST).map(([a,b])=>[b,a]));
const bad={};let n=0,err={};
for(const s of S){const w=sd[s.n];if(!w||w.err)continue;const got=[];try{
 const mk=o=>{if(!data.getPokemon(o.sp)||!data.getAbility(o.ab))throw Error("없음 "+o.sp+" "+o.ab);if(o.it&&!data.getItem(o.it))throw Error("도구 "+o.it);return{pokemonId:o.sp,moves:[...o.mv.map(m=>M(m).id),null,null,null].slice(0,4),ability:o.ab,item:o.it??null,nature:null,points:pts,gender:'male'}};
 const side=k=>({slots:s[k].map(mk),movesList:s[k].map(o=>o.mv.map(M))});
 let st=bs.createBattleState({a:side("a"),b:side("b")});
 const sn=(f,k)=>({sp:s[k].findIndex(o=>o.sp===f.slot.pokemonId),ty:[...f.types].sort().join('/')||'-',st:SH[f.status.condition]??f.status.condition??'-',hp:f.currentHp,sub:f.substituteHp?1:0,pp:f.remainingPp});
 for(const t of s.t){const r=t.r??s.r??0.5;
  for(const k of ["a","b"]){if(t[k+'hp'])st[k].currentHp=t[k+'hp'];if(t[k+"st"]&&!st[k].status.condition)st[k].status={condition:ST[t[k+'st']],turnsElapsed:1};}
  const act=(m,k)=>m==="교체"?{kind:"switch",toIndex:(k==='a'?st.sideA:st.sideB).activeIndex?0:1}:{kind:"move",move:M(m)};
  let o=rt.runTurn(st,act(t.a,'a'),act(t.b,'b'),()=>r);
  if(!o.nextState){got.push(null);break;}
  if(process.env.LOG)console.log(s.n,JSON.stringify(o.result.actions.map(a=>[a.actor,a.move.name,a.blockedReason,a.damage,a.lostTypeAfterUse,a.typeChangeFailed,a.selfCuredStatus])));
  st=o.nextState;got.push({a:sn(st.a,"a"),b:sn(st.b,"b")});if(st.winner||st.a.currentHp<=0||st.b.currentHp<=0)break;
 }}catch(e){err[e.message.slice(0,90)]=(err[e.message.slice(0,90)]??0)+1;continue}
 n++;
 out:for(let i=0;i<Math.min(w.length,got.length);i++){if(!got[i])break;const d=[];
  for(const k of ["a","b"]){const x=w[i][k],y=got[i][k];if(x.hp===0||y.hp===0){if((x.hp===0)!==(y.hp===0))d.push(`${k}.기절 SD ${x.hp} / 엔진 ${y.hp}`);continue;}
   for(const f of ["sp","ty","st","sub","hp"])if(x[f]!==y[f])d.push(`${k}.${f} SD ${x[f]} / 엔진 ${y[f]}`);
   for(const m in y.pp)if(x.pp[m]!==undefined&&x.pp[m]!==y.pp[m])d.push(`${k}.pp ${m} SD ${x.pp[m]} / 엔진 ${y.pp[m]}`);}
  if(d.length){bad[s.n]=`T${i+1} `+d.join("; ");break out;}
 }}
fs.writeFileSync(outf??"/dev/null",JSON.stringify(bad));if(!process.env.QUIET)for(const k in bad)console.log(k,'::',bad[k]);
console.log(root0,"불일치",Object.keys(bad).length,"/ 비교",n,"/ 전체",S.length,"오류",JSON.stringify(err).slice(0,800));await server.close();process.exit(0);
