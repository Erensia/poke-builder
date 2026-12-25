// node 8.6-A6-review-gen.mjs <poke-builder> → k1.json
import fs from "fs";const J=f=>JSON.parse(fs.readFileSync(process.argv[2]+"/src/data/"+f+".json"));
const MV=J("moves"),AB=J("abilities").map(a=>a.id);const has=m=>MV.some(x=>x.id===m);
const Z={sp:"잠만보",ab:"두꺼운지방"},C={sp:"아머까오",ab:"프레셔"},G={sp:"타부자고",ab:"황금몸"},K={sp:"킬가르도",ab:"배틀스위치"},I="광합성",KS="킹실드";const T=(a,b,o={})=>({a,b,...o});
const M=["깨물어부수기","누르기","더블어택","스위프뺨치기","무릎차기","유턴","인파이트","역린","탁쳐서떨구기","지진","섀도볼","씨뿌리기","막말내뱉기"].filter(has);console.log(M.join());
const KEY=["두꺼운지방","클리어바디","하얀연기","괴력집게","플라워베일","미러아머","오기","승기","심술꾸러기","단순","날카로운눈","부풀린가슴","원격","편승","틀깨기","파수견","주눅","정신력"].filter(a=>AB.includes(a));
const S=[];const P=(n,a,b,t)=>S.push({n,a:[a,C],b:[b,G],t});
for(const m of M)for(const ab of AB)for(const sp of ["잠만보","메가니움"])P(`전수|${m}|${ab}|${sp}`,{sp,ab},K,[T(m,KS)]);
const its=[null,"하양허브","흉내허브"];
for(const m of ["깨물어부수기","더블어택","무릎차기"].filter(has))for(const ab of KEY)for(const sp of ["잠만보","메가니움"])for(const ia of its)for(const ib of its)for(const v of [-6,-5,-1,0,5,6])for(const w of [-6,-5,0,6])
 P(`조건|${m}|${ab}|${sp}|${ia}|${ib}|a${v}|b${w}`,{sp,ab,it:ia},{...K,it:ib},[T(m,KS,{bo:{a:{atk:v},b:{atk:w}}})]);
for(const ab of KEY)for(const ia of its)for(const ib of its){P(`대타|${ab}|${ia}|${ib}`,{...Z,ab,it:ia},{...K,it:ib},[T("대타출동",I),T("깨물어부수기",KS)]);
 P(`3턴|${ab}|${ia}|${ib}`,{...Z,ab,it:ia},{...K,it:ib},[T("깨물어부수기",KS),T("깨물어부수기",I),T("깨물어부수기",KS)]);}
fs.writeFileSync("k1.json",JSON.stringify(S));console.log(S.length);
