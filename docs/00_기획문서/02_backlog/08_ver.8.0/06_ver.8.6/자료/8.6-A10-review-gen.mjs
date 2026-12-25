// node 8.6-A10-review-gen.mjs <poke-builder> → s6.json(변화기 전부 × 상황) s7.json(변화기 위주 무작위 6턴)
import fs from "fs";const J=f=>JSON.parse(fs.readFileSync(process.argv[2]+"/src/data/"+f+".json"));
const MV=J("moves"),PK=J("pokemon"),AB=J("abilities").map(a=>a.id),IT=J("items");
const A={sp:"파라블레이즈",ab:"타오르는불꽃"},N={sp:"어흥염",ab:"맹화"},Z={sp:"잠만보",ab:"두꺼운지방"},C={sp:"아머까오",ab:"프레셔",mv:["흑안개"]};
const U=l=>[...new Set(l)];const X="날개쉬기";const S=[];
const mk=(n,a,b,t,o={})=>S.push({n,a:[{...a,mv:a.mv??U(t.map(x=>x.a))},C],b:[{...b,mv:b.mv??U(t.map(x=>x.b))},C],t,r:0.5,...o});
const all=(v)=>({atk:v,def:v,spa:v,spd:v,spe:v}),ev=(v)=>({accuracy:v,evasion:v});
const ST=MV.filter(m=>m.category==="status").map(m=>m.id);
const herbs=IT.filter(i=>!/나이트/.test(i.id)).map(i=>i.id);
const B="도우미"; // 상대는 싱글에서 실패하는 도우미
for(const m of ST){
 for(const [un,u] of [["고스트",A],["비고스트",N]]) for(const hp of [0,60]) {
  const h=hp?{ahp:hp,bhp:hp}:{};
  const P={내상한:{astg:{...all(6),...ev(6)}},내바닥:{astg:{...all(-6),...ev(-6)}},상대바닥:{bstg:{...all(-6),...ev(-6)}},상대상한:{bstg:{...all(6),...ev(6)}},공방상한:{astg:{atk:6,def:6}},공방상한스핏바닥:{astg:{atk:6,def:6,spe:-6}},공만바닥:{bstg:{atk:-6}},방만상한:{astg:{def:6,spd:6}},회피상한:{astg:{evasion:6}},회피바닥:{bstg:{evasion:-6}},보통:{}};
  for(const p in P)mk(`${m}|${un}|${p}|hp${hp}`,u,Z,[{a:m,b:B,...P[p],...h},{a:m,b:B,...P[p]}]);
 }
 for(const ab of AB)for(const hp of [0,60]){const h=hp?{ahp:hp,bhp:hp}:{};mk(`${m}|상대특성${ab}|hp${hp}`,A,{...Z,ab},[{a:m,b:B,...h},{a:m,b:B}]);if(!hp)mk(`${m}|내특성${ab}`,{...A,ab},Z,[{a:m,b:B},{a:m,b:B}]);}
 for(const it of herbs){mk(`${m}|상대도구${it}`,A,{...Z,it},[{a:m,b:B},{a:m,b:B}]);mk(`${m}|내도구${it}`,{...A,it},Z,[{a:m,b:B},{a:m,b:B}]);}
 for(const pre of ["흰안개","신비의부적","흑안개","그래스필드","미스트필드","일렉트릭필드","사이코필드","대타출동","기충전","하품","이상한빛","도발","멸망의노래","희망사항","씨뿌리기","스텔스록","리플렉터","비바라기","쾌청","방어"])for(const hp of [0,60]){const h=hp?{ahp:hp,bhp:hp}:{};mk(`${m}|상대가 ${pre}|hp${hp}`,A,Z,[{a:B,b:pre},{a:m,b:B,...h},{a:m,b:B}]);mk(`${m}|내가 ${pre}|hp${hp}`,A,Z,[{a:pre,b:B},{a:m,b:B,...h},{a:m,b:B}]);}
 // 대타 + 면역/특성, 흰안개 + 틈새포착
 for(const [zn,z] of Object.entries({풀:{sp:"이상해꽃",ab:"심록"},땅:{sp:"하마돈",ab:"모래의힘"},고스트:{sp:"팬텀",ab:"저주받은바디"},강철:{sp:"보스로라",ab:"옹골참"},불꽃:{sp:"윈디",ab:"맹화"},방음:{...Z,ab:"방음"},클리어바디:{...Z,ab:"클리어바디"},황금몸:{sp:"타부자고",ab:"황금몸"},매직미러:{sp:"브리무음",ab:"매직미러"},방진:{...Z,ab:"방진"},둔감:{...Z,ab:"둔감"},아로마베일:{...Z,ab:"아로마베일"}}))mk(`${m}|대타+${zn}`,N,z,[{a:m,b:B,bsub:1},{a:m,b:B,bsub:1}]);
 for(const pre of ["흰안개","신비의부적","대타출동"])mk(`${m}|틈새포착+${pre}`,{...A,ab:"틈새포착"},Z,[{a:B,b:pre},{a:m,b:B}]);
 for(const st of ["par","brn","tox","slp","frz"]){mk(`${m}|상대${st}`,A,Z,[{a:m,b:B,bst:st},{a:m,b:B}]);}
}
fs.writeFileSync("s6.json",JSON.stringify(S));console.log(S.length);
// s7 무작위: 변화기 위주 6턴
let q=20261225;const R=n=>{q=(Math.imul(q,1103515245)+12345)>>>0;return (q>>>8)%n;},pick=a=>a[R(a.length)];
const NOT=new Set(["멸망의노래","추억의선물","치유소원","초승달춤"]);const pool=ST.filter(m=>!NOT.has(m));
const core=MV.filter(m=>m.category==="status"&&(m.statChanges||m.inflictsVolatile)&&!NOT.has(m.id)).map(m=>m.id);const T=[];
const wr=(o)=>({...o,it:R(4)?undefined:pick(["하양허브","멘탈허브","시몬열매","리샘열매","먹다남은음식","클리어참"].filter(i=>herbs.includes(i))),gd:R(2)?"F":"M"});
for(let i=0;i<30000;i++){const side=()=>{const p=pick(PK);return wr({sp:p.id,ab:R(3)?pick(p.abilities.filter(x=>x!=="일루전").concat(p.abilities.every(x=>x==="일루전")?["위협"]:[])):pick(AB.filter(x=>x!=="일루전")),mv:U([pick(core),pick(core),pick(pool),pick(pool)])});};const a=side(),b=side();
 T.push({n:"무작위"+i,a:[a,C],b:[b,C],r:0.5,t:Array.from({length:6},()=>({a:pick(a.mv),b:pick(b.mv),r:pick([0.1,0.3,0.5,0.7,0.9])}))});}
fs.writeFileSync("s7.json",JSON.stringify(T));console.log(T.length,herbs.filter(i=>/허브|클리어참/.test(i)));
