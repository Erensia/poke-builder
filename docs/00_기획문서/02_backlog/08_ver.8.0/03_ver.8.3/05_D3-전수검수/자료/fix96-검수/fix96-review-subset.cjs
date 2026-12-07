// node subset.cjs base.err x.err  — x에 있는 시드만 base와 비교
const fs=require("fs");const rd=(f)=>Object.fromEntries(fs.readFileSync(f,"utf8").split("\n").filter(l=>l.startsWith("SEED ")).map(l=>{const [,s,w,t,h,fl]=l.split(" ");return [s,{w,t:+t,h,fl:fl||""}]}));
const a=rd(process.argv[2]),b=rd(process.argv[3]);let ch=[],win=0,dt=0;
for(const s of Object.keys(b)){if(a[s].h!==b[s].h){ch.push(+s);if(a[s].w!==b[s].w)win++;dt+=b[s].t-a[s].t;}}
console.log(process.argv[3],"바뀐 판",ch.length,"승자",win,"턴차",dt,"≤200:",ch.filter(x=>x<=200).length, ch.filter(x=>x<=200).join(","));
