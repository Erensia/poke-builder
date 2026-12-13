// 8.3 D3-fix-77 (E9-06 + 검수 R1~R8) 전기구슬 — 피카츄가 지니면 공격·특수공격 능력치(공격 스탯 단계)가 2배.
// Showdown lightball.onModifyAtk/onModifySpA(baseSpecies Pikachu, chainModify(2)). 속임수·바디프레스도 사용자 쪽에 걸리고, 던지는 그 타격에도 ×2.
// 설계 `8.3-D3-fix77-전기구슬설계.md` §4(시험 ①~⑪). 기대값은 Showdown 실측(포인트 0·최대 난수, 상대 잠만보).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const ev = await server.ssrLoadModule("/src/lib/matchupEvaluator.ts");
  const ai = await server.ssrLoadModule("/src/lib/attackInference.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const LB = "전기구슬", WATER = "신비의물방울";
  const A = (sp, moves, ab, item) => mon(sp, moves, ab, item, P0);
  const T = (item = null) => mon("잠만보", ["잠꼬대"], "먹보", item, P0);
  // a가 move를 쓰고 b는 잠꼬대 → 수비측(b) 손실
  const acc6 = (st) => { st.a.accuracyStages = { ...st.a.accuracyStages, accuracy: 6 }; return st; }; // 명중 +6(검수 harness와 같게)
  const dmg = (a, move, b = T()) => { const st = acc6(battle([a], [b])); const hp0 = st.b.currentHp; const s = next(rt.runTurn(st, mv(move), IDLE, R(0.999))); return hp0 - s.b.currentHp; };
  const pika = (move, item, ab = "먹보") => A("피카츄", [move], ab, item);

  guard("D3-fix77 1: 피카츄(전기구슬) 10만볼트 — 66 (도구 없음 34)", () => eq([dmg(pika("10만볼트", LB), "10만볼트"), dmg(pika("10만볼트", null), "10만볼트")], [66, 34]));
  guard("D3-fix77 2: 피카츄(전기구슬) 아이언테일 — 79 (도구 없음 40)", () => eq([dmg(pika("아이언테일", LB), "아이언테일"), dmg(pika("아이언테일", null), "아이언테일")], [79, 40]));
  guard("D3-fix77 3: 피카츄가 아닌 한카리아스의 전기구슬 — 배율 없음(지진 118·아이언테일 79)", () => {
    const f = (m, item) => dmg(A("한카리아스", [m], "까칠한피부", item), m);
    return eq([f("지진", LB), f("아이언테일", LB)], [f("지진", null), f("아이언테일", null)]);
  });
  guard("D3-fix77 4: 피카츄(전기구슬)의 고정 피해(분노의앞니)·지구던지기는 불변", () => {
    const f = (m, item) => dmg(pika(m, item), m);
    return eq([f("분노의앞니", LB), f("지구던지기", LB)], [f("분노의앞니", null), f("지구던지기", null)]);
  });
  guard("D3-fix77 5: 서투름 피카츄는 배율 없음(34)", () => eq(dmg(pika("10만볼트", LB, "서투름"), "10만볼트"), 34));
  guard("D3-fix77 6: 선파워 + 쾌청 — 97 (전기구슬 없이 선파워 쾌청 49) / 쾌청 없이 66", () => {
    const sun = (item) => { const st = acc6(battle([pika("10만볼트", item, "선파워")], [T()])); st.weather = "쾌청"; st.weatherTurnsRemaining = 5; const hp0 = st.b.currentHp; const s = next(rt.runTurn(st, mv("10만볼트"), IDLE, R(0.999))); return hp0 - s.b.currentHp; };
    return eq([sun(LB), sun(null), dmg(pika("10만볼트", LB, "선파워"), "10만볼트")], [97, 49, 66]);
  });
  guard("D3-fix77 7: 속임수 129(대조 65)·바디프레스 102(대조 52) — 사용자의 전기구슬 ×2", () => {
    const f = (m, item) => dmg(pika(m, item), m);
    return eq([f("속임수", LB), f("속임수", null), f("바디프레스", LB), f("바디프레스", null)], [129, 65, 102, 52]);
  });
  guard("D3-fix77 7b: 속임수를 맞는 쪽의 전기구슬은 무관(피카츄 손실 도구 유무 같음)", () => {
    const loss = (item) => { const st = battle([A("피카츄", ["잠꼬대"], "먹보", item)], [mon("잠만보", ["속임수"], "먹보", null, P0)]); const hp0 = st.a.currentHp; const s = next(rt.runTurn(st, IDLE, mv("속임수"), R(0.999))); return hp0 - s.a.currentHp; };
    return eq(loss(LB), loss(null));
  });
  guard("D3-fix77 8: 평가기 — 피카츄(전기구슬) 공격력이 도구 없음의 2배, 한카리아스는 같음", () => {
    const slot = (id, item) => ({ pokemonId: id, ability: "먹보", nature: null, points: P0, item, moves: [] });
    const off = (id, item, m) => ev.evaluateSlotMatchup(slot(id, item), data.getMove(m), slot("잠만보", null), {})?.offensePower ?? 0;
    const a = off("피카츄", LB, "10만볼트"), b = off("피카츄", null, "10만볼트"), c = off("한카리아스", LB, "지진"), d = off("한카리아스", null, "지진");
    return Math.abs(a / b - 2) < 0.05 && c === d ? true : `피카츄 ${a}/${b} 한카리아스 ${c}/${d}`;
  });
  guard("D3-fix77 9: 공격 역산 — 피카츄 10만볼트 66은 전기구슬 가정에서만 성립, 후보에 전기구슬 포함", () => {
    const slot = (id, item) => ({ pokemonId: id, ability: "먹보", nature: null, points: P0, item, moves: [] });
    const hp = 235, run = (item, d) => ai.inferAttack({ attacker: slot("피카츄", item), defender: slot("잠만보", null), observations: [{ move: data.getMove("10만볼트"), critical: false, hpBefore: hp, hpAfter: hp - d }] }, false)?.status;
    return eq([ai.ATTACK_ITEM_CANDIDATES.some((i) => i.id === LB), run(LB, 66), run(null, 66)], [true, "ok", "contradiction"]);
  });
  guard("D3-fix77 10: 피카츄가 전기구슬을 내던지면 그 타격도 ×2 — 25·마비(신비의물방울은 13)", () => {
    const f = (item) => { const st = acc6(battle([pika("내던지기", item)], [T()])); const hp0 = st.b.currentHp; const s = next(rt.runTurn(st, mv("내던지기"), IDLE, R(0.999))); return [hp0 - s.b.currentHp, s.b.status.condition]; };
    return eq([f(LB), f(WATER)[0]], [[25, "paralysis"], 13]);
  });
  guard("D3-fix77 11: 메타몽이 피카츄로 변신해도 전기구슬 배율 없음(종은 slot.pokemonId) — 도구 유무와 피해가 같다", () => {
    const after = (item) => {
      const st = acc6(battle([mon("메타몽", ["변신"], "유연", item, P0)], [mon("피카츄", ["10만볼트"], "먹보", null, P0)]));
      const s1 = next(rt.runTurn(st, mv("변신"), IDLE, R(0.999))); const hp0 = s1.b.currentHp;
      const s2 = next(rt.runTurn(s1, mv("10만볼트"), IDLE, R(0.999))); return hp0 - s2.b.currentHp;
    };
    return eq(after(LB), after(null));
  });
}
