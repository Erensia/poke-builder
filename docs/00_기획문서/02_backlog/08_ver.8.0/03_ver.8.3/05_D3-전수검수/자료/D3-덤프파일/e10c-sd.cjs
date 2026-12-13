// E10-c Showdown 쪽 실행기(교체 선택 이어가기 추가, E10-a 러너 파생)(연속기는 maxhits로 최대 타수 고정) — node e8a6-sd.cjs <빌드폴더> ; stdout = JSON {fp:{기술:지문}, res:{장면id: 턴별 관측}}
const PS = process.argv[2];
const { Battle, Teams, Dex } = require(PS + '/dist/sim');
const { S } = require(process.env.SCEN || './e10c-scen.cjs');
const setStr = (m) => `${m.sp[1]}${m.item ? ' @ ' + m.item[1] : ''}\nAbility: ${m.ab[1]}\nLevel: 50\n${m.moves.map((x) => '- ' + x[1]).join('\n')}`;
const fp = {};
for (const sc of S) for (const side of [sc.a, sc.d]) for (const m of side) for (const mv of m.moves) {
  const x = Dex.moves.get(mv[1]);
  fp[mv[0]] = x.exists ? { type: x.type, power: x.basePower, acc: x.accuracy, pri: x.priority, cat: x.category } : { missing: mv[1] };
}
const hz = (side) => ({ sp: side.sideConditions.spikes ? side.sideConditions.spikes.layers : 0, ts: side.sideConditions.toxicspikes ? side.sideConditions.toxicspikes.layers : 0, sr: !!side.sideConditions.stealthrock, web: !!side.sideConditions.stickyweb });
const res = {};
for (const sc of S) {
  const b = new Battle({ formatid: 'gen9championsbssregmc', seed: [1, 2, 3, 4] });
  b.setPlayer('p1', { name: 'p1', team: Teams.import(sc.a.map(setStr).join('\n\n')) });
  b.setPlayer('p2', { name: 'p2', team: Teams.import(sc.d.map(setStr).join('\n\n')) });
  if (b.requestState === 'teampreview') b.makeChoices('default', 'default');
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2));
  if (sc.maxhits) { b.sample = (a) => a[a.length - 1]; b.random = (m, n) => (n === undefined ? 0 : n - 1); }
  if (sc.dhp) b.p2.active[0].sethp(Math.floor(b.p2.active[0].maxhp * sc.dhp));
  if (sc.weather) b.field.setWeather(sc.weather[1], b.p1.active[0]);
  if (sc.dstatus) b.p2.active[0].setStatus(sc.dstatus[1]);
  if (sc.terrain) b.field.setTerrain(sc.terrain[1], b.p1.active[0]);
  if (sc.a[0].asleep) b.p1.active[0].setStatus('slp');
  if (sc.ahpAbs) b.p1.active[0].sethp(sc.ahpAbs);
  if (sc.dhpAbs) b.p2.active[0].sethp(sc.dhpAbs);
  if (sc.ahp) b.p1.active[0].sethp(Math.floor(b.p1.active[0].maxhp * sc.ahp));
  if (sc.a[0].half) b.p1.active[0].sethp(Math.floor(b.p1.active[0].maxhp / 2));
  const turns = [];
  try {
    for (const [ac, dc] of sc.plan) {
      const A = b.p1.active[0], D = b.p2.active[0];
      const a0 = A.hp, d0 = D.hp, dn = D.species.name;
      const c1 = typeof ac === 'number' ? 'move ' + (ac + 1) : 'switch 2', c2 = dc === 's1' ? 'switch 2' : 'move ' + (dc + 1);
      b.makeChoices(c1, c2);
      // 교체 선택 대기(유턴류·강제 교체 뒤 교체·기절 교체)는 남은 예비로 이어간다
      for (let g = 0; g < 3 && b.requestState === 'switch'; g++) {
        const n1 = b.p1.activeRequest && b.p1.activeRequest.forceSwitch && b.p1.activeRequest.forceSwitch[0];
        const n2 = b.p2.activeRequest && b.p2.activeRequest.forceSwitch && b.p2.activeRequest.forceSwitch[0];
        b.makeChoices(n1 ? 'switch 2' : 'pass', n2 ? 'switch 2' : 'pass');
      }
      const A2 = b.p1.active[0], D2 = b.p2.active[0];
      const bo = {}; for (const k of ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion']) if (D2.boosts[k]) bo[k] = D2.boosts[k];
      const ao = {}; for (const k of ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion']) if (A2.boosts[k]) ao[k] = A2.boosts[k];
      turns.push({ aLead: A2.species.name === sc.a[0].sp[1], dLead: D2.species.name === sc.d[0].sp[1], dName: D2.species.name, dLost: dn === D2.species.name ? d0 - D2.hp : null, dHp: D2.hp, aLost: a0 - A2.hp, dStatus: D2.status || null, aStatus: A2.status && sc.a[0].asleep ? 'slp-or-other' : (A2.status || null), dBoosts: bo, aBoosts: ao, aTypes: A2.getTypes().slice().sort().join(','), dTypes: D2.getTypes().slice().sort().join(','), aTrans: !!A2.transformed, aAbChanged: A2.ability !== A2.baseAbility, dAbChanged: D2.ability !== D2.baseAbility, aItem: A2.item || null, dItem: D2.item || null, dVolN: Object.keys(D2.volatiles).filter((v) => !['mustrecharge'].includes(v)).length, dHaz: hz(b.p2), aHaz: hz(b.p1), gravity: !!b.field.pseudoWeather.gravity, terrain: b.field.terrain || null, dVol: Object.keys(D2.volatiles).filter((v) => !['mustrecharge'].includes(v)).sort() });
    }
  } catch (e) { turns.push({ err: String(e.message).slice(0, 100) }); }
  res[sc.id] = turns;
}
console.log(JSON.stringify({ fp, res }));
