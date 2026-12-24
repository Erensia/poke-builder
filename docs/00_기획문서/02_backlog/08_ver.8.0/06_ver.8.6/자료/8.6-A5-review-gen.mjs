// node 8.6-A5-review-gen.mjs <poke-builder>  → a1~a5.json
import fs from "fs";const R=process.argv[2]+"/src/data/";const J=f=>JSON.parse(fs.readFileSync(R+f+".json"));
const MV=J("moves"),AB=J("abilities").map(a=>a.id),IT=J("items").map(i=>i.name);const has=m=>MV.some(x=>x.id===m);
const Z={sp:"잠만보",ab:"두꺼운지방"},C={sp:"아머까오",ab:"프레셔"},G={sp:"타부자고",ab:"황금몸"},I="광합성";const T=(a,b,o={})=>({a,b,...o});
const w=(f,S)=>{const seen=new Set();S.forEach((s,i)=>{if(seen.has(s.n))s.n+="#"+i;seen.add(s.n)});fs.writeFileSync(f+".json",JSON.stringify(S));console.log(f,S.length)};
const ACC=["진흙뿌리기","탁류","나이트버스트","안개제거","달콤한향기"],FIVE=["겁나는얼굴","애교부리기","깨물어부수기","싫은소리","간지르기","막말내뱉기","암석봉인","러스터캐논","독실"].filter(has);
const KEY=["두꺼운지방","클리어바디","하얀연기","미러아머","플라워베일","날카로운눈","발광","괴력집게","부풀린가슴","인분","오기","승기","심술꾸러기","단순","매직미러","틀깨기","우격다짐","편승","부자유친","하늘의은총"].filter(a=>AB.includes(a));
let S=[];
// a1: 기술 × 특성 전수(양쪽)
for(const m of ACC)for(const r of [0,.35,.5])for(const ab of AB)for(const k of KEY){S.push({n:`${m}|${r}|a ${ab}|b ${k}`,a:[{...Z,ab},C],b:[{...Z,ab:k},G],t:[T(m,I,{r})]});if(!KEY.includes(ab))S.push({n:`${m}|${r}|a ${k}|b ${ab}`,a:[{...Z,ab:k},C],b:[{...Z,ab},G],t:[T(m,I,{r})]});}
w("a1",S);S=[];
// a2: 5종 하락 기술(D2)
for(const m of FIVE)for(const r of [0,.5])for(const ab of KEY)for(const k of KEY)S.push({n:`${m}|${r}|a ${ab}|b ${k}`,a:[{...Z,ab},C],b:[{...Z,ab:k},G],t:[T(m,I,{r})]});
w("a2",S);S=[];
// a3: 랭크 한계·도구·풀타입·대타·방어·2턴
const bo=[{a:{accuracy:-6,evasion:-6}},{a:{accuracy:-5,evasion:-5}},{b:{accuracy:-6,evasion:-6}},{b:{accuracy:-5,evasion:-5}},{a:{accuracy:6,evasion:6},b:{accuracy:6,evasion:6}}];
for(const m of ACC)for(const a of KEY)for(const b of KEY){for(const [i,x] of bo.entries())S.push({n:`한계${i}|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a},C],b:[{...Z,ab:b},G],t:[T(m,I,{r:0,bo:x})]});
 for(const it of ["하양허브","흉내허브","은밀망토","클리어참","탈출팩"].filter(i=>IT.includes(i))){S.push({n:`a ${it}|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a,it},C],b:[{...Z,ab:b},G],t:[T(m,I,{r:0})]});S.push({n:`b ${it}|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a},C],b:[{...Z,ab:b,it},G],t:[T(m,I,{r:0})]});S.push({n:`양쪽 ${it}|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a,it},C],b:[{...Z,ab:b,it},G],t:[T(m,I,{r:0})]});}
 S.push({n:`풀|${m}|a ${a}|b ${b}`,a:[{sp:"메가니움",ab:a},C],b:[{sp:"메가니움",ab:b},G],t:[T(m,I,{r:0})]});
 S.push({n:`대타|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a},C],b:[{...Z,ab:b},G],t:[T(I,"대타출동"),T(m,I,{r:0})]});
 S.push({n:`2턴|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a},C],b:[{...Z,ab:b},G],t:[T(m,I,{r:0}),T(m,m,{r:0})]});
 S.push({n:`기절|${m}|a ${a}|b ${b}`,a:[{...Z,ab:a},C],b:[{...Z,ab:b},G],t:[T(m,I,{r:0,bhp:1})]});
 S.push({n:`캥카|${m}|b ${b}|${a}`,a:[{sp:"캥카",ab:"부자유친"},C],b:[{...Z,ab:b},G],t:[T(m,I,{r:0})]});}
w("a3",S);S=[];
// a4: 등장 효과(위협·감미로운꿀·끈적끈적네트)
for(const e of ["위협","감미로운꿀"])for(const ab of AB){for(const sp of ["잠만보","메가니움"]){const x={sp,ab};
 S.push({n:`선봉|${e}|${ab}|${sp}`,a:[{...C,ab:e},Z],b:[x,G],t:[]});S.push({n:`교체|${e}|${ab}|${sp}`,a:[Z,{...C,ab:e}],b:[x,G],t:[T("교체",I),T(I,I)]});
 for(const v of [-6,6])S.push({n:`교체 ${v}|${e}|${ab}|${sp}`,a:[Z,{...C,ab:e}],b:[x,G],t:[T("교체",I,{bo:{b:{atk:v,evasion:v}}})]});
 S.push({n:`하양허브|${e}|${ab}|${sp}`,a:[Z,{...C,ab:e}],b:[{...x,it:"하양허브"},G],t:[T("교체",I)]});}}
for(const ab of KEY)for(const k of KEY){S.push({n:`네트|깐 쪽 ${ab}|나온 쪽 ${k}`,a:[{...Z,ab},C],b:[Z,{sp:"메가니움",ab:k}],t:[T("끈적끈적네트",I),T(I,"교체")]});
 S.push({n:`트레이스|${ab}|${k}`,a:[{sp:"가디안",ab:"트레이스"},C],b:[{sp:"윈디",ab:"위협"},{...Z,ab:k}],t:[T(I,"교체")]});}
w("a4",S);S=[];
// a5: 그 밖의 상대발 하락(미끈미끈·킹실드·시럽봄·문어굳히기) × 특성, 반사된 변화기, 명중·회피 자기 변화 회귀
for(const ab of AB)for(const m of ["누르기","깨물어부수기"]){S.push({n:`미끈미끈|${m}|${ab}`,a:[{...Z,ab},C],b:[{sp:"미끄래곤",ab:"미끈미끈"},G],t:[T(m,I)]});S.push({n:`킹실드|${m}|${ab}`,a:[{...Z,ab},C],b:[{sp:"킬가르도",ab:"두꺼운지방"},G],t:[T(m,"킹실드")]});}
for(const ab of AB)for(const m of ["시럽봄","문어굳히기"])S.push({n:`${m}|${ab}`,a:[{sp:"과미드라",ab:"두꺼운지방"},C],b:[{...Z,ab},G],t:[T(m,I,{r:0}),T(I,I)]});
for(const m of ["그림자분신","작아지기","똬리틀기","소울비트","배북","오버히트","인파이트","껍질깨기","경혈찌르기"].filter(has))for(const ab of AB)for(const o of [{},{bo:{a:{accuracy:6,evasion:6,atk:6}}}])S.push({n:`자기 변화|${m}|${ab}|${o.bo?6:0}`,a:[{...Z,ab},C],b:[Z,G],t:[T(m,I,o)]});
w("a5",S);
