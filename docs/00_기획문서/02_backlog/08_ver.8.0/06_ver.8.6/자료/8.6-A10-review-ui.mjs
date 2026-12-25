import {pathToFileURL} from "node:url";import path from "node:path";import {createRequire} from "node:module";import fs from "node:fs";
const root=path.resolve(process.argv[2]);const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const q=createRequire(root+"/package.json");const React=q("react"),{renderToStaticMarkup}=q("react-dom/server");
const sv=await createServer({root,cacheDir:"/tmp/vcu"+process.pid,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>sv.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts"),{ActionEffectLines}=await L("/src/components/turnLog/ActionEffectLines.tsx");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},M=n=>data.getMove(n),nm=id=>data.getPokemon(id)?.name;const G={};
for(const [sf,df] of [["s5","sd5x"],["s6","sd6"]]){const S=JSON.parse(fs.readFileSync(sf+".json")),sd=JSON.parse(fs.readFileSync(df+".json"));
for(const s of S){const w=sd[s.n];if(!w||w.err||/일루전/.test(s.n))continue;try{
 const mk=o=>({pokemonId:o.sp,moves:[...o.mv,null,null,null].slice(0,4),ability:o.ab,item:o.it??null,nature:null,points:pts,gender:o.gd==="F"?"female":"male"});
 let st=bs.createBattleState({a:{slots:s.a.map(mk),movesList:s.a.map(o=>o.mv.map(M))},b:{slots:s.b.map(mk),movesList:s.b.map(o=>o.mv.map(M))}});
 for(let i=0;i<Math.min(w.length,s.t.length);i++){const t=s.t[i];for(const k of "ab"){if(t[k+"hp"])st[k].currentHp=t[k+"hp"];if(t[k+"sub"])st[k].substituteHp=40;if(t[k+"st"]&&!st[k].status.condition)st[k].status={condition:{par:'paralysis',slp:'sleep',brn:'burn',frz:'freeze',tox:'badly-poisoned'}[t[k+"st"]],turnsElapsed:1};
   for(const [x,v] of Object.entries(t[k+"stg"]??{})){if(x==="accuracy"||x==="evasion")st[k].accuracyStages={...st[k].accuracyStages,[x]:v};else st[k].stages={...st[k].stages,[x]:v};}}
  const o=rt.runTurn(st,{kind:"move",move:M(t.a)},{kind:"move",move:M(t.b)},()=>t.r??s.r??0.5);
  const a=o.result.actions.find(a=>a.actor==="a");if(a?.effectFailed){
   const txt=renderToStaticMarkup(React.createElement(ActionEffectLines,{action:a,actorName:"나",defenderName:"상대"})).replace(/<\/div>|<br\/>/g," / ").replace(/<[^>]+>/g,"").replaceAll(a.move.name,"○○");
   const lg=w[i].log;const p=lg.findIndex(l=>l.startsWith("|move|p1a"));let e=lg.findIndex((l,j)=>j>p&&l.startsWith("|move|"));if(e<0)e=lg.length;
   const m=lg.slice(p+1,e).filter(l=>!/-damage|-heal|\|-start\|p2a: Snorlax\|confusion$/.test(l)).map(l=>l.replace(/p\da: [A-Za-z' ]+/g,"X").replace(/\|(atk|def|spa|spd|spe|accuracy|evasion)\b/g,"|능력")).filter((x,j,A)=>A.indexOf(x)===j).join(" ");
   const key=m+"  ⇒  "+txt;(G[key]??=new Map()).set(a.move.name+"("+s.n.split("|").slice(1).join("|")+")",1);}
  if(!o.nextState)break;st=o.nextState;if(st.winner)break;}
}catch(e){}}}
for(const [k,v] of Object.entries(G).sort((a,b)=>b[1].size-a[1].size))console.log(v.size,k,"<<",[...v.keys()].slice(0,3).join(", "));
await sv.close();process.exit(0);
