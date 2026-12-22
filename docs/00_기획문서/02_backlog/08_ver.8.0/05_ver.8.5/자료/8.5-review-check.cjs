// 8.5 데이터검수 검수 — Showdown bbd68c4f(M-D) vs 965a535 대조. 사용법: node 8.5-review-check.cjs <ps-new> <ps-old> <pokeapi csv 폴더> <8.5-데이터검수.md>
const [NEW, OLD, CSV, DOC] = process.argv.slice(2);
const fs = require('fs');
const csv = f => fs.readFileSync(`${CSV}/${f}`, 'utf8').trim().split('\n').slice(1).map(l => l.match(/("[^"]*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, '').replace(/^"|"$/g, '')));
const tbl = f => { const ko = {}, en = {}; for (const r of csv(f)) { if (r[1] === '3') ko[r[0]] = r[2]; if (r[1] === '9') en[r[2].toLowerCase().replace(/[^a-z0-9]/g, '')] = r[0]; } return id => ko[en[id]]; };
const K = { sp: tbl('pokemon_species_names.csv'), mv: tbl('move_names.csv') };
const mvko = id => (K.mv(id) === '깨뜨리다' ? '깨트리기' : K.mv(id)) || id; // PokeAPI 옛 이름 보정
const load = (ps, f) => { const { Dex } = require(ps + '/dist/sim'); const fm = Dex.formats.get(f); return { d: Dex.forFormat(fm), rt: Dex.formats.getRuleTable(fm) }; };
const N = load(NEW, 'gen9championsbssregmd'), O = load(OLD, 'gen9championsbssregmc');
const legal = ({ d, rt }) => d.species.all().filter(s => !s.isNonstandard && !rt.isBannedSpecies(s) && !s.battleOnly && !s.isMega).map(s => s.name);
const pool = (d, s) => new Set([...d.species.getMovePool(d.species.get(s).id)].filter(m => { const v = d.moves.get(m); return v.exists && !v.isNonstandard; }));
const ln = legal(N), lo = legal(O);
console.log('[종] 추가', ln.filter(x => !lo.includes(x)).join(', '), '/ 삭제', lo.filter(x => !ln.includes(x)).length);
for (const s of ln.filter(x => !lo.includes(x))) { const x = N.d.species.get(s); console.log(' ', s, x.types.join('/'), Object.values(x.baseStats).join('/'), Object.values(x.abilities).join(','), x.weightkg, x.gender || '암수', pool(N.d, s).size); }
console.log('[메가 추가]'); const om = new Set(O.d.species.all().filter(s => s.isMega && !s.isNonstandard).map(s => s.name));
for (const s of N.d.species.all().filter(s => s.isMega && !s.isNonstandard && !om.has(s.name))) console.log(' ', s.name, Object.values(s.baseStats).join('/'), Object.values(s.abilities).join(','), s.weightkg);
console.log('[개굴닌자나이트]', JSON.stringify(N.d.items.get('greninjite').megaStone));
// 기존 종(폼·battleOnly 포함) 특성·종족값·타입·몸무게 변화
for (const s of N.d.species.all()) { if (s.isNonstandard) continue; const p = O.d.species.get(s.name); if (!p.exists || p.isNonstandard) continue;
  if (JSON.stringify([s.abilities, s.baseStats, s.types, s.weightkg]) !== JSON.stringify([p.abilities, p.baseStats, p.types, p.weightkg])) console.log('[기존 종 변화]', s.name); }
// 기술 값 변화
const S = m => JSON.stringify([m.type, m.category, m.basePower, m.accuracy, m.pp, m.priority, m.target, m.flags, m.secondaries]);
for (const m of N.d.moves.all()) { if (m.isNonstandard) continue; const p = O.d.moves.get(m.id); if (p.exists && !p.isNonstandard && S(m) !== S(p)) console.log('[기술 값]', mvko(m.id), S(p), '->', S(m)); }
// 기존 종 기술폭 변화(B2)
const add = {}; for (const s of lo) { const a = pool(N.d, s), b = pool(O.d, s); for (const m of a) if (!b.has(m)) (add[m] = add[m] || []).push(s); for (const m of b) if (!a.has(m)) console.log('[B2 삭제]', m, s); }
for (const [m, l] of Object.entries(add)) console.log('[B2 추가]', mvko(m), l.length, l.join(', '));
// §6 champions 쪽 방향 확인 (켄타로스 팔데아 폼은 영문 이름으로)
const form = { '켄타로스(팔데아/워터종)': 'Tauros-Paldea-Aqua' };
const ko2 = {}; for (const s of ln) { const x = N.d.species.get(s); ko2[K.sp(x.baseSpecies.toLowerCase().replace(/[^a-z0-9]/g, '')) + (x.forme ? `(${x.forme})` : '')] = s; }
const t = fs.readFileSync(DOC, 'utf8').split('## 6.')[1].split('## 7.')[0];
for (const l of t.split('\n')) { const m = l.match(/^\| (추가|삭제) \| (\S+) \| \d+ \| (.+) \|$/); if (!m) continue;
  for (const k of m[3].split(', ')) { const s = form[k] || ko2[k] || ko2[k.replace('(히스이)', '(Hisui)').replace('(알로라)', '(Alola)')]; if (!s) continue;
    const has = [...pool(N.d, s)].some(id => mvko(id) === m[2]); if ((m[1] === '추가') !== has) console.log('[§6 불일치]', m[1], m[2], k); } }
const P = s => new Set([...pool(N.d, s)].map(mvko)); const aq = P('Tauros-Paldea-Aqua'), bl = P('Tauros-Paldea-Blaze');
console.log('[블레이즈−워터]', [...bl].filter(x => !aq.has(x)).join(','), '[워터−블레이즈]', [...aq].filter(x => !bl.has(x)).join(','));
