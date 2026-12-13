// fix-92 검수 보조(Showdown): 필드 대상 트릭룸·코트체인지가 상대 회피 +6 / 사용자 명중 −6에서 빗나가는지 — 난수를 덮지 않고 시드 20개
// node fix92-review-sd-field.cjs <SD 빌드 폴더>
const { Battle, Teams } = require(process.argv[2] + '/dist/sim');
for (const [mv, chk] of [['Trick Room', (b) => !!b.field.pseudoWeather.trickroom], ['Court Change', (b) => !!b.p2.sideConditions.stealthrock]])
  for (const mode of ['evasion+6', 'accuracy-6']) {
    let ok = 0, miss = 0;
    for (let s = 1; s <= 20; s++) {
      const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [s, 2, 3, 4] });
      b.setPlayer('p1', { name: 'p1', team: Teams.import(`Scovillain\nAbility: Chlorophyll\nLevel: 50\n- ${mv}`) });
      b.setPlayer('p2', { name: 'p2', team: Teams.import(`Snorlax\nAbility: Gluttony\nLevel: 50\n- Sleep Talk`) });
      if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
      if (mode === 'evasion+6') b.p2.active[0].boosts.evasion = 6; else b.p1.active[0].boosts.accuracy = -6;
      if (mv === 'Court Change') b.p1.addSideCondition('stealthrock', b.p2.active[0]);
      const n0 = b.log.length; b.makeChoices('move 1', 'move 1');
      if (chk(b)) ok++; if (b.log.slice(n0).some((l) => l.startsWith('|-miss|'))) miss++;
    }
    console.log(`${mv} | ${mode} | 성공 ${ok}/20 · -miss ${miss}`);
  }
