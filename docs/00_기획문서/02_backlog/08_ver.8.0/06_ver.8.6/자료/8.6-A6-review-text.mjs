// node 8.6-A6-review-text.mjs <poke-builder>  → 행동 로그를 실제 화면 컴포넌트로 렌더한 문구
import {pathToFileURL} from "node:url";import path from "node:path";import {createRequire} from "node:module";
const root=path.resolve(process.argv[2]);const {createServer}=await import(pathToFileURL(root+"/node_modules/vite/dist/node/index.js"));
const q=createRequire(root+"/package.json");const React=q("react"),{renderToStaticMarkup}=q("react-dom/server");
const s=await createServer({root,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom",logLevel:"error"});const L=p=>s.ssrLoadModule(p);
const data=await L("/src/lib/data.ts"),bs=await L("/src/lib/battle/state.ts"),rt=await L("/src/lib/battle/runTurn.ts"),{ActionEffectLines}=await L("/src/components/turnLog/ActionEffectLines.tsx");
const pts={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};
const R=[["일반","잠만보","두꺼운지방"],["클리어바디","잠만보","클리어바디"],["플라워베일(풀)","메가니움","플라워베일"],["미러아머","잠만보","미러아머"],["미러아머+방패 하양허브","잠만보","미러아머",{ib:"하양허브"}],["오기","잠만보","오기"],["오기+방패 흉내허브","잠만보","오기",{ib:"흉내허브"}],["승기","잠만보","승기"],["승기+하양허브","잠만보","승기",{ia:"하양허브"}],["심술꾸러기","잠만보","심술꾸러기"],["심술꾸러기 +6","잠만보","심술꾸러기",{v:6}],["공격 -6","잠만보","두꺼운지방",{v:-6}],["오기 +6","잠만보","오기",{v:6}],["관통드릴","잠만보","관통드릴"],
["일루전(대도각참 위장)","조로아크","일루전",{sp2:"대도각참"}],["일루전 공격 -6","조로아크","일루전",{sp2:"대도각참",v:-6}],
["토치카","잠만보","두꺼운지방",{k:["더시마사리","토치카"]}],["토치카 x 강철","아머까오","프레셔",{k:["더시마사리","토치카"]}],["니들가드","잠만보","두꺼운지방",{k:["브리가론","니들가드"]}],["니들가드 x 매직가드","잠만보","매직가드",{k:["브리가론","니들가드"]}],["비접촉","잠만보","두꺼운지방",{m:"지진"}]];
const name=id=>data.getPokemon(id)?.name;
for(const [n,sp,ab,o={}] of R){const m=data.getMove(o.m??"깨물어부수기"),[kp,km]=o.k??["킬가르도","킹실드"],kv=data.getMove(km),f=data.getMove("광합성");
 const mk=(p,a,i,v)=>({pokemonId:p,moves:[v.id,null,null,null],ability:a,item:i??null,nature:null,points:pts});
 let st=bs.createBattleState({a:{slots:[mk(sp,ab,o.ia,m),mk(o.sp2??"핫삼","오기",null,f)],movesList:[[m],[f]]},b:{slots:[mk(kp,kp==="킬가르도"?"배틀스위치":"두꺼운지방",o.ib,kv),mk("핫삼","테크니션",null,f)],movesList:[[kv],[f]]}});
 if(o.v)st.a.stages={...st.a.stages,atk:o.v};
 const r=rt.runTurn(st,{kind:"move",move:m},{kind:"move",move:kv},()=>0.5);const w=[];const walk=x=>{if(x&&typeof x==="object"){if(x.actorPokemonId&&x.actor==="a"&&x.move){w.push(x);return}Object.values(x).forEach(walk)}};const {nextState,...rest}=r;walk(rest);
 const a=w[0];const h=renderToStaticMarkup(React.createElement(ActionEffectLines,{action:a,actorName:name(a.actorPokemonId),defenderName:name(a.defenderPokemonId)}));
 console.log(`[${n}] a공격 ${nextState.a.stages.atk} b공격 ${nextState.b.stages.atk}\n   `+h.replace(/<\/div>/g," / ").replace(/<[^>]+>/g,""));}
// 위협을 받은 일루전
{const f=data.getMove("광합성");const mk=(p,a)=>({pokemonId:p,moves:["광합성",null,null,null],ability:a,item:null,nature:null,points:pts});
 const st=bs.createBattleState({a:{slots:[mk("조로아크","일루전"),mk("대도각참","오기")],movesList:[[f],[f]]},b:{slots:[mk("윈디","위협"),mk("핫삼","테크니션")],movesList:[[f],[f]]}});console.log("[위협 → 위장한 조로아크]",st.a.illusionAs,JSON.stringify(st.entryAnnouncements));}
await s.close();process.exit(0);
