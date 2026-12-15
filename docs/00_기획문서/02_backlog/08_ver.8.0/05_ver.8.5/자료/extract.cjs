// 사용법: node extract.cjs <showdown 빌드 폴더> <pokeapi csv 폴더> <프로젝트 루트> <출력 json>
const fs = require('fs');
const [SD, PA, ROOT, OUT] = process.argv.slice(2);
const { Dex, toID } = require(SD + '/dist/sim');
const d = Dex.mod('champions');

const csv = (f) => fs.readFileSync(`${PA}/${f}.csv`, 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
const koMap = (base, names) => {
  const ident = new Map(csv(base).map((r) => [r[0], toID(r[1])]));
  const out = new Map();
  for (const r of csv(names)) if (r[1] === '3' && ident.has(r[0])) out.set(ident.get(r[0]), r[2]);
  return out;
};
const K = {
  move: koMap('moves', 'move_names'),
  ability: koMap('abilities', 'ability_names'),
  item: koMap('items', 'item_names'),
  species: koMap('pokemon_species', 'pokemon_species_names'),
};
const json = (f) => JSON.parse(fs.readFileSync(`${ROOT}/src/data/${f}.json`, 'utf8'));
const list = (x) => (Array.isArray(x) ? x : Object.values(x));
const ours = { pokemon: list(json('pokemon')), moves: list(json('moves')), abilities: list(json('abilities')), items: list(json('items')) };

const nospace = (s) => String(s).replace(/\s/g, '');
const invert = (m) => new Map([...m].map(([id, ko]) => [nospace(ko), id]));
K.move.set('brickbreak', '깨트리기'); K.move.set('covet', '탐내기');
K.ability.set('specialorder', '특상'); // PokeAPI에 없음 — 사용자 확인(게임 표기)
const FORM = { 히트로토무: 'rotomheat', 워시로토무: 'rotomwash', 프로스트로토무: 'rotomfrost', 스핀로토무: 'rotomfan', 커트로토무: 'rotommow',
  // 팔데아 3종은 종족값·타입 수가 같아 아래 폼 추정이 늘 블레이즈종을 고른다
  '켄타로스(팔데아/컴뱃종)': 'taurospaldeacombat', '켄타로스(팔데아/블레이즈종)': 'taurospaldeablaze', '켄타로스(팔데아/워터종)': 'taurospaldeaaqua' };
const EN = { move: invert(K.move), ability: invert(K.ability), species: invert(K.species) };

const legalMove = (id) => { const m = d.moves.get(id); return m.exists && !m.isNonstandard; };
const learnset = (s) => {
  const ls = d.data.Learnsets[s.id]?.learnset ? d.data.Learnsets[s.id] : d.data.Learnsets[toID(s.baseSpecies)];
  return ls && ls.learnset ? Object.keys(ls.learnset).filter(legalMove).sort() : [];
};
const ko = (kind, name) => K[kind].get(toID(name)) || `?${name}`;
const legal = d.species.all().filter((s) => !s.isNonstandard && s.tier !== 'Illegal');

// 1) 기술 값 대조
const moveDiff = [];
const unmatchedMoves = [];
for (const m of ours.moves) {
  const id = EN.move.get(nospace(m.name));
  if (!id) { unmatchedMoves.push(m.name); continue; }
  const s = d.moves.get(id);
  const sdv = { power: s.category === 'Status' ? null : s.basePower || null, accuracy: s.accuracy === true ? null : s.accuracy, priority: s.priority };
  const diff = {};
  for (const k of Object.keys(sdv)) {
    const a = m[k] ?? (k === 'priority' ? 0 : null);
    if (a !== sdv[k]) diff[k] = [a, sdv[k]];
  }
  // 챔피언스 PP = 표시 PP (mod가 계산한 값)
  const pp = s.pp * 0.8 + 4; // 챔피언스 PP = 원 PP × 0.8 + 4
  if (m.pp !== pp) diff.pp = [m.pp, pp, s.pp];
  if (Object.keys(diff).length || s.isNonstandard) moveDiff.push({ name: m.name, id, ...diff, ...(s.isNonstandard && { nonstandard: s.isNonstandard }) });
}

// 2) 기존 종 대조(학습기술·특성·종족값)
const dexByNum = new Map();
const unmatchedSpecies = [];
const learnsetDiff = [];
const statDiff = [];
const abilityDiff = [];
for (const p of ours.pokemon) {
  const baseKo = p.name.replace(/\(.*\)/, '').trim();
  const id = FORM[p.name] || EN.species.get(nospace(p.name)) || EN.species.get(nospace(baseKo));
  if (!id) { unmatchedSpecies.push(p.name); continue; }
  let s = d.species.get(id);
  dexByNum.set(s.num, true);
  const stats = (x) => [x.hp, x.atk, x.def, x.spa, x.spd, x.spe].join('/');
  // 지역 폼 등은 종족값이 같은 폼을 찾아 대응시킨다
  if (stats(s.baseStats) !== stats(p.baseStats)) {
    const alt = legal.find((x) => x.num === s.num && !x.isMega && stats(x.baseStats) === stats(p.baseStats) && x.types.length === p.types.length);
    if (alt) s = alt; else statDiff.push({ name: p.name, ours: stats(p.baseStats), sd: stats(s.baseStats), sdName: s.name });
  }
  const mine = new Set(p.learnset.map((n) => EN.move.get(nospace(n)) || n));
  const theirs = new Set(learnset(s));
  const add = [...theirs].filter((x) => !mine.has(x)).map((x) => ko('move', x));
  const del = [...mine].filter((x) => !theirs.has(x)).map((x) => K.move.get(x) || x);
  if (theirs.size && (add.length || del.length)) learnsetDiff.push({ name: p.name, sdName: s.name, add, del });
  const sdAb = new Set(Object.values(s.abilities).map((a) => toID(a)));
  const myAb = [...(p.abilities || []), p.hiddenAbility].filter(Boolean).map((a) => EN.ability.get(nospace(a)) || a);
  const a1 = [...sdAb].filter((x) => !myAb.includes(x)).map((x) => ko('ability', x));
  const a2 = myAb.filter((x) => !sdAb.has(x)).map((x) => K.ability.get(x) || x);
  if ((a1.length || a2.length) && !p.formVariants) abilityDiff.push({ name: p.name, sdName: s.name, add: a1, del: a2 });
}

// 3) 신규 종
const NEW = ['grumpig', 'flygon', 'zangoose', 'seviper', 'kecleon', 'regirock', 'regice', 'registeel', 'latias', 'latios', 'heatran', 'porygonz',
  'regigigas', 'cryogonal', 'cobalion', 'terrakion', 'virizion', 'greninjabond', 'regieleki', 'regidrago', 'dondozo', 'tatsugiri', 'flamigo', 'grafaiai'];
const describe = (id) => {
  const s = d.species.get(id);
  const forms = legal.filter((x) => x.num === s.num && x.id !== s.id && !x.isMega && x.id !== toID(s.baseSpecies)).map((x) => x.name);
  const megas = legal.filter((x) => x.num === s.num && x.isMega).map((x) => ({
    sdName: x.name, types: x.types, baseStats: x.baseStats, ability: ko('ability', x.abilities[0]), abilityEn: x.abilities[0], weightKg: x.weightkg, stone: x.requiredItem, stoneKo: K.item.get(toID(x.requiredItem)) || null,
  }));
  return {
    ko: K.species.get(toID(s.baseSpecies)), sdName: s.name, num: s.num, types: s.types, baseStats: s.baseStats,
    abilities: Object.entries(s.abilities).map(([slot, a]) => ({ hidden: slot === 'H', en: a, ko: ko('ability', a) })),
    weightKg: s.weightkg, gender: s.gender || (s.genderRatio ? JSON.stringify(s.genderRatio) : 'both'),
    forms, megas, learnset: learnset(s).map((m) => ko('move', m)),
  };
};
const newSpecies = NEW.map(describe);

// 4) champions 합법 종 가운데 우리에게도 NEW에도 없는 번호
const newNums = new Set(newSpecies.map((x) => x.num));
const leftover = [...new Set(legal.filter((s) => !s.isMega && !dexByNum.has(s.num) && !newNums.has(s.num)).map((s) => s.name))];

// 5) 신규 종이 들여오는 특성·기술
const haveAb = new Set(ours.abilities.map((a) => nospace(a.name)));
const haveMv = new Set(ours.moves.map((a) => nospace(a.name)));
const newAbilities = new Map();
for (const s of newSpecies) for (const a of [...s.abilities, ...s.megas.map((m) => ({ ko: m.ability, en: m.abilityEn }))]) {
  if (!haveAb.has(nospace(a.ko))) (newAbilities.get(a.en) || newAbilities.set(a.en, { en: a.en, ko: a.ko, owners: [] }).get(a.en)).owners.push(s.ko);
}
const newMoves = new Map();
for (const s of newSpecies) for (const n of s.learnset) if (!haveMv.has(nospace(n))) (newMoves.get(n) || newMoves.set(n, []).get(n)).push(s.ko);
const moveData = [...newMoves].map(([n, owners]) => {
  const m = d.moves.get(n.startsWith('?') ? n.slice(1) : EN.move.get(nospace(n)));
  return { ko: n, en: m.name, type: m.type, category: m.category, power: m.basePower, accuracy: m.accuracy, pp: m.pp, priority: m.priority, flags: Object.keys(m.flags), owners };
});

fs.writeFileSync(OUT, JSON.stringify({ moveDiff, unmatchedMoves, unmatchedSpecies, statDiff, abilityDiff, learnsetDiff, newSpecies, leftover, newAbilities: [...newAbilities.values()], newMoves: moveData }, null, 1));
console.log('moveDiff', moveDiff.length, 'unmatchedMoves', unmatchedMoves.length, 'unmatchedSpecies', unmatchedSpecies.length, 'statDiff', statDiff.length, 'abilityDiff', abilityDiff.length, 'learnsetDiff', learnsetDiff.length, 'leftover', leftover.length, 'newAbilities', newAbilities.size, 'newMoves', moveData.length);
