// node 8.6-A9-review-a10.mjs → a10.json (A10 결정 항목: 앞 턴 결과 → 열불내기)
import fs from "fs";const C={sp:"아머까오",ab:"프레셔",mv:["광합성"]};const U=l=>[...new Set(l.filter(m=>m!=="교체"))];const S=[];
const mk=(n,a,b,t,r=0.5,g={})=>S.push({n,a:[{sp:a[0],ab:a[1],mv:U(t.map(x=>x[0])),...g},{...C}],b:[{sp:b[0],ab:b[1],mv:U(t.map(x=>x[1]))},{...C}],t:t.map(x=>({a:x[0],b:x[1],...(x[2]??{})})),r});
const P=["파라블레이즈","타오르는불꽃"],Z=["잠만보","두꺼운지방"],X="흑안개",R="열불내기";
for(const m of ["광합성","아침햇살","달빛","날개쉬기"])mk("G1 HP 가득 "+m,P,Z,[[m,X],[R,X]]);
for(const m of ["겁나는얼굴","싫은소리"])mk("G5 클리어바디 "+m,P,["잠만보","클리어바디"],[[m,X],[R,X]]);
mk("G5 둔감 도발",P,["잠만보","둔감"],[["도발",X],[R,X]]);mk("G5 동성 헤롱헤롱",P,Z,[["헤롱헤롱",X],[R,X]]);
for(const r of [0.1,0.9])mk("헤롱헤롱으로 못 움직임 r"+r,P,Z,[["칼춤","헤롱헤롱"],["칼춤",X,{r}],[R,X,{r:0.6}]],0.6,{gd:"F"});
mk("사이코필드 흉내쟁이(전광석화)",["마스카나","변환자재"],Z,[["흉내쟁이","사이코필드"],["흉내쟁이","전광석화",{}],["흉내쟁이",X]]);
fs.writeFileSync("a10.json",JSON.stringify(S));
