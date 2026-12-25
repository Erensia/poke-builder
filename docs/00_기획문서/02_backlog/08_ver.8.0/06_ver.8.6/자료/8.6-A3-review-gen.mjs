import fs from "fs";import path from "path";const M=JSON.parse(fs.readFileSync(path.resolve(process.argv[2],"src/data/moves.json")));const N={ab:"두꺼운지방"};const S=[];
const st=M.filter(m=>m.category==="status");
const U={비고스트:[{sp:"잠만보",ab:"두꺼운지방"},{}],고스트:[{sp:"팬텀",ab:"저주받은바디"},{}],"노가드 사용자":[{sp:"잠만보",ab:"노가드"},{}],"노가드 상대":[{sp:"잠만보",ab:"두꺼운지방"},{ab:"노가드"}],"틀깨기 대 노가드":[{sp:"잠만보",ab:"틀깨기"},{ab:"노가드"}],록온:[{sp:"잠만보",ab:"두꺼운지방"},{}],"고스트 노가드":[{sp:"팬텀",ab:"노가드"},{}]};
for(const h of ["공중날기","구멍파기","다이빙","고스트다이브"])for(const u in U)for(const m of st){
 const pr=m.priority>0;const T=[];if(u==="록온")T.push({a:"록온",b:"칼춤"});
 if(pr){if(u==="록온"){T.length=0;T.push({a:"록온",b:h},{a:m.id,b:h});}else T.push({a:"칼춤",b:h},{a:m.id,b:h,bf:1});}
 else T.push({a:m.id,b:h,bf:1});
 S.push({n:`${u}|${h}|${m.id}`,a:{...U[u][0],it:"자뭉열매"},b:{sp:"한카리아스",ab:"까칠한피부",it:"오랭열매",...U[u][1]},t:T,bst:{atk:2,def:1,spd:-1}});
}
fs.writeFileSync("s1.json",JSON.stringify(S));console.log(S.length);
{const S=[];
const F=["두꺼운지방"][0];const sn={sp:"잠만보",ab:F},ng={sp:"잠만보",ab:"노가드"},gar={sp:"한카리아스",ab:F},garng={sp:"한카리아스",ab:"노가드"};
const ev={sp:"에브이",ab:"매직미러"};
const T=(a,b,o={})=>({a,b,...o});const add=(n,a,b,t,o={})=>S.push({n,a,b,t,...o});
const hid=(m,h="구멍파기",o={})=>[T(m,h,{bf:1,...o})];
for(const m of ["전기자석파","도발","울부짖기","뒤집어엎기","하품","스텔스록","압정뿌리기"]){add("매직미러 숨음, 노가드 "+m,ng,ev,hid(m));add("매직미러 숨음, 일반 "+m,sn,ev,hid(m));add("매직미러 숨음, 록온 "+m,sn,ev,[T("록온","칼춤"),...hid(m)]);add("매직미러 안 숨음 "+m,sn,ev,[T(m,"칼춤",{bf:1})]);}
for(const [nm,u] of [["노가드",ng],["일반",sn]]){
 add("사이코필드 선공기 전광석화→숨음 "+nm,u,gar,[T("칼춤","구멍파기",{f:"사이코필드"}),T("전광석화","구멍파기",{bf:1})]);
 add("미스트필드 맹독→숨음 "+nm,u,gar,hid("맹독","구멍파기",{f:"미스트필드"}));
 add("미스트필드 이상한빛→숨음 "+nm,u,gar,hid("이상한빛","구멍파기",{f:"미스트필드"}));
 add("미스트필드 폭발펀치→숨음 "+nm,u,gar,hid("폭발펀치","구멍파기",{f:"미스트필드"}));
 add("일렉트릭필드 최면술→숨음 "+nm,u,gar,hid("최면술","구멍파기",{f:"일렉트릭필드"}));
 add("일렉트릭필드 하품→숨음 "+nm,u,gar,hid("하품","구멍파기",{f:"일렉트릭필드"}));
 add("지진→구멍파기 "+nm,u,gar,hid("지진"));add("파도타기→다이빙 "+nm,u,gar,hid("파도타기","다이빙"));add("번개→공중날기 "+nm,u,gar,hid("번개","공중날기"));
 add("드래곤테일→숨음 "+nm,u,gar,hid("드래곤테일"));
 add("누르기→대타 숨음 "+nm,u,gar,hid("누르기","구멍파기",{sub:30}));add("울부짖기→대타 숨음 "+nm,u,gar,hid("울부짖기","구멍파기",{sub:30}));
 add("변신→대타 숨음 "+nm,u,gar,hid("변신","구멍파기",{sub:30}));
}
add("미스트필드 맹독→숨음 상대노가드",sn,garng,hid("맹독","구멍파기",{f:"미스트필드"}));
for(const [nm,a,b] of [["일반",sn,gar],["상대 노가드",sn,garng],["사용자 노가드",ng,gar]])for(const h of ["공중날기","구멍파기","고스트다이브"])add(`미래예지 도착 턴 ${h} ${nm}`,a,b,[T("미래예지","칼춤"),T("칼춤","칼춤"),T("칼춤",h)]);
add("미래예지 도착 턴 구멍파기, 그 턴에 록온",sn,gar,[T("미래예지","칼춤"),T("칼춤","칼춤"),T("록온","구멍파기")]);
// 록온 지속
add("록온→누르기→숨음(시험13)",sn,gar,[T("록온","칼춤"),T("누르기","공중날기",{bf:1})]);
add("록온→마비→누르기, 숨음",sn,gar,[T("록온","칼춤"),T("누르기","칼춤",{st:"paralysis",r:0}),T("누르기","공중날기",{bf:1})]);
add("록온→마비→스톤에지 빗나감 난수",sn,gar,[T("록온","칼춤"),T("스톤에지","칼춤",{st:"paralysis",r:0}),T("스톤에지","칼춤",{r:.95})]);
add("록온→솔라빔 모으기→발사, 숨음",sn,gar,[T("록온","칼춤"),T("솔라빔","칼춤"),T("솔라빔","공중날기",{bf:1})]);
add("록온→마비→록온",sn,gar,[T("록온","칼춤"),T("누르기","칼춤",{st:"paralysis",r:0}),T("록온","칼춤")]);
add("록온 연속",sn,gar,[T("록온","칼춤"),T("록온","칼춤")]);
add("록온→록온→누르기, 숨음",sn,gar,[T("록온","칼춤"),T("록온","칼춤"),T("누르기","공중날기",{bf:1})]);
add("록온→상대 교체, 스톤에지 빗나감 난수",sn,gar,[T("록온","칼춤"),T("스톤에지","교체",{r:.95})]);
add("록온→상대 교체(사용자 마비)→숨음",sn,gar,[T("록온","칼춤"),T("누르기","교체",{st:"paralysis",r:0}),T("누르기","칼춤",{bf:1})]);
add("록온→칼춤→누르기, 숨음",sn,gar,[T("록온","칼춤"),T("칼춤","칼춤"),T("누르기","공중날기",{bf:1})]);
add("록온→느린 턴 끝까지",sn,gar,[T("록온","칼춤"),T("칼춤","칼춤")]);
// 멸망의노래·다과회
const br={...sn,it:"자뭉열매"},gbr={...gar,it:"오랭열매"};
for(const [nm,a,b] of [["일반",br,gbr],["사용자 노가드",{...ng,it:"자뭉열매"},gbr],["상대 노가드",br,{...garng,it:"오랭열매"}],["상대만 열매",sn,gbr],["나만 열매",br,gar]])for(const m of ["멸망의노래","다과회"]){for(const h of ["공중날기","솔라빔","메테오빔","칼춤"])add(`${m} → ${h} ${nm}`,a,b,hid(m,h));add(`록온 ${m} → 공중날기 ${nm}`,a,b,[T("록온","칼춤"),...hid(m,"공중날기")]);}
add("멸망의노래 → 방음 숨음",sn,{sp:"한카리아스",ab:"방음"},hid("멸망의노래"));add("멸망의노래 방음 사용자",{sp:"잠만보",ab:"방음"},gar,hid("멸망의노래","칼춤"));
add("멸망의노래 두 번, 두 번째 숨음",sn,gar,[T("멸망의노래","칼춤"),...hid("멸망의노래","공중날기")]);
// 불려 나온 기술
add("흉내쟁이 울부짖기 노가드",ng,gar,hid("흉내쟁이"));
add("틀깨기 누르기 → 상대 노가드 숨음(시험12)",{sp:"잠만보",ab:"틀깨기"},garng,hid("누르기","공중날기"));
add("누르기 → 상대 노가드(시험11)",sn,garng,hid("누르기","공중날기"));add("노가드 누르기(시험10)",ng,gar,hid("누르기","공중날기"));
add("독 타입 맹독 → 숨음",{sp:"이상해꽃",ab:F},{sp:"잠만보",ab:F},hid("맹독","구멍파기"));
add("노가드 땅가르기 → 숨음",ng,{sp:"잠만보",ab:F},hid("땅가르기"));
add("화학변화가스 대신 위액: 노가드 상대 위액 뒤 숨음",sn,garng,[T("위액","칼춤"),T("누르기","공중날기",{bf:1})]);
fs.writeFileSync("s2.json",JSON.stringify(S));
// 공격기 전수
const D=[];const U={일반:[sn,gar],"노가드 사용자":[ng,gar],"노가드 상대":[sn,garng],"틀깨기":[{sp:"잠만보",ab:"틀깨기"},garng],록온:[sn,gar]};
for(const h of ["공중날기","구멍파기","다이빙","고스트다이브"])for(const u in U)for(const m of M.filter(m=>m.category!=="status")){const T1=[];
 if(u==="록온")T1.push(m.priority>0?T("록온",h):T("록온","칼춤"));else if(m.priority>0)T1.push(T("칼춤",h));T1.push(T(m.id,h,{bf:1}));D.push({n:`${u}|${h}|${m.id}`,a:U[u][0],b:U[u][1],t:T1});}
fs.writeFileSync("s3.json",JSON.stringify(D));console.log(S.length,D.length);
// 추가 장면
const E=[];const ad=(n,a,b,t,o={})=>E.push({n,a,b,t,...o});
for(const [m,h] of [["지진","고스트다이브"],["지진","다이빙"],["지진","구멍파기"],["파도타기","구멍파기"],["파도타기","고스트다이브"]]){ad(`2배 ${m}→${h} 노가드`,ng,gar,hid(m,h));ad(`2배 ${m}→${h} 록온`,sn,gar,[T("록온","칼춤"),...hid(m,h)]);}
for(const h of ["솔라빔","메테오빔","공중날기","구멍파기","고스트다이브"])for(const [nm,u] of [["일반",sn],["노가드",ng]])ad(`떨어뜨리기→${h} ${nm} (다음 턴까지)`,u,gar,[T("떨어뜨리기",h,{bf:1}),T("칼춤",h,{bf:1})]);
for(const m of ["대폭발","자폭"])for(const [nm,a,b] of [["사용자 노가드",ng,gar],["상대 노가드",sn,garng],["록온",sn,gar]])ad(`${m}→숨음 ${nm}`,a,b,nm==="록온"?[T("록온","칼춤"),...hid(m)]:hid(m));
ad("추억의선물→숨음 노가드",ng,gar,hid("추억의선물"));ad("추억의선물→숨음 일반",sn,gar,hid("추억의선물"));
ad("록온→상대 교체→록온",sn,gar,[T("록온","칼춤"),T("록온","교체")]);
ad("상대 교체가 먼저, 사용자 칼춤, 다음 스톤에지 빗나감 난수",sn,gar,[T("록온","칼춤"),T("칼춤","교체"),T("스톤에지","칼춤",{r:.95})]);
for(const r of [0,.2,.35,.5,.9])for(const m of ["탁류","나이트버스트"])ad(`${m} 추가효과 난수 ${r} (안 숨음)`,sn,{sp:"잠만보",ab:F},[T(m,"칼춤",{r})]);
ad("흔들흔들댄스 안 숨음",sn,gar,[T("흔들흔들댄스","칼춤")]);
ad("골루그 자폭 → 드래펄트 숨음",{sp:"골루그",ab:"노가드"},{sp:"드래펄트",ab:"틈새포착"},hid("자폭","고스트다이브"));
ad("골루그 지진 → 드래펄트 숨음",{sp:"골루그",ab:"노가드"},{sp:"드래펄트",ab:"틈새포착"},hid("지진","고스트다이브"));
ad("드래펄트 록온 → 파도타기 → 골루그 구멍파기",{sp:"드래펄트",ab:"틈새포착"},{sp:"골루그",ab:"철주먹"},[T("록온","칼춤"),...hid("파도타기")]);
fs.writeFileSync("s4.json",JSON.stringify(E));console.log(E.length);
}
