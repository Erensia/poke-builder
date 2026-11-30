// fix-65 검수 사전 확인(2026-11-30) — 사용: node fix65-technician-probe.cjs <showdown-build.cjs로 만든 출력 폴더>
//  테크니션이 위력 변동 기술에서 Showdown에서 발동하는지(테크니션 피해 / 대조군 피해 비율 ≈ 1.5면 발동)
const PS = process.argv[2];
const { Battle, Teams } = require(PS + '/dist/sim');
const set = (sp, ab, moves, item) => `${sp}${item ? ' @ ' + item : ''}\nAbility: ${ab}\nLevel: 50\n${moves.map((m) => '- ' + m).join('\n')}`;
function dmg(ab, mv, o) {
  o = o || {};
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import([set(o.atk || 'Scizor', ab, [mv], o.item), set('Snorlax', 'Thick Fat', ['Splash'])].join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import([set(o.def || 'Snorlax', 'Thick Fat', [o.dmv || 'Splash']), set('Snorlax', 'Thick Fat', ['Splash'])].join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  const A = b.p1.active[0], D = b.p2.active[0];
  if (o.prep) o.prep(b, A, D);
  const hp0 = D.hp;
  b.makeChoices('move 1', 'move 1');
  return { dmg: hp0 - D.hp, bp: null };
}
const rows = [
  ['Acrobatics 무도구', 'Acrobatics'], ['Acrobatics 도구', 'Acrobatics', { item: 'Oran Berry' }],
  ['Facade 기본', 'Facade'], ['Hex 기본', 'Hex'],
  ['Echoed Voice 1회', 'Echo Voice'.replace('Echo Voice', 'Echoed Voice')],
  ['Payback(승부굳히기) 선공', 'Payback'], ['Revenge(보복) 선공', 'Revenge'],
  ['Stored Power 부스트 0', 'Stored Power'], ['Stored Power 공격+3', 'Stored Power', { prep: (b, A) => { A.boosts.atk = 3; } }],
  ['Solar Beam 쾌청 아님+파워허브', 'Solar Beam', { item: 'Power Herb' }], ['Solar Beam 비+파워허브', 'Solar Beam', { item: 'Power Herb', prep: (b, A) => { b.field.setWeather('raindance', A); } }],
  ['Grass Knot vs 잠만보', 'Grass Knot'], ['Grass Knot vs 피카츄', 'Grass Knot', { def: 'Pikachu' }],
  ['안다리걸기(Low Kick) vs 피카츄', 'Low Kick', { def: 'Pikachu' }],
  ['Electro Ball vs 잠만보', 'Electro Ball'], ['Electro Ball vs 피카츄(더 빠름)', 'Electro Ball', { def: 'Pikachu' }],
  ['Reversal 만피', 'Reversal'], ['Flail 만피', 'Flail'],
  ['Fling 오랭열매', 'Fling', { item: 'Oran Berry' }], ['Fling 구애머리띠', 'Fling', { item: 'Choice Band' }],
  ['Crush Grip 만피', 'Crush Grip'], ['Crush Grip 반피', 'Crush Grip', { prep: (b, A, D) => { D.sethp(Math.floor(D.maxhp / 2)); } }],
  ['Knock Off 도구없음', 'Knock Off'], ['Knock Off 도구있음', 'Knock Off', { prep: (b, A, D) => { D.setItem('Leftovers'); } }],
  ['Fury Cutter', 'Fury Cutter'], ['Triple Axel(1타째)', 'Triple Axel'],
  ['Rising Voltage 필드없음', 'Rising Voltage'], ['Rising Voltage 일렉트릭필드', 'Rising Voltage', { prep: (b, A) => { b.field.setTerrain('electricterrain', A); } }],
  ['Weather Ball 날씨없음', 'Weather Ball'], ['Weather Ball 비', 'Weather Ball', { prep: (b, A) => { b.field.setWeather('raindance', A); } }],
  ['Venoshock 독없음', 'Venoshock'], ['Stomping Tantrum 기본', 'Stomping Tantrum'],
  ['Retaliate 기본(분풀이)', 'Retaliate'], ['Bolt Beak 선공', 'Bolt Beak'],
];
for (const [label, mv, o] of rows) {
  try {
    const t = dmg('Technician', mv, o), c = dmg('Swarm', mv, o);
    const r = c.dmg ? (t.dmg / c.dmg).toFixed(3) : 'n/a';
    console.log(label.padEnd(30), 'Tech', String(t.dmg).padStart(4), '대조', String(c.dmg).padStart(4), '비', r, Math.abs(t.dmg / c.dmg - 1.5) < 0.06 ? '발동' : '미발동');
  } catch (e) { console.log(label.padEnd(30), '오류', String(e.message).slice(0, 60)); }
}
