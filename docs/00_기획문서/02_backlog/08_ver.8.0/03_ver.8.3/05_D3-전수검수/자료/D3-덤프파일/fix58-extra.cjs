// fix-58 검수 보강: 다단 재반응·화상 위력, 유턴·레드카드 순서. Showdown 965a535.
const PS = process.argv[2];
const {Battle, Teams} = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\n${moves.map(m => '- ' + m).join('\n')}`;
const BENCH = set('Blissey', 'Natural Cure', ['Splash']);
function make(p1, p2, seed) {
  const b = new Battle({formatid: 'gen9championsbssregmc', seed});
  b.setPlayer('p1', {name: 'p1', team: Teams.import(p1.join('\n\n'))});
  b.setPlayer('p2', {name: 'p2', team: Teams.import(p2.join('\n\n'))});
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  return b;
}
const RE = /^\|(move|-status|-curestatus|-enditem|-damage|switch|drag|-hitcount)\|/;
const fmt = (b, n) => b.log.slice(n).filter(l => RE.test(l)).map(l => l.slice(1)).join(' / ');
// A. 다단 재반응: Double Kick + 정전기 + 리샘 → p1 -status 2회인 판 수
{ let twice = 0, once = 0, shown = false;
  for (let sd = 1; sd <= 400; sd++) {
    const b = make([set('Snorlax','Thick Fat',['Double Kick'],'Lum Berry'), BENCH],[set('Snorlax','Static',['Splash']), BENCH],[sd,sd+1,sd+2,sd+3]);
    const n = b.log.length; b.makeChoices('move 1','move 1');
    const k = b.log.slice(n).filter(l => /^\|-status\|p1a/.test(l)).length;
    if (k >= 2) { twice++; if (!shown) { shown = true; console.log('A 예시 seed '+sd+': '+fmt(b,n)+' => st='+b.p1.active[0].status); } } else if (k === 1) once++;
  }
  console.log(`A 다단+정전기+리샘: 1회 ${once}/400, 2회(치료 후 재반응) ${twice}/400`);
}
// B. 다단 화상 위력: Double Kick + 불꽃몸 (복숭아 유/무), 1타에 화상 걸린 판의 2타 피해
for (const item of ['Rawst Berry', undefined]) {
  let shown = false, cnt = 0;
  for (let sd = 1; sd <= 200 && cnt < 3; sd++) {
    const b = make([set('Snorlax','Thick Fat',['Double Kick'],item), BENCH],[set('Snorlax','Flame Body',['Splash']), BENCH],[sd,sd+1,sd+2,sd+3]);
    const n = b.log.length; b.makeChoices('move 1','move 1');
    const L = b.log.slice(n);
    const iS = L.findIndex(l => /^\|-status\|p1a.*brn/.test(l));
    const dmg = L.map((l,i)=>[l,i]).filter(([l]) => /^\|-damage\|p2a: Snorlax\|\d+\/235$/.test(l));
    if (iS >= 0 && dmg.length >= 2 && dmg[0][1] < iS) { cnt++; console.log(`B ${item||'열매없음'} seed ${sd}: ${fmt(b,n)}`); }
  }
}
// C. 유턴 + 정전기 + 리샘: 교체 전에 치료?
{ for (let sd = 1; sd <= 200; sd++) {
    const b = make([set('Snorlax','Thick Fat',['U-turn'],'Lum Berry'), BENCH],[set('Snorlax','Static',['Splash']), BENCH],[sd,sd+1,sd+2,sd+3]);
    const n = b.log.length; b.makeChoices('move 1','move 1');
    if (b.log.slice(n).some(l => /^\|-status\|p1a/.test(l))) { if (b.requestState==='switch') b.makeChoices('switch 2',''); console.log('C 유턴 seed '+sd+': '+fmt(b,n)); break; }
  } }
// D. 레드카드 + 정전기 방어측, 공격측 리샘
{ for (let sd = 1; sd <= 200; sd++) {
    const b = make([set('Snorlax','Thick Fat',['Iron Head'],'Lum Berry'), BENCH],[set('Snorlax','Static',['Splash'],'Red Card'), BENCH],[sd,sd+1,sd+2,sd+3]);
    const n = b.log.length; b.makeChoices('move 1','move 1');
    if (b.log.slice(n).some(l => /^\|-status\|p1a/.test(l))) { const s = b.p1.pokemon.find(p=>p.species.name==='Snorlax'); console.log('D 레드카드 seed '+sd+': '+fmt(b,n)+` => 벤치 잠만보 st=${s.status||'-'} item=${s.item||'-'}`); break; }
  } }
// E. 체리열매(Update형) + 다단 정전기: 재반응 수
{ let twice = 0; for (let sd = 1; sd <= 400; sd++) {
    const b = make([set('Snorlax','Thick Fat',['Double Kick'],'Cheri Berry'), BENCH],[set('Snorlax','Static',['Splash']), BENCH],[sd,sd+1,sd+2,sd+3]);
    const n = b.log.length; b.makeChoices('move 1','move 1');
    if (b.log.slice(n).filter(l => /^\|-status\|p1a/.test(l)).length >= 2) twice++; }
  console.log(`E 다단+정전기+체리: 2회 ${twice}/400`); }
