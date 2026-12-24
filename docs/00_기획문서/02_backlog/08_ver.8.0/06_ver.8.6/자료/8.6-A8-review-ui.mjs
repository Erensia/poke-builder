// node 8.6-A8-review-ui.mjs <poke-builder> → 방어·칼춤 턴의 화면 문구
import {pathToFileURL} from "node:url";import path from "node:path";import {createRequire} from "node:module";
const root=path.resolve(process.argv[2]);const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const q=createRequire(root+"/package.json");const React=q("react"),{renderToStaticMarkup}=q("react-dom/server");
const s=await createServer({root,cacheDir:"/tmp/vcu"+process.pid,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>s.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts"),{ActionEffectLines}=await L("/src/components/turnLog/ActionEffectLines.tsx");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},M=n=>data.getMove(n),nm=id=>data.getPokemon(id)?.name;
const mk=(p,a,m)=>({slots:[{pokemonId:p,moves:[...m,null,null,null].slice(0,4),ability:a,item:null,nature:null,points:pts}],movesList:[m.map(M)]});
for(const [x,sp,ab,y] of [["방어","잠만보","두꺼운지방","흑안개"],["방어","타부자고","황금몸","누르기"],["칼춤","타부자고","황금몸","누르기"],["스텔스록","타부자고","황금몸","누르기"],["도깨비불","타부자고","황금몸","누르기"],["울부짖기","타부자고","황금몸","누르기"]]){
 const st=bs.createBattleState({a:mk("파라블레이즈","타오르는불꽃",[x]),b:mk(sp,ab,[y])});
 const r=rt.runTurn(st,{kind:"move",move:M(x)},{kind:"move",move:M(y)},()=>0.2);const a=r.result.actions.find(a=>a.actor==="a");
 console.log(`${x} → ${sp}(${ab}) |`,renderToStaticMarkup(React.createElement(ActionEffectLines,{action:a,actorName:nm(a.actorPokemonId),defenderName:nm(a.defenderPokemonId)})).replace(/<\/div>|<br\/>/g," / ").replace(/<[^>]+>/g,""));}
await s.close();process.exit(0);
