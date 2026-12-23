// 공격기 전수: 모든 공격기를 [맞힘 ×4], [맞힘, 상대 방어, 맞힘, 맞힘]
import fs from "node:fs"; const m=JSON.parse(fs.readFileSync(process.argv[2]+"/src/data/moves.json"));
const S=[]; for(const x of m) if(x.category!=="status"){ const f=(o)=>[0,1,2,3].map(i=>({a:x.id,b:"칼춤",r:0.5,...(i===1?o:{})}));
 S.push(["전수 "+x.id,f({})],["전수 방어 "+x.id,f({b:"방어",bf:1})],["전수 마비 "+x.id,f({st:"paralysis",r:0})]); }
fs.writeFileSync(new URL("./all.mjs",import.meta.url),"export const S="+JSON.stringify(S));
// 전 기술 끼움: 누르기 → X → 누르기 → 누르기
const t=(a)=>({a,b:"칼춤",r:0.5});
fs.writeFileSync(new URL("./mid.mjs",import.meta.url),"export const S="+JSON.stringify(m.map(x=>["끼움 "+x.id,[t("누르기"),t(x.id),t("누르기"),t("누르기")],{known:["누르기","칼춤"]}])));
