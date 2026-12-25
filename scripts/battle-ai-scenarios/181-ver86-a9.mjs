// 8.6 A9: 리베로·변환자재의 1회는 타입이 실제로 바뀔 때만 쓴다.
// 설계 `8.6-A9-변환자재발동설계.md` §6(기대값은 검수에서 Showdown `bbd68c4f` 실측, 난수 0.5).
import { createRequire } from "node:module";

export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const { BattleTurnLog } = await server.ssrLoadModule("/src/components/BattleTurnLog.tsx");
  const require = createRequire(import.meta.url);
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const M = (n) => data.getMove(n);
  const AB = { 에이스번: "리베로", 켈리몬: "변환자재", 개굴닌자: "변환자재", 마스카나: "변환자재", 잠만보: "두꺼운지방" };
  const E = "에이스번", K = "켈리몬", G = "개굴닌자", S = "마스카나", H = "광합성";
  const eq = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A9 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A9 ${name}`, false, `예외: ${e.message}`); }
  };
  // turns: [a, b, a의 턴 시작 HP] — b가 1이면 교체. 상대는 기절하지 않게 HP 9999
  const run = (a, turns) => {
    const side = (n, i) => {
      const moves = [...new Set(turns.map((t) => t[i]).filter((x) => x !== 1))];
      return [mon(n, moves, AB[n], null, pts()), mon("아머까오", [H], "프레셔", null, pts())];
    };
    let st = battle(side(a, 0), side("잠만보", 1));
    st.b.maxHp = st.b.currentHp = 9999;
    return turns.map(([ma, mb, hp]) => {
      if (hp !== undefined) st.a.currentHp = hp;
      const act = (m) => (m === 1 ? { kind: "switch", toIndex: 1 } : { kind: "move", move: M(m) });
      const out = rt.runTurn(st, act(ma), act(mb), () => 0.5);
      st = out.nextState;
      const e = out.result.actions.find((x) => x.actor === "a");
      return { e, result: out.result, types: st.a.types.join("/"), added: st.a.addedType ?? null };
    });
  };
  const types = (a, turns) => run(a, turns).map((t) => t.types);

  eq("1 화염볼 → 무릎차기", [["불꽃", null], ["격투", "격투"]], () => run(E, [["화염볼", H], ["무릎차기", H]]).map((t) => [t.types, t.e.changedOwnTypeTo ?? null]));
  eq("2 누르기 → 섀도클로", ["노말", "고스트"], () => types(K, [["누르기", H], ["섀도클로", H]]));
  eq("3 복합 타입은 1회를 쓴다", ["물", "물"], () => types(G, [["하이드로펌프", H], ["악의파동", H]]));
  eq("4 숲의저주 뒤 화염볼", [["불꽃/풀", "풀"], ["불꽃", null]], () => run(E, [["화염볼", "숲의저주"], ["화염볼", H]]).map((t) => [t.types, t.added]));
  eq("5 솔라빔 준비 턴", [["풀", "풀", true]], () => run(S, [["솔라빔", H]]).map((t) => [t.types, t.e.changedOwnTypeTo, !!t.e.charging]));
  const psychic = () => run(E, [["화염볼", "사이코필드"], ["전광석화", H]]);
  eq("6 사이코필드에 막힌 전광석화", ["노말", "노말", "psychicFieldPriority"], () => { const t = psychic()[1]; return [t.types, t.e.changedOwnTypeTo, t.e.blockedReason]; });
  eq("7 HP 가득 잠자기 → 무릎차기", ["불꽃", "불꽃", "격투"], () => types(E, [["잠자기", H], ["화염볼", H], ["무릎차기", H]]));
  eq("8 안 맞은 카운터 → 무릎차기", ["불꽃", "격투"], () => types(E, [["카운터", H], ["무릎차기", H]]));
  eq("9 상대 교체에 방어·버티기", [["불꽃"], ["불꽃"]], () => ["방어", "버티기"].map((m) => types(E, [[m, 1]])));
  eq("10 맞고 카운터·성공한 방어", [["격투"], ["노말"]], () => [types(E, [["카운터", "누르기"]]), types(E, [["방어", "누르기"]])]);
  eq("11 특성을 다시 얻으면 1회", "불꽃", () => types(E, [["무릎차기", H], ["칼춤", "스킬스왑"], ["칼춤", "스킬스왑"], ["화염볼", H]]).at(-1));
  eq("12 막힌 턴에도 타입 문구", true, () => renderToStaticMarkup(React.createElement(BattleTurnLog, { log: [psychic()[1].result] })).includes("노말타입이 되었다!"));
  eq("13 일렉트릭필드의 잠자기는 발동 뒤 실패", ["에스퍼", true], () => {
    const t = run(E, [["화염볼", "일렉트릭필드"], ["잠자기", H, 60]])[1];
    return [t.types, t.e.restSlept !== true];
  });
  eq("14 미스트필드의 잠자기·도우미", ["물/악", "에스퍼"], () => types(G, [["도우미", "미스트필드"], ["잠자기", H, 60]]));
  eq("15 사이코필드의 물수리검", ["물", "psychicFieldPriority"], () => { const t = run(G, [["하이드로펌프", "사이코필드"], ["물수리검", H]])[1]; return [t.types, t.e.blockedReason]; });
  eq("16 기습 실패는 발동하지 않는다", ["풀/악", "풀"], () => types(S, [["도우미", "사이코필드"], ["기습", "흑안개"], ["트릭플라워", H]]).slice(1));
  eq("17 준비 턴에 쓰면 발사 때 다시 안 쓴다", ["물", "물"], () => types(S, [["솔라빔", "물붓기"], ["솔라빔", H]]));
  eq("18 흉내쟁이가 부른 선공기", ["노말", true], () => {
    const t = run(S, [["도우미", "사이코필드"], ["흉내쟁이", "전광석화"]])[1];
    return [t.types, t.e.damage > 0];
  });
}
