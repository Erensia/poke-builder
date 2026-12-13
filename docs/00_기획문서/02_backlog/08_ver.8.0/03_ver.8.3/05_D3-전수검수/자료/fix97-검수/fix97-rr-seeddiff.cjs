// node seeddiff.cjs base.err patch.err → 바뀐 판 수·승자 바뀜·턴 합 차·시드 1~200 중 바뀐 판
const fs=require("fs");const rd=f=>new Map(fs.readFileSync(f,"utf8").split("\n").filter(l=>l.startsWith("SEED ")).map(l=>{const[,s,w,t,h]=l.split(" ");return[+s,{w,t:+t,h}]}));
const a=rd(process.argv[2]),b=rd(process.argv[3]);let n=0,win=0,dt=0;const low=[];
for(const[s,x]of a){const y=b.get(s);if(!y)continue;if(x.h!==y.h){n++;if(x.w!==y.w)win++;dt+=y.t-x.t;if(s<=200)low.push(s)}}
console.log(`바뀐 판 ${n} · 승자 바뀜 ${win} · 턴 합 차 ${dt>=0?"+":""}${dt} · 시드1~200: ${low.join(",")||"없음"}`);
