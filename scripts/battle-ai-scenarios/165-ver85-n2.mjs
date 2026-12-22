// 8.5 N2 신규 메가 4종 + 지우개굴닌자 메가. 값의 원본은 8.5 자료/out.json(Showdown bbd68c4f).
import { readFileSync } from "node:fs";
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const sp = await server.ssrLoadModule("/src/lib/sprites.ts");
  const spd = await server.ssrLoadModule("/src/lib/speedTable.ts");
  const out = JSON.parse(readFileSync(new URL("../../docs/00_기획문서/02_backlog/08_ver.8.0/05_ver.8.5/자료/out.json", import.meta.url), "utf8"));
  const guard = (n, want, fn) => { let got; try { got = fn(); } catch (e) { got = "예외 " + e.message; } const g = JSON.stringify(got), w = JSON.stringify(want); check("8.5 N2 " + n, g === w, g === w ? "" : `got ${g} want ${w}`); };
  const T = { Dragon: "드래곤", Psychic: "에스퍼", Fire: "불꽃", Steel: "강철", Water: "물" };
  const stat = (b) => [b.hp, b.atk, b.def, b.spa, b.spd, b.spe].join("/");
  const NEW = ["라티아스", "라티오스", "히드런", "싸리용"];

  guard("1 메가 4종 값이 out.json과 같고 스톤이 있음", [], () => NEW.filter((id) => {
    const want = out.newSpecies.find((s) => s.ko === id).megas[0];
    const megas = data.getPokemon(id).megaEvolutions ?? [];
    const m = megas[0];
    return megas.length !== 1 || m.form !== `${id}-메가` || m.megaStone !== want.stoneKo || m.ability !== want.ability || m.weightKg !== want.weightKg
      || stat(m.baseStats) !== stat(want.baseStats) || m.types.join() !== want.types.map((t) => T[t]).join() || data.getItem(m.megaStone)?.category !== "mega-stone";
  }));
  guard("2 지우개굴닌자 메가 = 개굴닌자 메가", data.getPokemon("개굴닌자").megaEvolutions, () => data.getPokemon("지우개굴닌자").megaEvolutions);

  const evolve = (id, ability, stone) => {
    const st = battle([mon(id, ["칼춤"], ability, stone, pts())], [mon("잠만보", ["칼춤"], "먹보", null, pts())]);
    const move = { kind: "move", move: data.getMove("칼춤") };
    const A = rt.runTurn(st, { ...move, mega: true }, move, () => 0.999).nextState.sideA.party[0];
    return [A.effectiveAbilityId, A.realStats.spa > st.a.realStats.spa];
  };
  guard("3 배틀에서 메가진화: 특성·특공", [["부유", true], ["부유", true], ["꾸덕꾸덕굳기", true], ["특상", true], ["변환자재", true]], () => [
    evolve("라티아스", "부유", "라티아스나이트"), evolve("라티오스", "부유", "라티오스나이트"), evolve("히드런", "타오르는불꽃", "히드런나이트"),
    evolve("싸리용", "사령탑", "싸리용나이트"), evolve("지우개굴닌자", "유대변화", "개굴닌자나이트")]);

  guard("4 싸리용 메가 그림이 모습별", [true, true, true, true], () => {
    const p = data.getPokemon("싸리용");
    const url = (cosmeticForm, anniversary) => decodeURIComponent(sp.resolvePokemonSpriteUrl(p, { cosmeticForm, activeMegaForm: "싸리용-메가", anniversary }) ?? "");
    const hit = ["curly", "droopy", "stretchy"].map((id, i) => url(id).includes("메가") && url(id).includes(["젖힌", "늘어진", "뻗은"][i]));
    return [...hit, url("droopy", true).includes("늘어진")];
  });
  guard("5 스피드 표에 같은 이름이 한 번만", [], () => spd.SPEED_FORMS.map((f) => f.name).filter((n, i, all) => all.indexOf(n) !== i));
}
