// 8.5 N1 데이터 생성 — out.json 에서 뽑아 src/data 끝에 덧붙인다(기존 항목은 건드리지 않는다). 사용: node n1-gen.mjs <저장소>
import fs from "node:fs";
const [R] = process.argv.slice(2);
const out = JSON.parse(fs.readFileSync(R + "/docs/00_기획문서/02_backlog/08_ver.8.0/05_ver.8.5/자료/out.json", "utf8"));
const T = { Normal: "노말", Fire: "불꽃", Water: "물", Grass: "풀", Electric: "전기", Ice: "얼음", Fighting: "격투", Poison: "독", Ground: "땅", Flying: "비행", Psychic: "에스퍼", Bug: "벌레", Rock: "바위", Ghost: "고스트", Dragon: "드래곤", Dark: "악", Steel: "강철", Fairy: "페어리" };
const fix = (name) => (name === "배껴그리기" ? "베껴그리기" : name); // PokeAPI 오타(검수 R1)
const append = (file, rows) => {
  const p = `${R}/src/data/${file}`;
  const txt = fs.readFileSync(p, "utf8");
  const nl = txt.includes("\r\n") ? "\r\n" : "\n";
  const have = new Set(JSON.parse(txt).map((r) => r.id));
  const dup = rows.filter((r) => have.has(r.id));
  if (dup.length) throw Error(`${file}: 이미 있음 ${dup.map((r) => r.id)}`);
  const body = rows.map((r) => JSON.stringify(r, null, 2).split("\n").map((l) => "  " + l).join(nl)).join("," + nl);
  const end = txt.lastIndexOf("]");
  fs.writeFileSync(p, txt.slice(0, end).trimEnd() + "," + nl + body + nl + "]" + txt.slice(end + 1));
};
const gender = (g) => (g === "N" ? "genderless" : g === "M" ? "male-only" : g === "F" ? "female-only" : "both");
append("pokemon.json", out.newSpecies.map((s) => {
  const id = s.sdName === "Greninja-Bond" ? "지우개굴닌자" : s.ko;
  const hidden = s.abilities.find((a) => a.hidden)?.ko;
  return {
    id, name: id, types: s.types.map((t) => T[t]), baseStats: s.baseStats,
    abilities: s.abilities.filter((a) => !a.hidden).map((a) => a.ko),
    ...(hidden ? { hiddenAbility: hidden } : {}),
    ...(id === "싸리용" ? { cosmeticForms: [{ id: "curly", label: "젖힌 모습", standard: true }, { id: "droopy", label: "늘어진 모습" }, { id: "stretchy", label: "뻗은 모습" }] } : {}),
    genderCategory: gender(s.gender), weightKg: s.weightKg,
    learnset: s.learnset.map(fix),
  };
}));
const X = {
  미스트볼: { effect: "안개 같은 깃털로 감싸 공격한다. 50% 확률로 상대의 특수공격을 1랭크 떨어뜨린다.", tags: ["랭크", "비접촉", "폭탄"], classification: ["구슬/폭탄"], statChanges: [{ target: "opponent", stat: "spa", delta: -1, chance: 50 }] },
  러스터퍼지: { effect: "눈부신 빛을 내보내 공격한다. 50% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", tags: ["랭크", "비접촉"], statChanges: [{ target: "opponent", stat: "spd", delta: -1, chance: 50 }] },
  마그마스톰: { effect: "거센 불꽃 속에 4-5턴 동안 상대를 가두어 공격한다.", tags: ["구속", "비접촉"], bindsTarget: true },
  썬더프리즌: { effect: "전기가 튀는 우리 안에 4-5턴 동안 상대를 가두어 공격한다.", tags: ["구속", "비접촉"], bindsTarget: true },
  묵사발: { effect: "큰 힘으로 상대를 움켜쥔다. 상대의 HP가 남아 있을수록 위력이 올라간다.", tags: ["접촉"], targetHpRatioPower: 120 },
  드래곤에너지: { effect: "생명력을 힘으로 바꿔 공격한다. 자신의 HP가 적을수록 위력이 떨어진다.", tags: ["비접촉"], userHpScaledPower: 150 },
  한판내기: { effect: "익숙한 몸놀림으로 공격한다.", tags: ["비접촉"], sheerForce: "powerOnly" },
  텍스처: { effect: "자신의 타입을 첫 번째 기술과 같은 타입으로 바꾼다.", pressureExempt: true },
  텍스처2: { effect: "상대가 마지막으로 쓴 기술에 강한 타입으로 자신의 타입을 바꾼다.", bypassesSubstitute: true, bypassesProtect: true },
  베껴그리기: { effect: "상대를 베껴 그려 자신의 특성을 상대와 같은 특성으로 바꾼다.", copiesTargetAbility: true, bypassesProtect: true },
};
append("moves.json", out.newMoves.map((m) => {
  const id = fix(m.ko);
  return {
    id, name: id, type: T[m.type], category: m.category.toLowerCase(), power: m.power || null,
    accuracy: m.accuracy === true ? null : m.accuracy, pp: (m.pp / 5 + 1) * 4, priority: m.priority,
    ...X[id], makesContact: m.flags.includes("contact"),
  };
}));
// 효과 코드가 없는 특성(특상·다운로드 등)은 N3, 독폭주 배율은 B5
const A = {
  트랜지스터: { description: "전기타입 기술의 위력이 1.3배가 된다.", modifiers: [{ scope: "offense", multiplier: 1.3, stage: "attackStat", condition: { moveTypeIn: ["전기"] } }] },
  용의턱: { description: "드래곤타입 기술의 위력이 1.5배가 된다.", modifiers: [{ scope: "offense", multiplier: 1.5, stage: "attackStat", condition: { moveTypeIn: ["드래곤"] } }] },
  마중물: { description: "물타입 기술의 데미지를 받지 않고 특수공격이 1랭크 올라간다.", absorbsType: { type: "물", selfStatChanges: [{ stat: "spa", delta: 1 }] } },
  수의베일: { description: "화상 상태가 되지 않는다.", immuneToStatuses: ["burn"] },
  사령탑: { description: "어써러셔가 있으면 입속으로 들어간다. 싱글 배틀에서는 효과가 없다." },
  협연: { description: "등장하면 같은 편의 능력 변화를 따라 한다. 싱글 배틀에서는 효과가 없다." },
  독폭주: { description: "독·맹독 상태일 때 물리 기술의 위력이 2배가 된다." },
  변색: { description: "공격을 받으면 그 기술의 타입으로 바뀐다." },
  꾸덕꾸덕굳기: { description: "물타입 기술을 받으면 방어가 2랭크 올라간다." },
  다운로드: { description: "등장하면 상대의 방어와 특수방어를 비교해 더 약한 쪽을 노려 공격이나 특수공격이 1랭크 올라간다." },
  슬로스타트: { description: "등장하고 5턴 동안 공격과 스피드가 절반이 된다." },
  유대변화: { description: "상대를 쓰러뜨리면 공격·특수공격·스피드가 1랭크씩 올라간다. 배틀 중 한 번만 발동한다." },
  특상: { description: "등장하면 특수공격이 1랭크 올라간다." },
};
append("abilities.json", out.newAbilities.map((a) => ({ id: a.ko, name: a.ko, ...A[a.ko] })));
