const fs=require("fs");const rd=(f)=>Object.fromEntries(fs.readFileSync(f,"utf8").split("\n").filter(l=>l.startsWith("SEED ")).map(l=>{const [,s,w,t,h,fl]=l.split(" ");return [s,{w,t:+t,h,fl:fl||""}]}));
const a=rd(process.argv[2]),b=rd(process.argv[3]);let ch=[],win=0,dt=0;const byFlag={};
for(const s of Object.keys(a)){if(a[s].h!==b[s].h){ch.push(+s);if(a[s].w!==b[s].w)win++;dt+=b[s].t-a[s].t;const k=b[s].fl||a[s].fl||"(없음)";byFlag[k]=(byFlag[k]||0)+1;}}
console.log("바뀐 판",ch.length,"승자 변경",win,"턴 합 차",dt,"1~200 중",ch.filter(x=>x<=200));console.log(byFlag);console.log("SEEDS="+ch.join(","));
