// 8.5 N1 신규 포켓몬 24종·새 기술·특성·종 중복. 값의 원본은 8.5 자료/out.json(Showdown bbd68c4f).
import { readFileSync } from "node:fs";
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const dex = await server.ssrLoadModule("/src/lib/dexOrder.ts");
  const rsp = await server.ssrLoadModule("/src/lib/randomSlotParty.ts");
  const sp = await server.ssrLoadModule("/src/lib/sprites.ts");
  const out = JSON.parse(readFileSync(new URL("../../docs/00_기획문서/02_backlog/08_ver.8.0/05_ver.8.5/자료/out.json", import.meta.url), "utf8"));
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 N1 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const nameOf = (s) => (s.sdName === "Greninja-Bond" ? "지우개굴닌자" : s.ko);
  const stat = (b) => [b.hp, b.atk, b.def, b.spa, b.spd, b.spe].join("/");
  guard("1 24종 종족값·특성 수·기술 수", [], () => out.newSpecies.filter((s) => {
    const p = data.getPokemon(nameOf(s));
    return !p || stat(p.baseStats) !== stat(s.baseStats) || p.learnset.length !== s.learnset.length || p.abilities.length + (p.hiddenAbility ? 1 : 0) !== s.abilities.length || p.weightKg !== s.weightKg || p.learnset.some((m) => !data.getMove(m));
  }).map(nameOf));
  guard("2 새 종의 특성이 모두 있음", [], () => out.newSpecies.flatMap((s) => { const p = data.getPokemon(nameOf(s)); return p ? [...p.abilities, p.hiddenAbility].filter((a) => a && !data.ABILITIES.some((x) => x.id === a)) : [nameOf(s)]; }));

  // a = [종, 기술, 특성], b = [종, 특성, 기술]. 반환: 전후 상태
  const play = (a, b = ["잠만보", "먹보", "칼춤"], { roll = 0.999, aHp, bHp } = {}) => {
    const st = battle([mon(a[0], [a[1]], a[2], null, pts())], [mon(b[0], [b[2] ?? "칼춤"], b[1], null, pts())]);
    st.a.accuracyStages.accuracy = 6;
    if (aHp) st.a.currentHp = Math.max(1, Math.floor(st.a.currentHp * aHp));
    if (bHp) st.b.currentHp = Math.max(1, Math.floor(st.b.currentHp * bHp));
    const before = st.b.currentHp;
    const o = rt.runTurn(st, { kind: "move", move: data.getMove(a[1]) }, { kind: "move", move: data.getMove(b[2] ?? "칼춤") }, () => roll);
    const A = o.nextState.sideA.party[0], B = o.nextState.sideB.party[0];
    return { A, B, dmg: before - B.currentHp };
  };
  const ratio = (x, y) => Math.round((x / y) * 10) / 10;
  guard("3 미스트볼은 방탄에 무효", 0, () => play(["라티아스", "미스트볼", "부유"], ["짜랑고우거", "방탄"]).dmg);
  guard("4 미스트볼·러스터퍼지 추가 효과", [-1, -1], () => [play(["라티아스", "미스트볼", "부유"], undefined, { roll: 0 }).B.stages.spa, play(["라티오스", "러스터퍼지", "부유"], undefined, { roll: 0 }).B.stages.spd]);
  guard("5 묵사발: 상대 HP 절반이면 피해도 절반", 0.5, () => ratio(play(["레지기가스", "묵사발", "틀깨기"], undefined, { bHp: 0.5 }).dmg, play(["레지기가스", "묵사발", "틀깨기"]).dmg));
  guard("6 드래곤에너지: 사용자 HP 절반이면 피해도 절반", 0.5, () => ratio(play(["레지드래고", "드래곤에너지", "압박감"], undefined, { aHp: 0.5 }).dmg, play(["레지드래고", "드래곤에너지", "압박감"]).dmg));
  guard("7 용의턱 1.5배", 1.5, () => ratio(play(["레지드래고", "드래곤에너지", "용의턱"]).dmg, play(["레지드래고", "드래곤에너지", "압박감"]).dmg));
  guard("8 트랜지스터 1.3배", 1.3, () => ratio(play(["레지에레키", "10만볼트", "트랜지스터"]).dmg, play(["레지에레키", "10만볼트", "압박감"]).dmg));
  guard("9 마중물: 물 무효·특공 +1", [0, 1], () => { const r = play(["갸라도스", "파도타기", "위협"], ["싸리용", "마중물"]); return [r.dmg, r.B.stages.spa]; });
  guard("10 수의베일: 화상에 안 걸림", null, () => play(["팬텀", "도깨비불", "저주받은바디"], ["어써러셔", "수의베일"]).B.status.condition ?? null);
  guard("11 구속기 2개·한판내기·텍스처 필드", [true, true, "powerOnly", true], () => [!!data.getMove("마그마스톰").bindsTarget, !!data.getMove("썬더프리즌").bindsTarget, data.getMove("한판내기").sheerForce, !!data.getMove("텍스처").pressureExempt]);
  guard("12 베껴그리기: 특성을 베낀다", "먹보", () => { const r = play(["태깅구르", "베껴그리기", "곡예"]); return r.A.effectiveAbilityId; });
  guard("13 유대변화·사령탑은 복사 안 됨", ["곡예", "곡예"], () => [["지우개굴닌자", "유대변화"], ["싸리용", "사령탑"]].map(([p, ab]) => { const r = play(["태깅구르", "베껴그리기", "곡예"], [p, ab]); return r.A.effectiveAbilityId; }));
  // 종 중복 = 도감 번호
  const s = (pokemonId) => ({ pokemonId });
  guard("14 중복: 라이츄·로토무·개굴닌자 묶음", [["알로라라이츄"], ["로토무"], ["지우개굴닌자"], []], () => [[s("라이츄"), s("알로라라이츄")], [s("워시로토무"), s("로토무")], [s("개굴닌자"), s("지우개굴닌자")], [null, null, s("라이츄"), s("피카츄")]].map((x) => dex.duplicateSpecies(x)));
  guard("15 랜덤 파티에 같은 종이 안 겹침", 0, () => {
    const slot = (pokemonId) => ({ pokemonId, ability: null, item: null, nature: null, points: pts(), moves: ["누르기", null, null, null] });
    const pool = ["라이츄", "알로라라이츄", "개굴닌자", "지우개굴닌자", "잠만보", "갸라도스", "팬텀", "루카리오"].map(slot);
    return [1, 2, 3, 4, 5].reduce((n) => n + dex.duplicateSpecies(rsp.buildRandomPartyFromSlots(pool, pool).slots).length, 0);
  });
  guard("16 싸리용 모습 그림", true, () => ["curly", "droopy", "stretchy"].every((id, i) => sp.resolvePokemonSpriteUrl(data.getPokemon("싸리용"), { cosmeticForm: id })?.includes(["젖힌", "늘어진", "뻗은"][i])));
}
