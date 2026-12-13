// node fix79-review-ev.mjs <프로젝트 루트> — 평가기 직접 호출(①③④⑤⑦⑧)·방어 역산(⑨)
const ROOT=process.argv[2];
const { createServer } = await import(ROOT+"/node_modules/vite/dist/node/index.js");
const server = await createServer({ root: ROOT, server:{middlewareMode:true,hmr:false}, appType:"custom", logLevel:"error" });
try {
  const data=await server.ssrLoadModule("/src/lib/data.ts");
  const ev=await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const di=await server.ssrLoadModule("/src/lib/defenseInference.ts");
  const df=await server.ssrLoadModule("/src/lib/damageFormula.ts");
  const P0={hp:0,atk:0,def:0,spa:0,spd:0,spe:0};
  const slot=(sp,ab,item)=>({pokemonId:sp,moves:["탁쳐서떨구기",null,null,null],ability:ab,item,nature:null,points:{...P0}});
  const KO=data.getMove("탁쳐서떨구기");
  const row=(name,att,def,opt={})=>{ const r=ev.evaluateSlotMatchup(att,KO,def,opt); const p=r?.damageParts;
    const hp=ev.evaluateSlotMatchup?0:0; let range=null;
    if(p){ const defStat=r.defenseStat; const lo=df.integerHitDamage(p,p.hitPowers[0],defStat,0.85); const hi=df.integerHitDamage(p,p.hitPowers[0],defStat,1); range=[lo,hi]; }
    return [name,p?.hitPowers?.[0]??null,range?range.join("~"):null,r?.koChance??null,r?Math.round(r.offensePower):null]; };
  const G=slot("한카리아스","까칠한피부",null);
  const rows=[
    row("①a 잠만보 도구없음",G,slot("잠만보","먹보",null)),
    row("①b 잠만보 신비의물방울",G,slot("잠만보","먹보","신비의물방울")),
    row("③ 잠만보 도구 미지정(null)",G,slot("잠만보","먹보",null)),
    row("④ 자뭉열매 소모됨",G,slot("잠만보","먹보","자뭉열매"),{defenderItemConsumed:true}),
    row("④c 자뭉열매 소모 전",G,slot("잠만보","먹보","자뭉열매")),
    row("⑤ 제 종 메가스톤(한카리아스나이트)",G,{...slot("한카리아스","모래숨기","한카리아스나이트")}),
    row("⑤c 한카리아스 도구없음",G,slot("한카리아스","모래숨기",null)),
    row("⑤' 남의 종 메가스톤(잠만보+한카리아스나이트)",G,slot("잠만보","먹보","한카리아스나이트")),
    row("⑦ 점착+신비의물방울",G,slot("잠만보","점착","신비의물방울")),
    row("⑥ 핫삼 테크니션 → 신비의물방울",slot("핫삼","테크니션",null),slot("잠만보","먹보","신비의물방울")),
    row("⑥c 핫삼 테크니션 → 도구없음",slot("핫삼","테크니션",null),slot("잠만보","먹보",null)),
    row("P2 나이킹 단단한발톱 → 신비의물방울",slot("나이킹","단단한발톱",null),slot("잠만보","먹보","신비의물방울")),
    row("UI 한카리아스 → 이어롭(서투름)+신비의물방울",G,slot("이어롭","서투름","신비의물방울")),
  ];
  const out={rows};
  // ⑨ 방어 역산: 실제 피해 77(→ 잠만보 235 중), 연속 2회(77, 52)
  const pct=(hp)=>di.displayPercent(hp,235);
  const inf=(item,obs)=>{ const r=di.inferDefense({attacker:G,defender:{...slot("잠만보","먹보",item)},observations:obs,tolerance:0},false); return r?{status:r.status,feasible:r.feasible,hp:r.hp,def:r.def}:null; };
  const o1={move:KO,critical:false,before:100,after:pct(235-77)};
  const o2={move:KO,critical:false,before:pct(235-77),after:pct(235-77-52)};
  out.inf={
    "⑨a 1회(77) 도구 가정 신비의물방울":inf("신비의물방울",[o1]),
    "⑨b 1회(77) 도구 가정 없음":inf(null,[o1]),
    "⑨c 연속 2회(77·52) 도구 가정 신비의물방울":inf("신비의물방울",[o1,o2]),
    obs:[o1.after,o2.after],
  };
  console.log(JSON.stringify(out));
} finally { await server.close(); }
