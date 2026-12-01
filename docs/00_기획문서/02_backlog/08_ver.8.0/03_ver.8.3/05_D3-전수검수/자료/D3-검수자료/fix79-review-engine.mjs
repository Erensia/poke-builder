// node fix79-review-engine.mjs <프로젝트 루트>  — 장면별 runTurn 실제 피해 + 각 턴 직전 AI 예측(estimateMoveHits) + 매직룸 확인
const ROOT=process.argv[2];
const { createServer } = await import(ROOT+"/node_modules/vite/dist/node/index.js");
import { createRequire } from "module"; const require=createRequire(import.meta.url);
const { S } = require("./fix79-review-scen.cjs");
const server = await createServer({ root: ROOT, server:{middlewareMode:true,hmr:false}, appType:"custom", logLevel:"error" });
try {
  const data=await server.ssrLoadModule("/src/lib/data.ts");
  const state=await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt=await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const md=await server.ssrLoadModule("/src/lib/battle/ai/moveDamage.ts");
  const pts=()=>({hp:0,atk:0,def:0,spa:0,spd:0,spe:0});
  const mon=(x)=>{ for(const v of x.mv) if(!data.getMove(v[0])) throw new Error("move "+v[0]); if(!data.getPokemon(x.sp[0])||!data.getAbility(x.ab[0])||(x.item&&!data.getItem(x.item[0]))) throw new Error("missing "+JSON.stringify(x));
    const ids=x.mv.map(v=>v[0]); while(ids.length<4) ids.push(null);
    return {slot:{pokemonId:x.sp[0],moves:ids,ability:x.ab[0],item:x.item?x.item[0]:null,nature:null,points:pts()},moves:x.mv.map(v=>data.getMove(v[0]))}; };
  const out={};
  for(const sc of S){
    const A=mon(sc.a), D=mon(sc.d);
    let st=state.createBattleState({a:{slots:[A.slot],movesList:[A.moves]},b:{slots:[D.slot],movesList:[D.moves]}});
    st.a.accuracyStages={accuracy:6,evasion:0};
    const per=[];
    for(const [ai,di] of sc.turns){
      const mv=A.moves[ai]; let pred=null;
      if(mv.power){ const e=md.estimateMoveHits({state:st,attacker:st.a,defender:st.b,defenderSide:st.sideB,attackerMovesSecond:false},mv);
        pred=e?{dmg:Math.round(e.damageFraction*st.b.maxHp*10)/10,expectedHits:Math.round(e.expected*100)/100,worst:e.worstCase?.count}:null; }
      const d0=st.b.currentHp;
      const o=rt.runTurn(st,{kind:"move",move:mv},{kind:"move",move:D.moves[di]},()=>0.999);
      st=o.nextState??o.partialResult; st.a.accuracyStages={accuracy:6,evasion:0};
      per.push({dLost:d0-st.b.currentHp,dItem:st.b.currentItemId??null,ai:pred,room:st.magicRoomTurnsRemaining??null});
    }
    out[sc.id]=per;
  }
  console.log(JSON.stringify(out));
} finally { await server.close(); }
