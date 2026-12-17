// 8.5 L3 검수 전수 대조(분류·기술 값·싱글 실패 후보·배우는 종) — node l3-review-audit.cjs <SD 빌드> <저장소>
const [SD,ROOT]=process.argv.slice(2);const fs=require("fs");
const {Dex}=require(SD+"/dist/sim");const d=Dex.forFormat("gen9championsbssregmd");
const ours=require(ROOT+"/src/data/moves.json"),pk=require(ROOT+"/src/data/pokemon.json");
const base=ROOT+"/docs/00_기획문서/02_backlog/08_ver.8.0/";const map={};
for(const r of require(base+"03_ver.8.3/05_D3-전수검수/자료/D3-검수자료/E10-기술대응표.json"))map[r.ko]=r.id;
for(const m of fs.readFileSync(SD+"/data/text/ko/moves.ts","utf8").matchAll(/^\t(\w+): \{\n\t\tname: "([^"]+)"/gm))if(!map[m[2]])map[m[2]]=m[1];
const g=n=>d.moves.get(map[n]);console.log("대응없음",ours.filter(m=>!g(m.name).exists).map(m=>m.name));
const F={펀치:"punch",물기:"bite",파동:"pulse","구슬/폭탄":"bullet",베기:"slicing",바람:"wind",춤:"dance",가루:"powder",소리:"sound"};
const cls=new Set(ours.flatMap(m=>m.classification??[]));console.log([...cls]);
for(const c in F){const x=ours.filter(m=>!!g(m.name).flags[F[c]]!==(m.classification??[]).includes(c));console.log(c,ours.filter(m=>(m.classification??[]).includes(c)).length,"차이:",x.map(m=>m.name+(g(m.name).flags[F[c]]?"(SD있음)":"(SD없음)")).join())}
const bt=ours.filter(m=>(m.tags??[]).some(t=>t=="구슬"||t=="폭탄")!==!!g(m.name).flags.bullet);console.log("폭탄 tags vs bullet 차이",bt.map(m=>m.name));
console.log("tags 펀치/베기/턱/바람 vs SD");for(const[t,f]of[["펀치","punch"],["베기","slicing"],["바람","wind"],["턱","bite"],["물기","bite"],["소리","sound"],["파동","pulse"],["춤","dance"],["가루","powder"]])console.log(t,ours.filter(m=>(m.tags??[]).includes(t)!==!!g(m.name).flags[f]).map(m=>m.name).join());
console.log("\n== 값");for(const m of ours){const s=g(m.name);const o=[];
 const cat={physical:"Physical",special:"Special",status:"Status"}[m.category];if(cat!==s.category)o.push("분류 "+m.category+"/"+s.category);
 if((m.power??0)!==s.basePower)o.push("위력 "+m.power+"/"+s.basePower);
 const a=s.accuracy===true?null:s.accuracy;if((m.accuracy??null)!==a)o.push("명중 "+m.accuracy+"/"+a);
 if((m.priority??0)!==s.priority)o.push("우선도 "+m.priority+"/"+s.priority);
 const pp=s.noPPBoosts?s.pp:(d.calculatePP?d.calculatePP(s,3):null);const p2=s.pp*0.8+4; if(m.pp!==p2&&m.pp!==pp)o.push("PP "+m.pp+"/"+pp+"/"+p2);
 if(!!m.makesContact!==!!s.flags.contact)o.push("접촉 "+m.makesContact+"/"+!!s.flags.contact);
 if(o.length)console.log(m.name,s.id,o.join("; "))}
console.log("\n== 싱글 실패 후보");for(const m of ours){const s=g(m.name);if(["adjacentAlly","allies","allySide","allyTeam","adjacentAllyOrSelf"].includes(s.target)||/activePerHalf|gameType/.test([s.onTry,s.onTryHit,s.onHit,s.onTryMove].join()))console.log(m.name,s.id,s.target,"failsInSingles="+!!m.failsInSingles)}
const has=n=>pk.filter(p=>p.learnset.includes(n)).map(p=>p.name);
for(const n of ["드래곤옐","코칭","암해머","브레이크클로","에어커터","록블라스트","전자포","암석포","부리캐논","코트체인지"])console.log(n,has(n).length,["암해머","브레이크클로","전자포","암석포","부리캐논","코트체인지"].includes(n)?has(n).join():"");
console.log("옐|코칭 & 발구르기",pk.filter(p=>p.learnset.includes("분함의발구르기")&&(p.learnset.includes("드래곤옐")||p.learnset.includes("코칭"))).length);
const ab=n=>pk.filter(p=>[...(p.abilities||[]),p.hiddenAbility,...(p.megaEvolutions||[]).map(x=>x.ability)].includes(n));
for(const[a,ms]of[["철주먹",["암해머"]],["예리함",["브레이크클로"]],["바람타기",["에어커터"]],["풍력발전",["에어커터"]],["방탄",[]]])console.log(a,ab(a).map(p=>p.name+":"+ms.filter(m=>p.learnset.includes(m)).join()).join(" "));
