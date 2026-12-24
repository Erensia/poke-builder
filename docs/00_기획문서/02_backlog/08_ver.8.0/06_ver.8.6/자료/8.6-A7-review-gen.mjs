// node 8.6-A7-review-gen.mjs <poke-builder> → s1.json(지정 장면) s2.json(특성·도구 전수) s3.json(무작위 연속 턴)
import fs from "fs";const J=f=>JSON.parse(fs.readFileSync(process.argv[2]+"/src/data/"+f+".json"));
const PK=J("pokemon"),AB=J("abilities").map(a=>a.id),IT=J("items").map(a=>a.id);
const learn=(sp,m)=>JSON.stringify(PK.find(p=>p.id===sp)).includes(`"${m}"`);
const BU="불사르기",I="튀어오르기";const LE=PK.filter(p=>learn(p.id,BU)).map(p=>p.id);
const C={sp:"아머까오",ab:"프레셔",mv:["광합성"]},G={sp:"타부자고",ab:"황금몸",mv:["광합성"]};
const ab0=sp=>PK.find(p=>p.id===sp).abilities[0]??PK.find(p=>p.id===sp).hiddenAbility;
const U=l=>[...new Set(l.filter(m=>m!=="교체"))];
const S1=[];const add=(S,n,a,b,t,o={})=>S.push({n,a:[{...a,mv:a.mv??U(t.map(x=>x.a))},C],b:[{...b,mv:b.mv??U(t.map(x=>x.b))},G],t,...o});
const T=(a,b,o={})=>({a,b,...o});const Z={sp:"잠만보",ab:"두꺼운지방"};
for(const sp of LE){const A={sp,ab:ab0(sp)};const seq={
 두번:[T(BU,"흑안개"),T(BU,"흑안개"),T(BU,"흑안개")],
 방어:[T(BU,"방어"),T(BU,"흑안개"),T(BU,"흑안개")],대타:[T("광합성","대타출동"),T(BU,"흑안개"),T(BU,"흑안개")],
 숲:[T("광합성","숲의저주"),T(BU,"흑안개"),T(BU,"흑안개")],핼러윈:[T("광합성","핼러윈"),T(BU,"흑안개"),T("화염방사","흑안개")],
 뒤숲:[T(BU,"숲의저주"),T("광합성","화염방사"),T("화염방사","지진")],뒤핼러윈:[T(BU,"핼러윈"),T("광합성","섀도볼")],
 물붓기:[T("광합성","물붓기"),T(BU,"흑안개")],마법가루:[T("광합성","마법가루"),T(BU,"흑안개")],
 미러타입:[T(BU,"흑안개"),T("광합성","미러타입"),T("화염방사","흑안개")],숲미러타입:[T(BU,"흑안개"),T("광합성","숲의저주"),T("광합성","미러타입")],
 흉내쟁이:[T(BU,"흉내쟁이"),T("광합성","흉내쟁이")],변신:[T(BU,"변신"),T("광합성","화염방사")],교체:[T(BU,"흑안개"),T("교체","흑안개"),T("교체","흑안개"),T(BU,"흑안개")],
 열불:[T(BU,"흑안개"),T(BU,"흑안개"),T("열불내기","흑안개")],분함:[T(BU,"흑안개"),T(BU,"흑안개"),T("분함의발구르기","흑안개")],분함둘:[T(BU,"흑안개"),T(BU,"흑안개"),T(BU,"흑안개"),T("분함의발구르기","흑안개"),T("분함의발구르기","흑안개")],
 화상:[T(BU,"흑안개"),T("광합성","도깨비불"),T("광합성","흑안개")],상성물:[T(BU,"흑안개"),T("광합성","파도타기")],상성땅:[T(BU,"흑안개"),T("광합성","지진")],상성노말:[T(BU,"흑안개"),T("광합성","누르기")],자속:[T("화염방사","흑안개"),T(BU,"흑안개"),T("화염방사","흑안개")],
 얼음시작:[T(BU,"흑안개",{ast:"frz"}),T(BU,"흑안개")],얼음뒤:[T(BU,"흑안개"),T(BU,"흑안개",{ast:"frz"}),T(BU,"흑안개"),T(BU,"흑안개")],얼음화방:[T(BU,"흑안개"),T("플레어드라이브","흑안개",{ast:"frz"})],
 상대얼음:[T(BU,"흑안개",{bst:"frz"})],속이기:[T(BU,"속이기"),T(BU,"흑안개")],얼음속이기:[T(BU,"속이기",{ast:"frz"}),T(BU,"흑안개")],
 잠꼬대:[T("잠꼬대","흑안개",{ast:"slp"}),T("잠꼬대","흑안개"),T(BU,"흑안개")],도발:[T(BU,"도발"),T(BU,"흑안개")],앙코르:[T(BU,"앙코르"),T(BU,"흑안개")],사슬묶기:[T(BU,"흑안개"),T("광합성","사슬묶기")]};
 for(const k in seq){const t=seq[k];const mv=k==="잠꼬대"?["잠꼬대",BU]:undefined;for(const o of k==="변신"?[{sp:"메타몽",ab:"유연"}]:k==="흉내쟁이"||k==="미러타입"?[Z,{sp:"마폭시",ab:"맹화"},{sp:"부스터",ab:"근성"},{sp:"팬텀",ab:"저주받은바디"}]:[Z])for(const r of [0.1,0.24,0.5,0.9])if(!(sp==="염무왕"&&o.sp==="부스터"))add(S1,`${sp}|${k}|${o.sp}|r${r}`,{...A,mv},o,t,{r});}}
for(const [k,t] of Object.entries({숲:[T("광합성","숲의저주"),T("전광쌍격","흑안개"),T("전광쌍격","흑안개")],두번:[T("전광쌍격","흑안개"),T("전광쌍격","흑안개")],핼러윈:[T("광합성","핼러윈"),T("전광쌍격","흑안개")]}))for(const r of [0.1,0.5,0.9])add(S1,`빠르모트|${k}|r${r}`,{sp:"빠르모트",ab:"철주먹"},Z,t,{r});
// 메타몽이 변신해서 쓰기, 불꽃 흉내쟁이
for(const r of [0.1,0.5,0.9]){for(const [k,t] of Object.entries({변신뒤:[T("변신","흑안개"),T(BU,"흑안개"),T(BU,"흑안개"),T("교체","흑안개")]}))
 S1.push({n:`메타몽|${k}|r${r}`,a:[{sp:"메타몽",ab:"유연",mv:["변신"]},C],b:[{sp:"윈디",ab:"위협",it:"검은철구",mv:[BU,"광합성","흑안개"]},G],t,r});
 for(const sp of ["마폭시","부스터","루카리오"])for(const [k,t] of Object.entries({둘:[T("흉내쟁이",BU),T("흉내쟁이",BU),T("흉내쟁이","흑안개")],열불:[T("흉내쟁이",BU),T("흉내쟁이",BU),T("열불내기","흑안개")]}))add(S1,`${sp}|흉내쟁이${k}|r${r}`,{sp,ab:"정신력"},{sp:"라우드본",ab:"맹화"},t,{r});}
// 특성·도구 전수
const S2=[];
for(const ab of AB)for(const r of [0.1,0.5]){for(const sp of ["잠만보","메가니움"])add(S2,`상대특성|${ab}|${sp}|r${r}`,{sp:"윈디",ab:"맹화"},{sp,ab},[T(BU,"흑안개"),T(BU,"누르기"),T("화염방사","흑안개")],{r});
 for(const sp of ["파라블레이즈","블레이범"])add(S2,`내특성|${ab}|${sp}|r${r}`,{sp,ab},Z,[T(BU,"숲의저주"),T("화염방사","누르기"),T(BU,"흑안개")],{r});}
for(const it of IT)for(const r of [0.1,0.5]){add(S2,`내도구|${it}|r${r}`,{sp:"염무왕",ab:"맹화",it},Z,[T(BU,"흑안개"),T(BU,"누르기"),T(BU,"흑안개")],{r});add(S2,`상대도구|${it}|r${r}`,{sp:"염무왕",ab:"맹화"},{...Z,it},[T(BU,"흑안개"),T(BU,"누르기"),T(BU,"흑안개")],{r});}
// 무작위
let seed=7;const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},pick=a=>a[Math.floor(R()*a.length)];
const AM=[BU,BU,BU,"화염방사","흑안개","열불내기","분함의발구르기","플레어드라이브","방어","대타출동"],BM=["광합성","숲의저주","핼러윈","물붓기","마법가루","미러타입","방어","대타출동","지진","파도타기","누르기","도깨비불","흉내쟁이","스킬스왑","섀도볼","냉동빔","전기자석파"];
const BP=[["잠만보","두꺼운지방"],["메가니움","심록"],["팬텀","저주받은바디"],["마폭시","맹화"],["밀로틱","이상한비늘"],["망나뇽","정신력"],["히드런","타오르는불꽃"],["님피아","헤롱헤롱바디"]];
const S3=[];for(let i=0;i<20000;i++){const sp=pick([...LE,"빠르모트"]);const X=sp==="빠르모트"?"전광쌍격":BU;const [os,oa]=pick(BP);const t=[];let out=false;for(let j=0;j<5;j++){let a=pick(AM);if(a===BU)a=X;const o={};if(R()<.06)o.ast="frz";else if(R()<.04)o.bst="frz";if(out){a=R()<.7?"교체":"광합성"}else if(R()<.08&&j)a="교체";if(a==="교체")out=!out;t.push(T(a,pick(BM.filter(m=>m!==(i%2?"숲의저주":"핼러윈"))),{...o,ahp:undefined}));}
 add(S3,`무작위${i}|${sp}|${os}`,{sp,ab:ab0(sp)},{sp:os,ab:oa},t.map(x=>({...x})),{r:pick([0.05,0.2,0.24,0.4,0.6,0.95])});}
for(const [k,S] of Object.entries({s1:S1,s2:S2,s3:S3})){fs.writeFileSync(k+".json",JSON.stringify(S));console.log(k,S.length);}
