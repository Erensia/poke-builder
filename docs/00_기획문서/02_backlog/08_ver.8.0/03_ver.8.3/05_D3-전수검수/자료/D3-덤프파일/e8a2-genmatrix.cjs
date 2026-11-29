// E8-a ② 능력치·데미지 배율 대조 도구 (2026-11-29). 경로는 이 PC 임시 폴더 기준이라 실행 시 바꾼다. 사용법은 영역 문서 §16 참고.
const fs=require('fs');const T="C:/Users/fnrld/.claude/jobs/bc44650d/tmp";
const {Dex}=require(T+"/sd/dist/sim");const d=Dex.forFormat(Dex.formats.get('gen9championsbssregmc'));
const P=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/samplePartyPresets.json","utf8"));
const PK=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/pokemon.json","utf8"));
const MV=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/moves.json","utf8"));
const IT=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/items.json","utf8"));
const AB=JSON.parse(fs.readFileSync("E:/05_poke-builder/src/data/abilities.json","utf8"));
const movemap=JSON.parse(fs.readFileSync(T+"/movemap.json","utf8"));
const manual={이판사판태클:"Double-Edge",깨물어부수기:"Crunch",깨트리기:"Brick Break",돌림노래:"Round",오물폭탄:"Sludge Bomb",독찌르기:"Poison Jab",고스트다이브:"Phantom Force",매지컬샤인:"Dazzling Gleam",하이퍼보이스:"Hyper Voice",사이코키네시스:"Psychic",사이코쇼크:"Psyshock",역린:"Outrage",원시의힘:"Ancient Power",드레인펀치:"Drain Punch",물의파동:"Water Pulse",인파이트:"Close Combat",엄청난힘:"Superpower",벌레의야단법석:"Bug Buzz",웨더볼:"Weather Ball",파도타기:"Surf",폭포오르기:"Waterfall",브레이브버드:"Brave Bird",불꽃펀치:"Fire Punch",에너지볼:"Energy Ball",와이드포스:"Expanding Force",병상첨병:"Hex",원념의칼:"Bitter Blade",물거품아리아:"Sparkling Aria",열불내기:"Temper Flare",대지의파동:"Terrain Pulse",자이로볼:"Gyro Ball",헤비봄버:"Heavy Slam",방전:"Discharge",볼트체인지:"Volt Switch",불꽃춤:"Fiery Dance",흡혈:"Leech Life",성스러운칼:"Sacred Sword",분화:"Eruption",전광쌍격:"Double Shock",드럼어택:"Drum Beating",페이탈클로:"Dire Claw",시저크로스:"X-Scissor",죽기살기:"Endeavor"};
const iname={박식안경:"Wise Glasses",생명의구슬:"Life Orb",달인의띠:"Expert Belt",힘의머리띠:"Muscle Band",구애스카프:"Choice Scarf",금속코트:"Metal Coat",울퉁불퉁멧:"Rocky Helmet",저주의부적:"Spell Tag",기합의띠:"Focus Sash",먹다남은음식:"Leftovers",자뭉열매:"Sitrus Berry",리샘열매:"Lum Berry",하양허브:"White Herb",유루열매:"Leppa Berry",신비의물방울:"Mystic Water"};
const AEN=JSON.parse(JSON.stringify({근성:"Guts",급류:"Torrent",눈치우기:"Slush Rush",단단한발톱:"Tough Claws",두꺼운지방:"Thick Fat",맹화:"Blaze",멀티스케일:"Multiscale",배틀스위치:"Stance Change",벌레의알림:"Swarm",심록:"Overgrow",엽록소:"Chlorophyll",예리함:"Sharpness",우격다짐:"Sheer Force",적응력:"Adaptability",질풍날개:"Gale Wings",짓궂은마음:"Prankster",천진:"Unaware",철주먹:"Iron Fist",테크니션:"Technician",페어리스킨:"Pixilate",하드록:"Solid Rock"}));
const key=(b)=>[b.hp,b.atk,b.def,b.spa,b.spd,b.spe].join();const sm={};for(const s of Dex.species.all())(sm[key(s.baseStats)]??=[]).push(s);
const sp=(id)=>{const x=PK.find(p=>p.id===id);const c=(sm[key(x.baseStats)]||[]).filter(s=>!s.battleOnly&&!s.forme);return c[0]?.name};
const mvById=Object.fromEntries(MV.map(m=>[m.id,m]));
const seen=new Set(),list=[];const miss=new Set();
const defenders=[["Snorlax","잠만보","Thick Fat","두꺼운지방"],["Dragonite","망나뇽","Multiscale","멀티스케일"],["Rhyperior","거대코뿌리","Solid Rock","하드록"],["Vaporeon","샤미드","Water Absorb","저수"],["Clefable","픽시","Unaware","천진"]];
for(const p of P)for(const s of p.slots){ if(!AEN[s.ability])continue; if(/나이트/.test(s.item||""))continue;
 const k=s.pokemonId+"|"+s.item+"|"+s.ability; const spn=sp(s.pokemonId); if(!spn){miss.add("종:"+s.pokemonId);continue}
 for(const mk of s.moves){ const m=mvById[mk]; if(!m||!m.power)continue; const me=movemap[mk]||manual[mk]; if(!me){miss.add("기술:"+mk);continue}
  const sig=k+"|"+mk; if(seen.has(sig))continue;seen.add(sig);
  if(s.item&&!iname[s.item]){miss.add("도구:"+s.item);}
  for(const df of defenders){ list.push({id:`${s.pokemonId}/${s.ability}/${s.item||"-"}/${mk}/vs${df[1]}`,a:{sp:spn,spk:s.pokemonId,ab:AEN[s.ability],abk:s.ability,item:s.item?iname[s.item]:undefined,itemk:s.item||undefined},d:{sp:df[0],spk:df[1],ab:df[2],abk:df[3]},mv:me,mvk:mk}); }
 }}
fs.writeFileSync(T+"/matrix.json",JSON.stringify(list));console.log(list.length,"장면 / 미매핑:",[...miss].join(", "));
