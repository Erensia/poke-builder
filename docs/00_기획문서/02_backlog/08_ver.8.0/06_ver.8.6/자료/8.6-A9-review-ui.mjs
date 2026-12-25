// node 8.6-A9-review-ui.mjs <poke-builder> → 타입 변경 문구(턴 카드 렌더)
import {pathToFileURL} from "node:url";import path from "node:path";import {createRequire} from "node:module";
const root=path.resolve(process.argv[2]);const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const q=createRequire(root+"/package.json");const React=q("react"),{renderToStaticMarkup}=q("react-dom/server");
const s=await createServer({root,cacheDir:"/tmp/vcu"+process.pid,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>s.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts"),{BattleTurnLog}=await L("/src/components/BattleTurnLog.tsx");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},M=n=>data.getMove(n);
const mk=(p,a,m)=>({slots:[{pokemonId:p,moves:[...new Set(m),null,null,null].slice(0,4),ability:a,item:null,nature:null,points:pts}],movesList:[[...new Set(m)].map(M)]});
for(const [n,p,a,t] of [["화염볼→무릎차기","에이스번","리베로",[["화염볼","흑안개"],["무릎차기","흑안개"]]],["사이코필드 전광석화","에이스번","리베로",[["화염볼","사이코필드"],["전광석화","흑안개"]]],["솔라빔 준비·발사","마스카나","변환자재",[["솔라빔","흑안개"],["솔라빔","흑안개"]]],["빗나간 무릎차기","에이스번","리베로",[["무릎차기","흑안개",0.95]]],["HP 가득 잠자기","에이스번","리베로",[["잠자기","흑안개"]]],["안 맞은 카운터","에이스번","리베로",[["카운터","흑안개"]]]]){
 let st=bs.createBattleState({a:mk(p,a,t.map(x=>x[0])),b:mk("잠만보","두꺼운지방",t.map(x=>x[1]))});
 t.forEach(([x,y,r=0.5],i)=>{const o=rt.runTurn(st,{kind:"move",move:M(x)},{kind:"move",move:M(y)},()=>r);st=o.nextState;
 console.log(`[${n}] T${i+1} |`,renderToStaticMarkup(React.createElement(BattleTurnLog,{log:[o.result]})).replace(/<\/div>|<br\/>/g," / ").replace(/<[^>]+>/g,"").replace(/( \/ ?)+/g," / "));});}
await s.close();process.exit(0);
