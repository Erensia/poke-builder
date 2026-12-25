// 8.6 A10: 열불내기·분함의발구르기의 "직전 턴 실패" 판정을 Showdown에 맞춘다.
// 설계 `8.6-A10-실패판정설계.md` §6(1~26). 괄호의 데미지는 검수 실측(포인트 0, 난수 0.5, 다음 열불내기).
import { createRequire } from "node:module";

export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const { BattleTurnLog } = await server.ssrLoadModule("/src/components/BattleTurnLog.tsx");
  const require = createRequire(import.meta.url);
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");

  const eq = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A10 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A10 ${name}`, false, `예외: ${e.message}`); }
  };
  const A = { sp: "파라블레이즈", ab: "타오르는불꽃" };
  const Z = { sp: "잠만보", ab: "두꺼운지방" };
  const G = { sp: "어흥염", ab: "맹화" };
  const B = "도우미"; // 싱글에서는 아무 일도 하지 않고 먼저 움직인다
  const F = ["열불내기", B];
  // turns: [a, b, 난수=0.5] / set: 첫 턴 전에 상태를 손본다
  const run = (a, b, turns, set) => {
    const side = (o, i) => {
      const m = mon(o.sp, [...new Set(turns.map((t) => t[i]))], o.ab, o.it ?? null, pts());
      if (o.gd) m.slot.gender = o.gd;
      return [m, mon("아머까오", ["흑안개"], "프레셔", null, pts())];
    };
    let st = battle(side(a, 0), side(b, 1));
    set?.(st);
    return turns.map(([ma, mb, r = 0.5]) => {
      const move = (m) => ({ kind: "move", move: data.getMove(m) });
      const out = rt.runTurn(st, move(ma), move(mb), () => r);
      st = out.nextState;
      return { st, result: out.result, e: out.result.actions.find((x) => x.actor === "a"), failed: !!st.a.lastTurnMoveFailed };
    });
  };
  const fails = (a, b, turns, set) => run(a, b, turns, set).map((t) => t.failed);
  // 첫 턴에 m을 쓰고 다음 턴 열불내기: [실패였나, 데미지]
  const next = (m, b = Z, set, a = A, mb = B) => {
    const [x, y] = run(a, b, [[m, mb], F], set);
    return [x.failed, y.e.damage];
  };
  const stg = (k, s) => (st) => { Object.assign(st[k].stages, s); };
  const subB = (st) => { st.b.substituteHp = 40; };

  eq("1 HP 가득 날씨 회복 / 날개쉬기", [false, false, false, true], () => ["광합성", "아침햇살", "달빛", "날개쉬기"].map((m) => fails(A, Z, [[m, B]])[0]));
  eq("2 대타에 도깨비불·씨뿌리기", [false, false], () => ["도깨비불", "씨뿌리기"].map((m) => fails(A, Z, [[m, B]], subB)[0]));
  eq("3 흉내쟁이: 앞 기술 없음 / 따라 못 쓰는 기술 뒤", [false, true], () => ["날개쉬기", B].map((mb) => fails(A, Z, [["흉내쟁이", mb]])[0]));
  eq("4 부식가스(도구 없음)·다과회", [false, false], () => ["부식가스", "다과회"].map((m) => fails(A, Z, [[m, B]])[0]));
  eq("5 방음 상대의 자기 대상 소리 기술·멸망의노래", [[false, false], [false, false], [false, false]], () => ["멀리짖기", "소울비트", "멸망의노래"].map((m) => {
    const [t] = run(A, { ...Z, ab: "방음" }, [[m, B]]);
    return [t.failed, !!t.e.soundproofBlockedByAbilityName];
  }));
  eq("6 껍질깨기 4회·충전 7회", [false, false], () => [["껍질깨기", 4], ["충전", 7]].map(([m, n]) => fails(A, Z, Array(n).fill([m, B])).some(Boolean)));
  eq("7 헤롱헤롱으로 못 움직임", ["attract", true, 79], () => {
    const t = run({ ...A, gd: "male" }, { ...Z, gd: "female" }, [[B, "헤롱헤롱"], ["칼춤", B, 0.1], F]);
    return [t[1].e.blockedReason, t[1].failed, t[2].e.damage];
  });
  eq("8 클리어바디에 겁나는얼굴·싫은소리, 둔감에 도발", [[true, 159], [true, 159], [true, 159]], () => [["겁나는얼굴", "클리어바디"], ["싫은소리", "클리어바디"], ["도발", "둔감"]].map(([m, ab]) => next(m, { ...Z, ab })));
  eq("9 헤롱헤롱: 같은 성별 / 이성", [true, false], () => ["male", "female"].map((gd) => fails({ ...A, gd: "male" }, { ...Z, gd }, [["헤롱헤롱", B]])[0]));
  eq("10 두 번째 사용은 실패", Array(8).fill([false, true]), () => ["희망사항", "기충전", "하품", "물붓기", "핼러윈", "숲의저주", "마법가루", "이상한빛"].map((m) => fails(A, Z, [[m, B], [m, B]])));
  eq("11 뒤집어엎기(랭크 없음)·치료방울", [true, true], () => ["뒤집어엎기", "치료방울"].map((m) => fails(A, Z, [[m, B]])[0]));
  eq("12 바닥·상한", [[false, false, false, true], [false, false, false, false, false, false, true]], () => [["애교부리기", 4], ["그림자분신", 7]].map(([m, n]) => fails(A, Z, Array(n).fill([m, B]))));
  eq("13 마지막에 움직인 와이드가드", true, () => fails(A, Z, [["와이드가드", B]])[0]);
  eq("14 기충전 2회 뒤 급소 랭크", 2, () => run(A, Z, [["기충전", B], ["기충전", B]])[1].st.a.critStage);
  eq("15 혼란 상대에게 이상한빛: 남은 턴 그대로", true, () => {
    const second = (m) => JSON.stringify(run(A, Z, [["이상한빛", B, 0.9], [m, B, 0.5]])[1].st.b.volatile);
    return second("이상한빛") === second(B);
  });
  eq("16 방어에 막힘·반동 쉼", [false, false], () => [
    fails(A, Z, [["도깨비불", "방어"]])[0],
    fails(A, Z, [["파괴광선", B], ["파괴광선", B]])[1],
  ]);
  eq("17 애교부리기 → 하양허브", [false, 39], () => next("애교부리기", { ...Z, it: "하양허브" }));
  eq("18 애교부리기 → 오기 / 괴전파 → 승기", [[false, 98], [false, 34]], () => [next("애교부리기", { sp: "대도각참", ab: "오기" }), next("괴전파", { sp: "밀로틱", ab: "승기" })]);
  eq("19 겁나는얼굴 → 미러아머", [true, 216], () => next("겁나는얼굴", { sp: "아머까오", ab: "미러아머" }));
  eq("20 기충전 두 번: 상대 대타 / 타부자고", [[false, true, 79], [false, true, 236]], () => {
    const s = run(A, Z, [[B, "대타출동"], ["기충전", B], ["기충전", B], F]);
    const g = run(A, { sp: "타부자고", ab: "황금몸" }, [["기충전", B], ["기충전", B], F]);
    return [[s[1].failed, s[2].failed, s[3].e.damage], [g[0].failed, g[1].failed, g[2].e.damage]];
  });
  eq("21 +6 칼춤: 상대 방어 / 대타", [[true, 316], [true, 316]], () => [
    next("칼춤", Z, stg("a", { atk: 6 }), A, "방어"),
    next("칼춤", Z, (st) => { stg("a", { atk: 6 })(st); subB(st); }),
  ]);
  eq("22 고스트 아닌 저주: 스피드 −6 / 0", [[true, 294], [false, 147]], () => [-6, 0].map((spe) => next("저주", Z, stg("a", { atk: 6, def: 6, spe }), G)));
  eq("23 HP 60에서 힘흡수 → 클리어바디", [false, 79], () => next("힘흡수", { ...Z, ab: "클리어바디" }, (st) => { st.a.currentHp = 60; }));
  eq("24 신비의부적에 이상한빛 / 틈새포착", [[true, false, 79], [false, true]], () => {
    const confused = (t) => JSON.stringify(t.st.b.volatile).includes("confusion");
    const s = run(A, Z, [[B, "신비의부적"], ["이상한빛", B], F]);
    const p = run({ sp: "드래펄트", ab: "틈새포착" }, Z, [[B, "신비의부적"], ["이상한빛", B]]);
    return [[s[1].failed, confused(s[1]), s[2].e.damage], [p[1].failed, confused(p[1])]];
  });
  eq("25 흔들흔들댄스는 쓴 쪽을 혼란시키지 않는다", [false, false, 39], () => {
    const t = run(A, Z, [["흔들흔들댄스", B], F]);
    return [t[0].failed, JSON.stringify(t[0].st.a.volatile).includes("confusion"), t[1].e.damage];
  });
  eq("26 심술꾸러기 공격 −6의 배북", false, () => fails({ sp: "칼라마네로", ab: "심술꾸러기" }, Z, [["배북", B]], stg("a", { atk: -6 }))[0]);

  // 화면(§5): 아무 줄도 없던 실패에 한 문장, 다른 사유 줄이 있으면 겹치지 않는다
  const html = (b, turns, set) => renderToStaticMarkup(React.createElement(BattleTurnLog, { log: [run(A, b, turns, set).at(-1).result] }));
  eq("27 클리어바디에 막힌 겁나는얼굴 문구", true, () => html({ ...Z, ab: "클리어바디" }, [["겁나는얼굴", B]]).includes("겁나는얼굴 - 그러나 실패했다!"));
  eq("28 +6 칼춤은 상한 문구만", [false, true], () => { const h = html(Z, [["칼춤", B]], stg("a", { atk: 6 })); return [h.includes("그러나 실패했다!"), h.includes("더 이상 올라가지 않는다!")]; });
  eq("29 뒤집을 랭크 없는 뒤집어엎기", [false, true], () => { const h = html(Z, [["뒤집어엎기", B]]); return [h.includes("뒤집혔다"), h.includes("그러나 실패했다!")]; });
}
