// node 8.6-A6-review-engine.mjs <poke-builder> scenes.json sd.json out.json
import {createRequire} from "node:module";import {pathToFileURL} from "node:url";import path from "node:path";import fs from "node:fs";
const [,,root0,sc,sdf,outf]=process.argv;const root=path.resolve(root0);
const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const S=JSON.parse(fs.readFileSync(sc)),sd=JSON.parse(fs.readFileSync(sdf)),AB=JSON.parse(fs.readFileSync("ab.json"));
const server=await createServer({root,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>server.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};const M=n=>{const m=data.getMove(n);if(!m)throw Error("기술 "+n);return m};
const ST={par:'paralysis',slp:'sleep',psn:'poison',brn:'burn'};
const O={};const bad=[];let err=0;const errs={};
for(const s of S){const got=[];try{
 const u=k=>{const l=[...new Set(s.t.map(t=>t[k]).filter(m=>m!=="교체"))];return (l.length?l:["광합성"]).map(M)};
 const mk=(o,k)=>{if(!data.getPokemon(o.sp)||!data.getAbility(o.ab))throw Error("없음 "+o.sp+o.ab);if(o.it&&!data.getItem(o.it))throw Error("도구 "+o.it);return{pokemonId:o.sp,moves:[u(k)[0].id,null,null,null],ability:o.ab,item:o.it??null,nature:null,points:pts,gender:o.g==='M'?'male':o.g==='F'?'female':null}};
 const side=k=>({slots:s[k].map(o=>mk(o,k)),movesList:s[k].map(()=>u(k))});
 let st=bs.createBattleState({a:side("a"),b:side("b")});
 const sn=(f,k)=>({sp:s[k].findIndex(o=>o.sp===f.slot.pokemonId),bo:[f.stages.atk,f.stages.def,f.stages.spa,f.stages.spd,f.stages.spe,f.accuracyStages.accuracy,f.accuracyStages.evasion].join(),ab:AB[f.effectiveAbilityId]??f.effectiveAbilityId,it:f.currentItemId&&!f.itemConsumed?1:0,hp:f.currentHp});
 const log=[...(st.entryAnnouncements??[])];
 if(!s.t.length)got.push({a:sn(st.a,"a"),b:sn(st.b,"b")});
 for(const t of s.t){const r=t.r??s.r??0.5;
  for(const k of ["a","b"]){if(t[k+'hp'])st[k].currentHp=t[k+'hp'];if(t[k+'st'])st[k].status={condition:ST[t[k+'st']],turnsElapsed:0};}
  if(t.bo)for(const k of ['a','b'])for(const x in t.bo[k]??{})(x==="accuracy"||x==="evasion"?st[k].accuracyStages:st[k].stages)[x]=t.bo[k][x];
  const act=(m,k)=>m==="교체"?{kind:"switch",toIndex:1}:{kind:"move",move:M(m),...(t[k+'mega']?{mega:true}:{})};
  let o=rt.runTurn(st,act(t.a,'a'),act(t.b,'b'),()=>r);let c=0;
  while('awaitingSelfSwitch' in o&&c++<4)o=rt.resumeTurn(o._ctx,1);
  if(!o.nextState){got.push("중단 "+Object.keys(o));break;}
  st=o.nextState;
  if(process.env.TXT){const w=(x)=>{if(typeof x==='string'){if(/편승|흉내/.test(x))log.push(x)}else if(x&&typeof x==='object')Object.values(x).forEach(w)};const {nextState,...rest}=o;w(rest)}
  got.push({a:sn(st.a,"a"),b:sn(st.b,"b")});if(st.winner)break;
 }
 if(process.env.TXT)console.log(s.n,'|',log.filter(x=>/편승|흉내/.test(x)).join(' // '));
 }catch(e){got.push("오류 "+e.message.slice(0,90));errs[e.message.slice(0,90)]=1;err++}
 O[s.n]=got;if(process.env.TURNS)console.log(JSON.stringify(got));const w=sd[s.n];if(!w||w.err||got.some(x=>typeof x==="string")){continue}
 const i=Math.min(w.length,got.length)-1;const d=[];
 for(const k of ["a","b"]){const x=w[i][k],y=got[i][k];if(x.hp===0||y.hp===0){if((x.hp===0)!==(y.hp===0))d.push(k+".hp0");continue;}for(const f of ["sp","bo","ab","it"])if(x[f]!==y[f]&&!(f==="ab"&&y[f]==null))d.push(`${k}.${f} SD ${x[f]} / 엔진 ${y[f]}`)}
 if(d.length)bad.push(s.n+" :: "+d.join("; "));
}
if(!process.env.QUIET)console.log(bad.join("\n"));fs.writeFileSync(outf??"/dev/null",JSON.stringify(bad));
const cmp=S.filter(s=>sd[s.n]&&!sd[s.n].err&&!O[s.n].some(x=>typeof x==="string")).length;
console.log(root0,"불일치",bad.length,"/ 비교",cmp,"/ 전체",S.length,"오류",err,Object.keys(errs).slice(0,20).join(" / "));await server.close();process.exit(0);
