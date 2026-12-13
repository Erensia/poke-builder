// fix-69 검수 — Showdown 965a535 픽업 실행 대조(S1~S10·S4b·T1·S4c·S11). 사용: node fix69-review-sd.cjs <showdown 경로(빌드 후)>
// fix-69 검수 — Showdown 965a535 픽업 실행 대조
const { Battle, Teams, Dex } = require(process.argv[2] + '/dist/sim');
const set = (sp, ab, moves, item = '', extra = '') => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\nLevel: 50\n${extra}${moves.map((m) => '- ' + m).join('\n')}`;
const F = (sp = 'Snorlax') => set(sp, 'Gluttony', ['Sleep Talk']);
function run(id, A, D, plan, prep, mid) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import((Array.isArray(A) ? A : [A, F()]).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import((Array.isArray(D) ? D : [D, F()]).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomChance = () => true;
  const n00 = 0;
  prep?.(b);
  const out = [b.log.slice(n00).filter((l) => /\|-(item|enditem)/.test(l)).join('  ')];
  for (const [c1, c2] of plan) {
    const n0 = b.log.length; b.makeChoices(c1, c2);
    out.push(b.log.slice(n0).filter((l) => /^\|(move|switch|drag|-item|-enditem|-heal|faint|turn)/.test(l)).join('  '));
    mid?.(b);
  }
  const p1 = b.p1.active[0], p2 = b.p2.active[0];
  console.log(`## ${id}\n  ${out.join('\n  ')}\n  => p1 ${p1.species.name} item=${p1.item || '-'} hp=${p1.hp}/${p1.maxhp} | p2 ${p2.species.name} item=${p2.item || '-'} lastItem=${p2.lastItem || '-'} used=${p2.usedItemThisTurn}`);
}
const DED = (ab = 'Pickup', mv = ['Thunderbolt'], item = '') => set('Dedenne', ab, mv, item);
const half = (side, f = 0.51) => (b) => { const p = b[side].active[0]; p.sethp(Math.floor(p.maxhp * f)); };
run('S1 픽업 기본(자뭉열매)', DED(), set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Sitrus Berry'), [['move 1', 'move 1']], half('p2'));
run('S1c 대조 정전기', DED('Static'), set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Sitrus Berry'), [['move 1', 'move 1']], half('p2'));
run('S2 데덴네 이미 도구 보유', DED('Pickup', ['Thunderbolt'], 'Leftovers'), set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Sitrus Berry'), [['move 1', 'move 1']], half('p2'));
run('S3 주운 자뭉열매 즉시 섭취(데덴네 HP 30%)', DED(), set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Sitrus Berry'), [['move 1', 'move 1']], (b) => { half('p2')(b); half('p1', 0.3)(b); });
run('S4 탈출버튼(상대 교체됨)', DED(), set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Eject Button'), [['move 1', 'move 1'], ['', 'switch 2']].slice(0, 1));
run('S5 풍선', DED('Pickup', ['Dazzling Gleam']), set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Air Balloon'), [['move 1', 'move 1']]);
run('S6 하양허브(상대 자기 랭크 하락 기술)', DED('Pickup', ['Sleep Talk']), set('Garchomp', 'Rough Skin', ['Close Combat'], 'White Herb'), [['move 1', 'move 1']]);
run('S7 던지기(상대가 열매를 던짐)', DED('Pickup', ['Sleep Talk']), set('Garchomp', 'Rough Skin', ['Fling'], 'Sitrus Berry'), [['move 1', 'move 1']]);
run('S8 레드카드(데덴네가 끌려 나감, 뒤는 펌킨인 픽업)', [DED(), set('Gourgeist', 'Pickup', ['Sleep Talk'])], set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Red Card'), [['move 1', 'move 1']]);
run('S9 수확 상대가 더 빠름(복원 먼저)', DED(), set('Exeggutor', 'Harvest', ['Sleep Talk'], 'Sitrus Berry'), [['move 1', 'move 1']], (b) => { half('p2')(b); b.p2.active[0].boosts.spe = 6; });
run('S9b 데덴네가 더 빠름(줍기 먼저)', DED(), set('Exeggutor', 'Harvest', ['Sleep Talk'], 'Sitrus Berry'), [['move 1', 'move 1']], half('p2'));
run('S10 열매 먹고 같은 턴 유턴으로 교체 → 2턴 뒤 복귀', DED('Pickup', ['Thunderbolt', 'Sleep Talk']), [set('Snorlax', 'Gluttony', ['U-turn'], 'Sitrus Berry'), F('Blissey')], [['move 1', 'move 1'], ['', 'switch 2'], ['move 2', 'switch 2'], ['move 2', 'move 1']], half('p2', 0.6));
{ // S4 다시: 탈출버튼 교체 선택을 넣어 턴을 끝까지
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([DED(), F()].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Eject Button'), F('Blissey')].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  const n0 = b.log.length; b.makeChoices('move 1', 'move 1'); b.choose('p2', 'switch 2'); b.choose('p1', 'pass').valueOf?.();
  console.log('## S4b 탈출버튼\n  ' + b.log.slice(n0).filter((l) => /^\|(move|switch|-item|-enditem|turn)/.test(l)).join('  ') + `\n  => p1 item=${b.p1.active[0].item || '-'} | 물러난 잠만보 used=${b.p2.pokemon.find(p=>p.species.name==='Snorlax').usedItemThisTurn}`);
}
{ // sd2

const F = (sp = 'Snorlax') => set(sp, 'Gluttony', ['Sleep Talk']);
for (const [id, D, turns] of [
  ['T1 배틀 시작 시드(1턴 말)', set('Rillaboom', 'Grassy Surge', ['Sleep Talk'], 'Grassy Seed'), 1],
  ['T1b 같은 시드, 1턴 말 줍기 확인 후 2턴', set('Rillaboom', 'Grassy Surge', ['Sleep Talk'], 'Grassy Seed'), 2],
]) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([set('Dedenne', 'Pickup', ['Sleep Talk']), F()].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([D, F()].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  const pre = b.log.filter((l) => /-enditem|-item/.test(l)).join('  ');
  const n0 = b.log.length;
  for (let t = 0; t < turns; t++) b.makeChoices('move 1', 'move 1');
  console.log(`## ${id}\n  시작: ${pre}\n  ${b.log.slice(n0).filter((l) => /^\|(-item|-enditem|turn)/.test(l)).join('  ')}\n  => p1 item=${b.p1.active[0].item || '-'}`);
}
}
{ // sd3

const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
b.setPlayer('p1', { name: 'p1', team: Teams.import([set('Dedenne', 'Pickup', ['Thunderbolt', 'Sleep Talk']), set('Snorlax', 'Gluttony', ['Sleep Talk'])].join('\n\n')) });
b.setPlayer('p2', { name: 'p2', team: Teams.import([set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Eject Button'), set('Garchomp', 'Rough Skin', ['U-turn'])].join('\n\n')) });
if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
const n0 = b.log.length;
b.makeChoices('move 1', 'move 1'); b.choose('p2', 'switch 2');
b.makeChoices('move 2', 'move 1'); b.choose('p2', 'switch 2');
console.log(b.log.slice(n0).filter((l) => /^\|(move|switch|-item|-enditem|turn)/.test(l)).join('\n'));
console.log('p1 item=', b.p1.active[0].item || '-', ' p2 active', b.p2.active[0].species.name);
}
{ // sd4

const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
b.setPlayer('p1', { name: 'p1', team: Teams.import([set('Dedenne', 'Pickup', ['Nuzzle']), set('Snorlax', 'Gluttony', ['Sleep Talk'])].join('\n\n')) });
b.setPlayer('p2', { name: 'p2', team: Teams.import([set('Snorlax', 'Gluttony', ['Sleep Talk'], 'Lum Berry'), set('Garchomp', 'Rough Skin', ['U-turn'])].join('\n\n')) });
if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
b.p1.active[0].setStatus('brn');
const n0 = b.log.length; b.makeChoices('move 1', 'move 1');
console.log(b.log.slice(n0).filter((l) => /^\|(move|-status|-curestatus|-item|-enditem|turn)/.test(l)).join('\n'));
console.log('p1 status=', b.p1.active[0].status || '-', 'item=', b.p1.active[0].item || '-');
}
