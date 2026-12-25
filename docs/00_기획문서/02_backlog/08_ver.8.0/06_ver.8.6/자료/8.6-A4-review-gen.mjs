import fs from "fs";const R=process.argv[2]+"/src/data/";const J=f=>JSON.parse(fs.readFileSync(R+f+".json"));
const MV=J("moves"),AB=J("abilities").map(a=>a.id),IT=J("items");for(let i=MV.length;i--;)if(["오라휠","트라이어택"].includes(MV[i].id))MV.splice(i,1);const mids=MV.map(m=>m.id);
const E={sp:"클레스퍼트라",ab:"편승"},Z={sp:"잠만보",ab:"두꺼운지방"},D={sp:"드래펄트",ab:"두꺼운지방"},G={sp:"타부자고",ab:"황금몸"},C={sp:"아머까오",ab:"프레셔"};
const I="광합성";const T=(a,b,o={})=>({a,b,...o});
const w=(f,S)=>{const seen=new Set();S.forEach((s,i)=>{if(seen.has(s.n))s.n+="#"+i;seen.add(s.n)});fs.writeFileSync(f+".json",JSON.stringify(S));console.log(f,S.length)};
let S=[];
const trig=["깨물어부수기","파도타기","화염방사","10만볼트","누르기","섀도볼","겁나는얼굴","애교부리기","진흙뿌리기","전기자석파","더블어택","지진","냉동빔","에너지볼","벌레의야단법석","도깨비불","맹독","속이다","뽐내기","쾌청","비바라기","모래바람","사이코필드","전광석화"].filter(m=>mids.includes(m));
for(const ab of AB)for(const m of trig)for(const r of [0,0.5]){S.push({n:`맞음|${ab}|${m}|${r}`,a:[E,C],b:[{...Z,ab},G],t:[T(m,I,{r}),T(I,I,{r:.5})]});}
w("g1",S);S=[];
for(const m of mids)for(const r of [0,0.5])for(const f of [Z,D]){S.push({n:`상대 기술|${m}|${r}|${f.sp}`,a:[E,C],b:[f,G],t:[T(I,m,{r}),T(I,I,{r:.5})]});S.push({n:`상대 기술 vs 공격|${m}|${r}|${f.sp}`,a:[E,C],b:[f,G],t:[T("깨물어부수기",m,{r,bo:{b:{atk:-1}}})]});}
w("g2",S);S=[];
for(const m of mids)for(const [nm,b] of Object.entries({보통:Z,심술꾸러기:{...Z,ab:"심술꾸러기"},오기:{...Z,ab:"오기"},승기:{...Z,ab:"승기"},약점보험:{sp:"팬텀",ab:"저주받은바디",it:"약점보험"},보험악:{sp:"한카리아스",ab:"까칠한피부",it:"약점보험"},지구력:{...Z,ab:"지구력"},깨어진갑옷:{...Z,ab:"깨어진갑옷"},편승:{...Z,ab:"편승"}}))for(const r of [0,.5])S.push({n:`내 기술|${m}|${nm}|${r}`,a:[E,C],b:[b,G],t:[T(m,"칼춤",{r}),T(I,I,{r:.5})]});
w("g3",S);S=[];
const inc=["깨물어부수기","누르기","냉동빔","10만볼트","파도타기","겁나는얼굴","간지르기","사이코필드","일렉트릭필드","그래스필드","미스트필드","배북","칼춤"].filter(m=>mids.includes(m));
for(const it of IT.map(i=>i.name))for(const m of inc)for(const f of [Z,{sp:"팬텀",ab:"저주받은바디"}])for(const hp of [0,30]){S.push({n:`도구|${it}|${m}|${f.sp}|${hp}`,a:[E,C],b:[{...f,it},G],t:[T(m,"껍질깨기",hp?{bhp:hp}:{}),T(I,"칼춤")]});S.push({n:`내 도구|${it}|${m}|${f.sp}|${hp}`,a:[{...E,it},C],b:[{...f,ab:"오기"},G],t:[T(m,"껍질깨기",hp?{ahp:hp}:{}),T(I,"칼춤")]});}
w("g4",S);S=[];
for(const ab of AB)for(const f of ["폴리곤Z","핫삼"]){const x={sp:f,ab};
 S.push({n:`선봉|${ab}|${f}`,a:[E,C],b:[x,G],t:[]});S.push({n:`중간 등장|${ab}|${f}`,a:[E,C],b:[Z,x],t:[T(I,"교체"),T(I,I)]});
 S.push({n:`동시 교체|${ab}|${f}`,a:[C,E],b:[Z,x],t:[T("교체","교체"),T(I,I)]});S.push({n:`편승만 교체|${ab}|${f}`,a:[C,E],b:[x,G],t:[T(I,I),T("교체",I),T(I,I)]});
 for(const pv of ["유턴","막말내뱉기","배턴터치","볼트체인지"]){S.push({n:`상대 ${pv}|${ab}|${f}`,a:[E,C],b:[Z,x],t:[T(I,"칼춤"),T(I,pv),T(I,I)].filter(t=>1)});S.push({n:`내 ${pv} 나감|${ab}|${f}`,a:[E,C],b:[x,G],t:[T(pv,I),T(I,I)]});S.push({n:`내 ${pv} 들어옴|${ab}|${f}`,a:[C,E],b:[x,G],t:[T(pv,I),T(I,I)]});}
 for(const it of ["탈출버튼","레드카드","탈출팩"].filter(i=>IT.some(z=>z.name===i))){S.push({n:`상대 ${it}|${ab}|${f}`,a:[E,C],b:[{...x,it},{...x,sp:"한카리아스"}],t:[T("깨물어부수기",I),T(I,I)]});S.push({n:`내 ${it} 들어옴|${ab}|${f}`,a:[{...C,it},E],b:[{...x},G],t:[T(I,"깨물어부수기"),T(I,I)]});S.push({n:`내 ${it} 나감|${ab}|${f}`,a:[{...E,it},C],b:[{...x},G],t:[T("파도타기","니트로차지"),T(I,I)]});}
 S.push({n:`드래곤테일|${ab}|${f}`,a:[E,C],b:[{...x,sp:"한카리아스",it:"약점보험"},{sp:f,ab}],t:[T("드래곤테일",I),T(I,I)]});S.push({n:`시드 선봉|${ab}|${f}`,a:[E,C],b:[{...x,it:"일렉트릭시드"},G],t:[]});
}
w("g5",S);S=[];
const up=MV.filter(m=>JSON.stringify(m.statChanges??"").includes('"delta"')||m.raisesRandomStat||m.id==="배북").map(m=>m.id);
for(const m of up)for(const r of [0,.5,.8,.95])for(const [nm,a,b] of [["양쪽 편승",E,{...Z,ab:"편승"}],["편승+흉내허브",{...E,it:"흉내허브"},Z],["편승 vs 흉내허브",E,{...Z,it:"흉내허브"}],["양쪽 편승+흉내허브",{...E,it:"흉내허브"},{...Z,ab:"편승",it:"흉내허브"}],["하양허브 편승",{...E,it:"하양허브"},Z],["하양허브 상대",E,{...Z,it:"하양허브"}]]){for(const o of [{},{bo:{a:{atk:5,def:5,spa:5,spd:5,spe:5,evasion:5}}},{bo:{a:{atk:-2,def:-2,spa:-2,spd:-2,spe:-2}}}])S.push({n:`${nm}|${m}|${r}|${JSON.stringify(o)}`,a:[a,C],b:[b,G],t:[T(I,m,{r,...o})]});S.push({n:`${nm} 서로|${m}|${r}`,a:[a,C],b:[b,G],t:[T(m,"껍질깨기",{r}),T("벌크업",m,{r})]});}
w("g6",S);S=[];
// 스킬스왑·역할·트레이스·변신·위액
for(const f of ["폴리곤Z","드래펄트"])for(const ab of AB){const x={sp:f,ab};
 for(const m of ["스킬스왑","역할","변신","위액","고민씨","동료만들기","심플빔"].filter(m=>mids.includes(m))){S.push({n:`내 ${m}|${ab}|${f}`,a:[E,C],b:[x,G],t:[T(m,I),T(I,"칼춤"),T("깨물어부수기",I)]});S.push({n:`상대가 ${m}|${ab}|${f}`,a:[{...C,ab},Z],b:[{...E},G],t:[T(m,"칼춤"),T("칼춤","니트로차지"),T("칼춤","깨물어부수기")]});}
 S.push({n:`트레이스 선봉|${ab}|${f}`,a:[{sp:"가디안",ab:"트레이스"},C],b:[{sp:f,ab:"편승"},x],t:[T(I,"칼춤"),T(I,"교체"),T(I,"칼춤")]});S.push({n:`화학변화가스|${ab}|${f}`,a:[E,C],b:[{...x,ab:"화학변화가스"},x],t:[T(I,"칼춤"),T(I,"교체"),T(I,"칼춤")]});}
for(const sp of ["후딘","냐오닉스","곤율거니","썬더볼트"])S.push({n:`메가|${sp}`,a:[E,C],b:[{sp,ab:"정신력",it:"X"},G],t:[]});S=S.filter(s=>!s.n.startsWith("메가"));
w("g7",S);S=[];
let q=12345;const rnd=()=>(q=(q*1103515245+12345)%2147483648)/2147483648;const pk=a=>a[Math.floor(rnd()*a.length)];const F=["잠만보","드래펄트","폴리곤Z","핫삼","한카리아스","팬텀"];const itn=IT.map(i=>i.name).filter(n=>!/나이트|스톤/.test(n));
const raise=[...up,"깨물어부수기","파도타기","화염방사","누르기","유턴","배턴터치","흑안개","클리어스모그","뒤집어엎기","자기암시","파워스왑","가드스왑","하트스왑","스킬스왑","도발","앙코르"].filter(m=>mids.includes(m));
for(let i=0;i<12000;i++){const t=[];for(let k=0;k<3;k++)t.push(T(pk(raise),pk(raise),{r:pk([0,.3,.5,.8])}));S.push({n:"무작위"+i,a:[{...E,it:pk([undefined,"흉내허브","하양허브",pk(itn)])},{sp:"아머까오",ab:pk(AB)}],b:[{sp:pk(F),ab:pk(AB),it:pk([undefined,"약점보험",pk(itn)])},{sp:"타부자고",ab:pk(AB)}],t});}
w("g8",S);

S=[];
// 쓰러지면서 오른 것 / 쓰러지기 전에 오른 것 / 피격 문턱
for(const ab of AB)for(const m of trig)for(const it of [undefined,"약점보험"])for(const sp of ["잠만보","팬텀"])S.push({n:`쓰러뜨림|${ab}|${m}|${it}|${sp}`,a:[E,C],b:[{sp,ab,it},G],t:[T(m,I,{bhp:1})]});
for(const m of up)for(const [nm,o] of Object.entries({울퉁불퉁멧:{...E,it:"울퉁불퉁멧"}}))for(const r of [0,.5])S.push({n:`오르고 쓰러짐|${m}|${r}`,a:[o,C],b:[{...Z},G],t:[T(I,m,{bhp:5,r})]});
w("g9",S);
