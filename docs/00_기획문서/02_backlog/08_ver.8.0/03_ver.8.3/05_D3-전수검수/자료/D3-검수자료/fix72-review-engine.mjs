// node en72.mjs <프로젝트 루트>
const ROOT=process.argv[2];
const { createServer } = await import(ROOT+"/node_modules/vite/dist/node/index.js");
import { createRequire } from "module"; const require=createRequire(import.meta.url);
const { S } = require("./fix72-review-scen.cjs");
const server = await createServer({ root: ROOT, server:{middlewareMode:true,hmr:false}, appType:"custom", logLevel:"error" });
try {
  const data=await server.ssrLoadModule("/src/lib/data.ts");
  const state=await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt=await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md=await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const pts=()=>({hp:0,atk:0,def:0,spa:0,spd:0,spe:0});
  const mon=(x)=>({slot:{pokemonId:x.sp[0],moves:[x.mv[0],null,null,null],ability:x.ab[0],item:x.item?x.item[0]:null,nature:null,points:pts()},moves:[data.getMove(x.mv[0])]});
  const out={};
  for(const [id,a,d] of S){
    for (const x of [a,d]) { if(!data.getPokemon(x.sp[0])||!data.getAbility(x.ab[0])||(x.item&&!data.getItem(x.item[0]))||!data.getMove(x.mv[0])) throw new Error("missing "+JSON.stringify(x)); }
    const A=mon(a), D=mon(d);
    let st=state.createBattleState({a:{slots:[A.slot],movesList:[A.moves]},b:{slots:[D.slot],movesList:[D.moves]}});
    st.a.accuracyStages={accuracy:6,evasion:0};
    // AI 예측(행동 전 상태)
    let ai=null; try { const e=md.estimateMoveHits({state:st,attacker:st.a,defender:st.b,defenderSide:st.sideB,attackerMovesSecond:false},A.moves[0]); ai=e?Math.round(e.damageFraction*st.b.maxHp*10)/10:null; } catch(e){ ai="err "+e.message; }
    const d0=st.b.currentHp, a0=st.a.currentHp;
    const o=rt.runTurn(st,{kind:"move",move:A.moves[0]},{kind:"move",move:D.moves[0]},()=>0.999);
    const n=o.nextState??o.partialResult;
    out[id]={dLost:d0-n.b.currentHp,dHp:n.b.currentHp,dMax:n.b.maxHp,dItem:n.b.currentItemId??null,aItem:n.a.currentItemId??null,aLost:a0-n.a.currentHp,aiMeanDmg:ai};
  }
  console.log(JSON.stringify(out));
} finally { await server.close(); }
