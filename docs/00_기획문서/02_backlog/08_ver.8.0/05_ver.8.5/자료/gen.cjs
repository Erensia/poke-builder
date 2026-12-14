// out.json·old.json → 검수 문서 2개. 사용법: node gen.cjs <out.json> <old.json> <출력 폴더>
const fs = require('fs');
const [OUT, OLD, DIR] = process.argv.slice(2);
const o = require(require('path').resolve(OUT));
const old = require(require('path').resolve(OLD));

const TY = { Normal: '노말', Fire: '불꽃', Water: '물', Electric: '전기', Grass: '풀', Ice: '얼음', Fighting: '격투', Poison: '독', Ground: '땅', Flying: '비행', Psychic: '에스퍼', Bug: '벌레', Rock: '바위', Ghost: '고스트', Dragon: '드래곤', Dark: '악', Steel: '강철', Fairy: '페어리' };
const CAT = { Physical: '물리', Special: '특수', Status: '변화' };
const types = (t) => t.map((x) => TY[x]).join('·');
const stats = (s) => [s.hp, s.atk, s.def, s.spa, s.spd, s.spe].join('/');
const gender = (g) => (g === 'N' ? '무성' : g === 'M' ? '수컷만' : g === 'F' ? '암컷만' : '암수');
const koAb = (a) => (a.startsWith('?') ? `**(한글명 없음: ${a.slice(1)})**` : a);
const koName = (s) => (s.sdName === 'Greninja-Bond' ? '지우개굴닌자' : s.ko);

const species = o.newSpecies.map((s, i) => `| ${i + 1} | ${koName(s)} | ${s.sdName} | ${types(s.types)} | ${stats(s.baseStats)} | ${s.abilities.map((a) => (a.hidden ? `(숨) ${a.ko}` : a.ko)).join(', ')} | ${s.weightKg} | ${gender(s.gender)} | ${s.learnset.length} |`);
const megas = o.newSpecies.filter((s) => s.sdName !== 'Greninja-Bond').flatMap((s) => s.megas.map((m) => `| ${m.sdName} | ${types(m.types)} | ${stats(m.baseStats)} | ${koAb(m.ability)} | ${m.weightKg} | ${m.stoneKo} |`));

const AB = {
  'Toxic Boost': '독·맹독일 때 물리기 위력 2배(이력 B5와 일치)',
  'Color Change': '공격기를 맞으면 그 기술의 타입으로 바뀐다',
  'Water Compaction': '물 타입 공격을 맞으면 방어 2랭크 상승',
  Download: '등장 시 상대 방어 ≥ 특수방어면 특공 +1, 아니면 공격 +1',
  'Slow Start': '등장 후 5턴 동안 공격·스피드 절반',
  'Battle Bond': '상대를 쓰러뜨리면 공격·특공·스피드 +1(한 배틀에 한 번)',
  Transistor: '전기 타입 기술의 공격 스탯 ×1.3(5325/4096)',
  "Dragon's Maw": '드래곤 타입 기술의 공격 스탯 ×1.5',
  'Water Veil': '화상에 걸리지 않는다',
  Commander: '더블 전용 — **싱글에서는 효과 없음**',
  'Storm Drain': '물 타입 기술을 무효화하고 특공 +1',
  'Special Order': '등장 시 특공 +1',
  Costar: '더블 전용 — **싱글에서는 효과 없음**',
};
const abilities = o.newAbilities.map((a) => `| ${koAb(a.ko)} | ${a.en} | ${[...new Set(a.owners)].join(', ')} | ${AB[a.en]} |`);

const MV = {
  'Mist Ball': '50%로 상대 특공 1랭크 하락(탄환 계열)',
  'Luster Purge': '50%로 상대 특방 1랭크 하락',
  'Magma Storm': '속박(지속 데미지·교체 불가)',
  Conversion: '자신의 타입이 첫 번째 기술의 타입이 된다',
  'Conversion 2': '상대가 마지막에 쓴 기술 타입을 반감·무효로 받는 타입으로 바뀐다',
  'Crush Grip': '위력 = 상대 남은 HP 비율 × 120(최소 1), 접촉',
  'Thunder Cage': '속박(지속 데미지·교체 불가)',
  'Dragon Energy': '위력 = 150 × 자신의 남은 HP 비율',
  'Order Up': '싸리용을 삼킨 어써러셔만 능력 상승 — **싱글에서는 추가 효과 없음**',
  Doodle: '자신의 특성을 상대 특성으로 바꾼다',
};
const moves = o.newMoves.map((m) => `| ${m.ko} | ${m.en} | ${TY[m.type]} | ${CAT[m.category]} | ${m.power || '—'} | ${m.accuracy === true ? '—' : m.accuracy} | ${m.pp * 0.8 + 4} | ${[...new Set(m.owners)].join(', ')} | ${MV[m.en]} |`);

// M-D에서 새로 생긴 기술폭 차이 / 그 전부터 있던 차이
const flat = (a) => a.flatMap((l) => [...l.add.map((m) => `추가|${m}|${l.name}`), ...l.del.map((m) => `삭제|${m}|${l.name}`)]);
const before = new Set(flat(old.learnsetDiff));
const group = (rows) => {
  const g = {};
  for (const r of rows) { const [k, m, p] = r.split('|'); (g[`${k}|${m}`] ??= []).push(p); }
  return Object.entries(g).map(([key, v]) => { const [k, m] = key.split('|'); return `| ${k} | ${m} | ${v.length} | ${v.join(', ')} |`; });
};
const now = flat(o.learnsetDiff);
const mdRows = group(now.filter((r) => !before.has(r)));
const preRows = group(now.filter((r) => before.has(r)));

const doc = `# ver.8.5 데이터 검수 — Showdown champions(M-D) 추출

작성 2026-12-14. 출처: \`smogon/pokemon-showdown\` \`bbd68c4f\`(2026-12-13)의 \`data/mods/champions\`(\`BSS Reg M-D\` 포맷이 쓰는 모드). 한글 이름은 PokeAPI 다국어 CSV. 추출 스크립트·결과는 \`자료/\`. 각 종의 기술폭은 [8.5-데이터검수-기술폭.md](8.5-데이터검수-기술폭.md).

## 0. 검수해 주실 것

| # | 질문 | 권고 |
|---|---|---|
| Q1 | 한글 이름: PokeAPI는 **어써러셔**인데 이력·이미지 파일은 "어써러쎠"다 | 게임 표기를 확인해 알려 주기 |
| Q2 | 싸리용 메가의 특성 **Special Order**(등장 시 특공 +1)의 한글명이 자료에 없다 | 게임 표기 알려 주기 |
| Q3 | 지우개굴닌자 = Showdown \`Greninja-Bond\`(특성 유대변화) | 별도 종으로 등록(개굴닌자와 특성이 달라 폼보다 단순) |
| Q4 | 싸리용은 3가지 모습(젖힌·늘어진·뻗은)이고 메가 이미지도 3장인데 **기본 모습 이미지는 1장**이다 | 늘어진·뻗은 기본 이미지 2장 추가 제공(없으면 1장 공용) |
| Q5 | champions는 \`자기암시\` 추가 종에 **화강돌**도 있다(이력에는 없음) | 이력의 누락으로 보고 함께 넣기 |
| Q6 | M-D 이전부터 우리 기술폭·값이 champions와 다른 곳이 있다(§6) | 8.5 후보 L3으로 올려 함께 정정(게임에서 몇 건 표본 확인 뒤) |
| Q7 | §3·§4의 새 특성·기술·도구 한글명 | 게임 표기와 다른 것만 알려 주기 |

## 1. 신규 포켓몬 24종

종족값 순서: HP/공격/방어/특공/특방/스피드.

| # | 이름 | Showdown | 타입 | 종족값 | 특성 | 몸무게 | 성별 | 기술 수 |
|---|---|---|---|---|---|---|---|---|
${species.join('\n')}

## 2. 신규 메가

| 메가 | 타입 | 종족값 | 특성 | 몸무게 | 메가스톤 |
|---|---|---|---|---|---|
${megas.join('\n')}

싸리용 메가 3종은 종족값·특성이 같다.

## 3. 신규 특성 ${abilities.length}개

| 특성 | 영문 | 보유 | 효과(champions 구현) |
|---|---|---|---|
${abilities.join('\n')}

## 4. 신규 기술 ${moves.length}개·도구 8종

| 기술 | 영문 | 타입 | 분류 | 위력 | 명중 | PP | 배우는 신규 종 | 효과 |
|---|---|---|---|---|---|---|---|---|
${moves.join('\n')}

| 도구 | 효과(champions 구현) |
|---|---|
| 구애머리띠 | 공격 ×1.5, 처음 쓴 기술로 고정 |
| 구애안경 | 특공 ×1.5, 처음 쓴 기술로 고정 |
| 돌격조끼 | 특방 ×1.5, 변화기 선택 불가 |
| 약점보험 | 효과가 뛰어난 공격 데미지를 받으면 공격·특공 +2(1회 소비, 고정 데미지 제외) |
| 흉내허브 | 상대의 능력 랭크 상승을 따라 올린다(1회 소비) |
| 주눅구슬 | 위협을 받으면 스피드 +1(1회 소비, 공격이 더 내려갈 수 없으면 발동 안 함) |
| 맹독구슬 | 턴 종료 때 자신이 맹독 |
| 화염구슬 | 턴 종료 때 자신이 화상 |

## 5. 이력 항목 대조 (기존 데이터)

- **B1 기술 값**: champions 값이 이력의 5건과 전부 일치한다. M-D에서 값이 바뀐 기존 기술은 이 5건뿐이다(M-D 이전 사본 \`965a535\`와 대조).
- **B2 기술폭**: M-D에서 새로 생긴 차이는 아래가 전부이고 이력과 맞는다(화강돌 1건 제외, Q5). 이력의 속이기·파워휩·엄청난힘·사이드체인지·"사용 불가능"은 신규 종의 것이라 §1 기술폭에 이미 반영돼 있다.

| 구분 | 기술 | 종 수 | 대상 |
|---|---|---|---|
${mdRows.join('\n')}

## 6. M-D 이전부터 있던 차이 (L3 후보)

우리 데이터에는 없고 champions에는 있으면 "추가", 반대면 "삭제"다. 어느 쪽이 게임과 맞는지는 확인하지 않았다.

- 기술 값: \`코트체인지\` 명중이 우리는 없음(필중), champions는 100.

| 구분 | 기술 | 종 수 | 대상 |
|---|---|---|---|
${preRows.join('\n')}

## 7. 대조 범위

- 기존 252종의 종족값은 전부 일치한다. 특성 차이는 지우개굴닌자(Q3)뿐이다(폼이 있는 종은 특성을 대조하지 않았다).
- champions에서 사용 가능한 종은 우리 252종 + 위 24종으로 전부 설명된다(남는 종 0).
- 특성·기술의 **효과**는 신규분만 봤다. 기존 것의 동작 대조는 8.3에서 했다.
- B3·B4·B6(타오르는불꽃·굳건한신념·반짝가루)은 값이 아니라 동작이라 각 작업의 설계서에서 다룬다.
`;

const ls = `# ver.8.5 데이터 검수 — 신규 종 기술폭

[8.5-데이터검수.md](8.5-데이터검수.md)의 부속. 게임과 다른 것만 알려 주면 된다.

${o.newSpecies.map((s) => `## ${koName(s)} (${s.learnset.length})\n\n${[...s.learnset].sort((a, b) => a.localeCompare(b, 'ko')).join(', ')}\n`).join('\n')}`;

fs.writeFileSync(`${DIR}/8.5-데이터검수.md`, doc);
fs.writeFileSync(`${DIR}/8.5-데이터검수-기술폭.md`, ls);
console.log('species', species.length, 'megas', megas.length, 'abilities', abilities.length, 'moves', moves.length, 'md', mdRows.length, 'pre', preRows.length, 'undefined', (doc + ls).match(/undefined|\?[A-Z]/g));
