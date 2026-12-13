// 8.3 D3-fix-73 (E8-71) 선파워 — 쾌청에서 턴 종료마다 최대 HP의 1/8을 잃는다(Showdown solarpower.onWeather, 사용자 확정 2026-12-01).
// 건조피부와 같은 weatherEndOfTurnDamageDenominator 경로. 특공 ×1.5(modifiers)는 불변. 설계 `8.3-D3-fix73-선파워설계.md` §4(시험 ①~⑫).
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const tr = await server.ssrLoadModule("/src/lib/battle/ai/turnRates.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  const eq = (got, want) => JSON.stringify(got) === JSON.stringify(want) ? true : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`;
  const P0 = pts();
  const R = (v) => () => v;
  const IDLE = mv("잠꼬대");
  const next = (o) => o.nextState ?? o.partialResult;
  const FILL = () => mon("잠만보", ["잠꼬대"], "먹보", null, P0);
  const SP = (ab = "선파워", moves = ["잠꼬대"], sp = "잠만보") => mon(sp, moves, ab, null, P0);
  // A(선파워 등)가 n턴 가만히 있고 날씨는 쾌청 5턴으로 시작 — 턴마다 A의 HP 손실을 모은다. B 쪽 특성으로 날씨부정 등을 줄 수 있다.
  const run = (a, n = 7, { b = FILL(), weather = "쾌청", turns = 5, aMove = IDLE } = {}) => {
    let st = battle([a], [b]); if (weather) { st.weather = weather; st.weatherTurnsRemaining = turns; }
    const out = [], logs = [];
    for (let i = 0; i < n; i++) {
      const hp = st.a.currentHp; const o = rt.runTurn(st, aMove, IDLE, R(0.5)); st = next(o);
      out.push(hp - st.a.currentHp); logs.push(o.result.endOfTurn ?? []);
    }
    return { loss: out, logs, st };
  };
  const D = (ab) => Math.floor(battle([SP(ab)], [FILL()]).a.maxHp / 8);

  guard("D3-fix73 1: 선파워 잠만보 쾌청 1턴 — 턴 종료에 최대 HP의 1/8 손실(현행 0)", () => eq(run(SP(), 1).loss, [D("선파워")]));
  guard("D3-fix73 2: 쾌청 7턴 — 날씨 만료까지만(건조피부와 같은 곡선)", () => {
    const sp = run(SP(), 7).loss, dry = run(SP("건조피부"), 7).loss, d = D("선파워");
    return JSON.stringify(sp) === JSON.stringify(dry) && sp[0] === d && sp.slice(-2).every((x) => x === 0) ? true : `선파워 ${sp} 건조피부 ${dry}`;
  });
  guard("D3-fix73 3: 날씨 없음·비 — 손실 0", () => eq([run(SP(), 2, { weather: null }).loss, run(SP(), 2, { weather: "비" }).loss], [[0, 0], [0, 0]]));
  guard("D3-fix73 4: 상대가 날씨부정이면 손실 0", () => eq(run(SP(), 2, { b: mon("잠만보", ["잠꼬대"], "날씨부정", null, P0) }).loss, [0, 0]));
  guard("D3-fix73 5: 선파워 없는 대조(먹보) 쾌청 — 손실 0", () => eq(run(SP("먹보"), 2).loss, [0, 0]));
  guard("D3-fix73 6: HP 20 → 0(로그 20)·기절", () => {
    const st = battle([SP(), FILL()], [FILL()]); st.weather = "쾌청"; st.weatherTurnsRemaining = 5; st.a.currentHp = 20;
    const o = rt.runTurn(st, IDLE, IDLE, R(0.5)); const e = (o.result.endOfTurn ?? []).find((x) => x.abilityWeatherDamage);
    return eq([e?.abilityWeatherDamage, e?.fainted, (next(o)).a.currentHp], [20, true, 0]);
  });
  guard("D3-fix73 7: 특수 기술 피해 불변 — 한카리아스 화염방사 쾌청에서 선파워 70 / 먹보 대조 48(자기 손실만 추가)", () => {
    const hit = (ab) => { const st = battle([mon("한카리아스", ["화염방사"], ab, null, P0)], [FILL()]); st.weather = "쾌청"; st.weatherTurnsRemaining = 5; const hp = st.b.currentHp; const o = rt.runTurn(st, mv("화염방사"), IDLE, R(0.5)); return [hp - next(o).b.currentHp, st.a.maxHp - next(o).a.currentHp]; };
    const [sd, sl] = hit("선파워"), [cd, cl] = hit("먹보");
    return eq([sd > cd, sl, cl], [true, Math.floor(battle([mon("한카리아스", ["화염방사"], "선파워", null, P0)], [FILL()]).a.maxHp / 8), 0]);
  });
  guard("D3-fix73 8: AI 턴 종료 예측 — 쾌청 중 선파워의 turnsToKo가 먹보보다 짧다(건조피부와 같음)", () => {
    const f = (ab) => { const st = battle([SP(ab)], [FILL()]); st.weather = "쾌청"; st.weatherTurnsRemaining = 5; return tr.withEndOfTurnModel(true, () => tr.turnsToKo(0.1, st.b, st.a, st.a.currentHp, undefined, st)); };
    const sp = f("선파워"), dry = f("건조피부"), none = f("먹보");
    return sp === dry && sp < none ? true : `선파워 ${sp} 건조피부 ${dry} 먹보 ${none}`;
  });
  guard("D3-fix73 9: 로그 — endOfTurn에 abilityWeatherDamage·abilityWeatherDamageAbilityName: 선파워", () => {
    const e = run(SP(), 1).logs[0].find((x) => x.abilityWeatherDamage);
    return eq([e?.abilityWeatherDamage, e?.abilityWeatherDamageAbilityName], [D("선파워"), "선파워"]);
  });
  guard("D3-fix73 10: 헬가(긴장감) → 헬가나이트 메가진화 턴 쾌청 — 메가 뒤 특성 선파워라 턴마다 1/8 손실, 메가 안 하면 0, 날씨부정이면 0", () => {
    const hel = () => mon("헬가", ["잠꼬대"], "긴장감", "헬가나이트", P0);
    const play = (mega, b = FILL()) => {
      let st = battle([hel()], [b]); st.weather = "쾌청"; st.weatherTurnsRemaining = 5; const out = [];
      for (let i = 0; i < 2; i++) { const hp = st.a.currentHp; const o = rt.runTurn(st, i === 0 && mega ? { kind: "move", move: data.getMove("잠꼬대"), mega: true } : IDLE, IDLE, R(0.5)); st = next(o); out.push(hp - st.a.currentHp); }
      return out;
    };
    const d = Math.floor(battle([hel()], [FILL()]).a.maxHp / 8);
    return eq([play(true), play(false), play(true, mon("잠만보", ["잠꼬대"], "날씨부정", null, P0))], [[d, d], [0, 0], [0, 0]]);
  });
}
