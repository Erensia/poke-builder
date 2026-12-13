// E8-a ② 능력치·데미지 배율 대조 도구 (2026-11-29). 경로는 이 PC 임시 폴더 기준이라 실행 시 바꾼다. 사용법은 영역 문서 §16 참고.
const fs=require('fs');const T="C:/Users/fnrld/.claude/jobs/bc44650d/tmp";
const {Dex}=require(T+"/sd/dist/sim");const d=Dex.forFormat(Dex.formats.get('gen9championsbssregmc'));
const TY={노말:"Normal",불꽃:"Fire",물:"Water",전기:"Electric",풀:"Grass",얼음:"Ice",격투:"Fighting",독:"Poison",땅:"Ground",비행:"Flying",에스퍼:"Psychic",벌레:"Bug",바위:"Rock",고스트:"Ghost",드래곤:"Dragon",악:"Dark",강철:"Steel",페어리:"Fairy"};
const CAT={physical:"Physical",special:"Special",status:"Status"};
const moves=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/moves.json","utf8"));
const sd=d.moves.all().filter(m=>!m.isNonstandard||m.isNonstandard==="Past");
const P=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/samplePartyPresets.json","utf8"));
const used=new Set();for(const p of P)for(const s of p.slots)for(const m of s.moves)used.add(m);
const out={},amb={};
for(const m of moves){ if(!used.has(m.id))continue;
 const c=sd.filter(x=>x.type===TY[m.type]&&x.category===CAT[m.category]&&(x.accuracy===true?0:x.accuracy)===(m.accuracy??0)&&x.basePower===(m.power??0)&&x.priority===m.priority&&!!x.flags.contact===!!m.makesContact);
 if(c.length===1)out[m.id]=c[0].name;else amb[m.id]=c.map(x=>x.name);}
console.log(JSON.stringify({n:Object.keys(out).length,amb},null,0));
fs.writeFileSync(T+"/movemap.json",JSON.stringify(out));
