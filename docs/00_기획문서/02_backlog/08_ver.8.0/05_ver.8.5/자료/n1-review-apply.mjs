// 8.5 N1·N2·B5 검수용 임시 적용 — 데이터만 끝에 덧붙인다. 사용: node n1-review-apply.mjs <저장소> [design|rec]
// design = 설계서 글자 그대로, rec = 검수 권고(R*) 반영
import fs from "node:fs";
const [R, MODE = "rec"] = process.argv.slice(2);
const rec = MODE === "rec";
const out = JSON.parse(fs.readFileSync(R + "/docs/00_기획문서/02_backlog/08_ver.8.0/05_ver.8.5/자료/out.json", "utf8"));
const DOODLE = rec ? "베껴그리기" : "배껴그리기";
const T = { Normal: "노말", Fire: "불꽃", Water: "물", Grass: "풀", Electric: "전기", Ice: "얼음", Fighting: "격투", Poison: "독", Ground: "땅", Flying: "비행", Psychic: "에스퍼", Bug: "벌레", Rock: "바위", Ghost: "고스트", Dragon: "드래곤", Dark: "악", Steel: "강철", Fairy: "페어리" };
const append = (file, rows) => {
  const p = `${R}/src/data/${file}`; const txt = fs.readFileSync(p, "utf8"); const nl = txt.includes("\r\n") ? "\r\n" : "\n";
  const body = rows.map((r) => JSON.stringify(r, null, 2).split("\n").map((l) => "  " + l).join(nl)).join("," + nl);
  const end = txt.lastIndexOf("]"); const head = txt.slice(0, end).trimEnd();
  fs.writeFileSync(p, head + "," + nl + body + nl + "]" + txt.slice(end + 1));
};
const pokemon = JSON.parse(fs.readFileSync(R + "/src/data/pokemon.json", "utf8"));
const greninjaMega = pokemon.find((p) => p.id === "개굴닌자").megaEvolutions;
const genderOf = (g) => (g === "N" ? "genderless" : g === "M" ? "male-only" : g === "F" ? "female-only" : "both");
const idOf = (s) => (s.sdName === "Greninja-Bond" ? "지우개굴닌자" : s.ko);
append("pokemon.json", out.newSpecies.map((s) => {
  const id = idOf(s); const mega = s.sdName === "Greninja-Bond" ? greninjaMega : s.megas.slice(0, 1).map((m) => ({ form: `${id}-메가`, megaStone: m.stoneKo, types: m.types.map((t) => T[t]), baseStats: m.baseStats, ability: m.ability, weightKg: m.weightKg }));
  return { id, name: id, types: s.types.map((t) => T[t]), baseStats: s.baseStats, abilities: s.abilities.filter((a) => !a.hidden).map((a) => a.ko), hiddenAbility: s.abilities.find((a) => a.hidden)?.ko ?? null,
    ...(mega.length ? { megaEvolutions: mega } : {}), genderCategory: genderOf(s.gender), weightKg: s.weightKg,
    ...(id === "싸리용" ? { cosmeticForms: [{ id: "curly", label: "젖힌 모습", standard: true }, { id: "droopy", label: "늘어진 모습" }, { id: "stretchy", label: "뻗은 모습" }] } : {}),
    learnset: s.learnset.map((m) => (m.ko ?? m)).map((m) => (m === "배껴그리기" ? DOODLE : m)) };
}));
const pp = (p) => (p / 5 + 1) * 4;
const X = {
  미스트볼: { effect: "안개 같은 깃털로 감싸 공격한다. 50% 확률로 상대의 특수공격을 1랭크 떨어뜨린다.", tags: rec ? ["랭크", "비접촉", "폭탄"] : ["랭크", "비접촉"], classification: [rec ? "구슬/폭탄" : "탄환"], statChanges: [{ target: "opponent", stat: "spa", delta: -1, chance: 50 }] },
  러스터퍼지: { effect: "눈부신 빛을 내보내 공격한다. 50% 확률로 상대의 특수방어를 1랭크 떨어뜨린다.", tags: ["랭크", "비접촉"], statChanges: [{ target: "opponent", stat: "spd", delta: -1, chance: 50 }] },
  마그마스톰: { effect: "거센 불꽃 속에 4-5턴 동안 상대를 가두어 공격한다.", tags: ["구속", "비접촉"], bindsTarget: true },
  썬더프리즌: { effect: "전기가 튀는 우리 안에 4-5턴 동안 상대를 가두어 공격한다.", tags: ["구속", "비접촉"], bindsTarget: true },
  묵사발: { effect: "큰 힘으로 상대를 움켜쥔다. 상대의 HP가 남아 있을수록 위력이 올라간다.", tags: ["접촉"], targetHpRatioPower: 120, power: null },
  드래곤에너지: { effect: "생명력을 힘으로 바꿔 공격한다. 자신의 HP가 적을수록 위력이 떨어진다.", tags: ["비접촉"], userHpScaledPower: 150 },
  한판내기: { effect: "익숙한 몸놀림으로 공격한다.", tags: ["비접촉"], ...(rec ? { sheerForce: "powerOnly" } : {}) },
  텍스처: { effect: "자신의 타입을 첫 번째 기술과 같은 타입으로 바꾼다.", ...(rec ? { pressureExempt: true } : {}) },
  텍스처2: { effect: "상대가 마지막으로 쓴 기술에 강한 타입으로 자신의 타입을 바꾼다.", bypassesSubstitute: true, bypassesProtect: true },
  배껴그리기: { effect: "상대를 베껴 그려 자신의 특성을 상대와 같은 특성으로 바꾼다.", copiesTargetAbility: true, bypassesProtect: true },
};
append("moves.json", out.newMoves.map((m) => { const id = m.ko === "배껴그리기" ? DOODLE : m.ko; return { id, name: id, type: T[m.type], category: m.category.toLowerCase(), power: m.power || null, accuracy: m.accuracy === true ? null : m.accuracy, pp: pp(m.pp), priority: m.priority, ...X[m.ko], makesContact: m.flags.includes("contact") }; }));
const A = {
  트랜지스터: { description: "전기타입 기술의 위력이 1.3배가 된다.", modifiers: [{ scope: "offense", multiplier: 1.3, stage: "attackStat", condition: { moveTypeIn: ["전기"] } }] },
  용의턱: { description: "드래곤타입 기술의 위력이 1.5배가 된다.", modifiers: [{ scope: "offense", multiplier: 1.5, stage: "attackStat", condition: { moveTypeIn: ["드래곤"] } }] },
  마중물: { description: "물타입 기술의 데미지를 받지 않고 특수공격이 1랭크 올라간다.", absorbsType: { type: "물", selfStatChanges: [{ stat: "spa", delta: 1 }] } },
  수의베일: { description: "화상 상태가 되지 않는다.", immuneToStatuses: ["burn"] },
  독폭주: { description: "독·맹독 상태일 때 물리 기술의 위력이 2배가 된다.", ...(rec ? { modifiers: [{ scope: "offense", multiplier: 2, condition: { moveCategoryIn: ["physical"], attackerStatusIn: ["poison", "badly-poisoned"] } }] } : {}) },
};
append("abilities.json", out.newAbilities.map((a) => ({ id: a.ko, name: a.ko, description: "(N3)", ...A[a.ko] })));
append("items.json", ["라티아스나이트", "라티오스나이트", "히드런나이트", "싸리용나이트"].map((id) => ({ id, name: id, description: "", category: "mega-stone" })));
const dp = R + "/src/lib/dexOrder.ts"; const dt = fs.readFileSync(dp, "utf8");
if (!dt.includes("지우개굴닌자")) fs.writeFileSync(dp, dt.replace(/("과미드라": 1019,\r?\n)/, (x) => x + out.newSpecies.map((s) => `  "${idOf(s)}": ${s.num},\n`).join("")));
