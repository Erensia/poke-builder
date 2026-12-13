// node seeddiff.cjs base.err patch.err → 바뀐 판 목록
const fs=require("fs");const rd=f=>new Map(fs.readFileSync(f,"utf8").split("\n").filter(l=>l.startsWith("SEED ")).map(l=>{const[,s,w,t,h]=l.split(" ");return[+s,{w,t:+t,h}]}));
const a=rd(process.argv[2]),b=rd(process.argv[3]);const ch=[];
for(const[s,x]of a){const y=b.get(s);if(y&&x.h!==y.h)ch.push(`${s}(${x.w}→${y.w},턴${x.t}→${y.t})`)}
console.log(`바뀐 판 ${ch.length}: ${ch.join(" ")}`);
