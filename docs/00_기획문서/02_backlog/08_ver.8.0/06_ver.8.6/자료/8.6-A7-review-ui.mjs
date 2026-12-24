// node 8.6-A7-review-ui.mjs <poke-builder>  → 아바타 배경·문구·AI 확인
import {pathToFileURL} from "node:url";import path from "node:path";import {createRequire} from "node:module";
const root=path.resolve(process.argv[2]);const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const q=createRequire(root+"/package.json");const React=q("react"),{renderToStaticMarkup}=q("react-dom/server");
const s=await createServer({root,cacheDir:"/tmp/vcu"+process.pid,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>s.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts"),{ActionEffectLines}=await L("/src/components/turnLog/ActionEffectLines.tsx"),{PokemonAvatar}=await L("/src/components/PokemonAvatar.tsx"),sm=await L("/src/lib/battle/ai/statusMoveEffects.ts"),uc=await L("/src/lib/battle/ai/usageConditions.ts");
for(const t of [[],["고스트"],["불꽃","고스트"]])console.log("아바타",JSON.stringify(t),renderToStaticMarkup(React.createElement(PokemonAvatar,{pokemon:data.getPokemon("윈디"),size:38,gradientTypes:t})).match(/style="[^"]*"/)?.[0]);
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0},M=n=>data.getMove(n),nm=id=>data.getPokemon(id)?.name;
const mk=(p,a,m)=>({pokemonId:p,moves:[...m,null,null,null].slice(0,4),ability:a,item:null,nature:null,points:pts});
let st=bs.createBattleState({a:{slots:[mk("윈디","위협",["불사르기","광합성"])],movesList:[[M("불사르기"),M("광합성")]]},b:{slots:[mk("팬텀","저주받은바디",["미러타입","광합성"])],movesList:[[M("미러타입"),M("광합성")]]}});
for(const [x,y] of [["불사르기","광합성"],["불사르기","미러타입"]]){const r=rt.runTurn(st,{kind:"move",move:M(x)},{kind:"move",move:M(y)},()=>0.5);
 for(const a of r.result.actions){const h=renderToStaticMarkup(React.createElement(ActionEffectLines,{action:a,actorName:nm(a.actorPokemonId),defenderName:nm(a.defenderPokemonId)}));console.log(nm(a.actorPokemonId),a.move.name,"|",a.blockedReason??"","실패표시",!!a.typeChangeFailed,"복사",JSON.stringify(a.copiedTypes),"|",h.replace(/<\/div>/g," / ").replace(/<[^>]+>/g,""));}st=r.nextState;}
console.log("AI 불사르기 막힘",uc.isUsageBlocked(st,st.a,M("불사르기"),st.b),"타입",st.a.types,st.b.types);

st.b.types=["고스트","독"];st.a.types=[];console.log("AI 미러타입 → 무타입 상대, 실패로 봄:",sm.effectMoveFails(st,"b",M("미러타입")));
await s.close();process.exit(0);
