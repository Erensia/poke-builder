// node 8.6-A9-review-gen.mjs <poke-builder> → s1(4종 × 배우는 기술 전부 × 상황) s2(무작위 5턴)
import fs from "fs";const J=f=>JSON.parse(fs.readFileSync(process.argv[2]+"/src/data/"+f+".json"));
const MV=J("moves"),PK=J("pokemon"),ALL=MV.map(m=>m.id),IT=J("items").map(a=>a.id).filter(x=>!/나이트[XYZ]?$/.test(x));
const LS=JSON.parse(fs.readFileSync(process.argv[3])); // {종: [기술]}
const C={sp:"아머까오",ab:"프레셔",mv:["광합성"]};const U=l=>[...new Set(l.filter(m=>m!=="교체"))];const T=(a,b,o={})=>({a,b,...o});
const mk=(S,n,a,b,t,o={})=>S.push({n,a:[{...a,mv:a.mv??U(t.map(x=>x.a))},{...C}],b:[{...b,mv:b.mv??U(t.map(x=>x.b))},{...C}],t,...o});
const H={에이스번:"리베로",개굴닌자:"변환자재",켈리몬:"변환자재",마스카나:"변환자재"},PR={에이스번:"무릎차기",개굴닌자:"냉동빔",켈리몬:"섀도클로",마스카나:"섀도클로"},NT={에이스번:"광합성",개굴닌자:"흑안개",켈리몬:"광합성",마스카나:"광합성"};
const Z={sp:"잠만보",ab:"두꺼운지방"},X="흑안개";
const ctx=(m,p)=>({
 첫턴:[Z,[T(m,X)]],반피:[Z,[T(m,X,{ahp:60,bhp:60})]],연속:[Z,[T(m,X),T(m,X),T(m,X)]],반피연속:[Z,[T(m,X,{ahp:60}),T(m,X),T(m,X)]],
 물리맞음:[{sp:"팬텀",ab:"저주받은바디"},[T(m,"전광석화")]],특수맞음:[{sp:"팬텀",ab:"저주받은바디"},[T(m,"진공파")]],상대방어:[Z,[T(m,"방어")]],상대교체:[Z,[T(m,"교체")]],상대유턴:[Z,[T(m,"유턴")]],
 상대대타:[Z,[T("도우미","대타출동"),T(m,X)]],상대숨음:[{sp:"드래펄트",ab:"클리어바디"},[T("도우미","고스트다이브"),T(m,"고스트다이브")]],
 고스트:[{sp:"팬텀",ab:"저주받은바디"},[T(m,"도우미")]],비행:[C,[T(m,X)]],악:[{sp:"블래키",ab:"싱크로"},[T(m,X)]],강철:[{sp:"보스로라",ab:"옹골참"},[T(m,X)]],풀:[{sp:"이상해꽃",ab:"심록"},[T(m,X)]],땅:[{sp:"하마돈",ab:"모래의힘"},[T(m,X)]],페어리:[{sp:"님피아",ab:"헤롱헤롱바디"},[T(m,X)]],
 황금몸:[{sp:"타부자고",ab:"황금몸"},[T(m,X)]],매직미러:[{sp:"브리무음",ab:"매직미러"},[T(m,X)]],여왕의위엄:[{...Z,ab:"여왕의위엄"},[T(m,X)]],방음:[{...Z,ab:"방음"},[T(m,X)]],방탄:[{...Z,ab:"방탄"},[T(m,X)]],저수:[{...Z,ab:"저수"},[T(m,X)]],
 미스트:[Z,[T("도우미","미스트필드"),T(m,X,{ahp:60})]],일렉트릭:[Z,[T("도우미","일렉트릭필드"),T(m,X,{ahp:60})]],사이코:[Z,[T("도우미","사이코필드"),T(m,"누르기")]],그래스:[Z,[T("도우미","그래스필드"),T(m,X)]],사이코비행:[C,[T("도우미","사이코필드"),T(m,"누르기")]],
 비:[Z,[T("도우미","비바라기"),T(m,X)]],쾌청:[Z,[T("도우미","쾌청"),T(m,X)]],중력:[Z,[T("도우미","중력"),T(m,X)]],신비:[Z,[T("도우미","신비의부적"),T(m,X)]],
 물붓기:[Z,[T(m,"물붓기"),T(m,X)]],숲저주:[Z,[T("도우미","숲의저주"),T(m,X)]],핼러윈:[Z,[T("도우미","핼러윈"),T(m,X)]],마법가루:[Z,[T("도우미","마법가루"),T(m,X)]],
 도발:[Z,[T("도우미","도발"),T(m,X)]],앙코르:[Z,[T(m,X),T(p,"앙코르"),T(p,X)]],트집:[Z,[T(m,"트집"),T(p,X)]],치유봉인:[Z,[T("도우미","사이코노이즈"),T(m,X)]],풀죽음:[Z,[T(m,"속이기")]],헤롱:[Z,[T("도우미","헤롱헤롱"),T(m,X)]],혼란:[Z,[T("도우미","이상한빛"),T(m,X)]],
 마비:[Z,[T(m,X,{ast:"par"})]],잠듦:[Z,[T(m,X,{ast:"slp"}),T(m,X),T(m,X)]],얼음:[Z,[T(m,X,{ast:"frz"})]],화상:[Z,[T(m,X,{ast:"brn"})]],상대마비:[Z,[T(m,"누르기",{bst:"par"})]],상대잠듦:[Z,[T(m,"누르기",{bst:"slp"})]],
 소란:[Z,[T("도우미","소란피기"),T(m,"소란피기",{ahp:60})]],지휘:[{sp:"하랑우탄",ab:"텔레파시"},[T(m,"지휘")]],스킬스왑:[Z,[T(m,"스킬스왑"),T(p,"스킬스왑"),T(m,X)]],위액:[Z,[T("도우미","위액"),T(m,X)]],변신:[{sp:"메타몽",ab:"유연"},[T(m,"변신"),T(m,"변신")]],
 상대열매:[{...Z,it:"자뭉열매"},[T(m,X)]],상대도구:[{...Z,it:"먹다남은음식"},[T(m,X)]],다른타입뒤:[Z,[T(p,X),T(m,X)]],같은턴숲저주:[{sp:"팬텀",ab:"저주받은바디"},[T(m,"숲의저주"),T(m,X)]],미라:[{sp:"데스니칸",ab:"미라"},[T(m,X),T(p,X)]],
});
const S1=[];
for(const h in H)for(const m of LS[h]){const p=PR[h],c=ctx(m,p);for(const k in c)for(const r of [0.1,0.9])mk(S1,`${h}|${m}|${k}|r${r}`,{sp:h,ab:H[h]},c[k][0],[...c[k][1],T(p,X)],{r});
 for(const it of ["자뭉열매","구애스카프","나무열매쥬스","메트로놈"])if(IT.includes(it))for(const r of [0.1,0.9])mk(S1,`${h}|${m}|도구${it}|r${r}`,{sp:h,ab:H[h],it},Z,[T(m,X,{ahp:60}),T(m,X),T(p,X)],{r});
 if(!MV.find(x=>x.id===m)?.excludedFromSleepTalk)for(const st of [["마비",{}]])mk(S1,`${h}|${m}|잠꼬대`,{sp:h,ab:H[h],mv:["잠꼬대",m]},Z,[T("잠꼬대",X,{ast:"slp"}),T("잠꼬대",X)],{r:0.5});}
let q=20261225;const R=n=>{q=(Math.imul(q,1103515245)+12345)>>>0;return (q>>>8)%n;},pick=a=>a[R(a.length)];
const S2=[],HK=Object.keys(H),TY=["물붓기","숲의저주","핼러윈","마법가루","사이코필드","일렉트릭필드","스킬스왑","방어","도발","미러타입","변신","물거품아리아","누르기","진공파","전광석화","유턴"];
for(let i=0;i<20000;i++){const h=pick(HK),b=pick(PK);const am=U([pick(LS[h]),pick(LS[h]),pick(LS[h]),pick(LS[h])]),bm=U([pick(TY),pick(TY),pick(ALL),pick(ALL)]);
 mk(S2,`무작위${i}`,{sp:h,ab:H[h],it:R(3)?undefined:pick(IT),mv:am},{sp:b.id,ab:pick(b.abilities),it:R(3)?undefined:pick(IT),mv:bm},Array.from({length:5},()=>T(R(12)?pick(am):"교체",R(12)?pick(bm):"교체",{r:pick([0.1,0.3,0.5,0.7,0.9])})));}
for(const [f,s] of [["s1",S1],["s2",S2]]){fs.writeFileSync(f+".json",JSON.stringify(s));console.log(f,s.length);}
