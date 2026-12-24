// 8.6 A5 명중·회피 하락: 확률을 따르고, 방지·반사 특성이 막는다(감미로운꿀·반사받는 쪽 포함).
// 설계 `8.6-A5-명중회피하락설계.md` §3(1~31)·§5(32~41). 기대값은 Showdown `bbd68c4f` 실행 결과. "a | b" = 1턴 뒤 양쪽 랭크.
export default async function ({ server, data, mon, battle, pts, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const P0 = pts();
  const M = (n) => data.getMove(n);
  const IDLE = "광합성";
  const Z = (ab = "두꺼운지방", item = null, sp = "잠만보") => ({ sp, ab, item });
  const CB = Z("클리어바디"), WS = Z("하얀연기"), MA = Z("미러아머"), SD = Z("인분"), KE = Z("날카로운눈"), DF = Z("오기"), CT = Z("심술꾸러기");
  const FV = Z("플라워베일", null, "메가니움");
  const HY = Z("감미로운꿀", null, "과미드라");
  // turns: [a행동, b행동][] — 문자열은 기술, 숫자는 교체
  const run = (A, B, turns, { r = 0.5, setup } = {}) => {
    const side = (list, i) => {
      const bench = list.length < 2 ? [...list, Z("프레셔", null, "아머까오")] : list;
      const used = [...new Set(turns.map((t) => t[i]).filter((x) => typeof x === "string"))];
      return bench.map((s) => mon(s.sp, used.length ? used : [IDLE], s.ab, s.item ?? null, P0));
    };
    let st = battle(side(A, 0), side(B, 1));
    setup?.(st);
    let log = JSON.stringify(st.entryAnnouncements ?? []);
    let last;
    for (const [x, y] of turns) {
      const act = (v) => (typeof v === "number" ? { kind: "switch", toIndex: v } : { kind: "move", move: M(v) });
      const out = rt.runTurn(st, act(x), act(y), () => r);
      st = out.nextState;
      last = out.result;
      log += JSON.stringify(out.result);
    }
    return { st, a: st.a, b: st.b, log, last };
  };
  const sh = (p) => Object.entries({ ...p.stages, ...p.accuracyStages }).filter(([, v]) => v).map(([k, v]) => k + (v > 0 ? "+" : "") + v).join(" ") || "-";
  const both = ({ a, b }) => `${sh(a)} | ${sh(b)}`;
  const guard = (name, want, fn) => {
    try { const got = fn(); check(`8.6 A5 ${name}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
    catch (e) { check(`8.6 A5 ${name}`, false, `예외: ${e.message}`); }
  };

  // [이름, a, b, a의 기술, 난수(0.5: 30·40% 실패, 0.1: 성공), 기대]
  const rows = [
    ["01 탁류 확률 실패", Z(), Z(), "탁류", 0.5, "- | -"],
    ["02 탁류 확률 성공", Z(), Z(), "탁류", 0.1, "- | accuracy-1"],
    ["03 나이트버스트 실패", Z(), Z(), "나이트버스트", 0.5, "- | -"],
    ["04 나이트버스트 성공", Z(), Z(), "나이트버스트", 0.1, "- | accuracy-1"],
    ["05 진흙뿌리기", Z(), Z(), "진흙뿌리기", 0.5, "- | accuracy-1"],
    ["06 인분 진흙뿌리기", Z(), SD, "진흙뿌리기", 0.5, "- | -"],
    ["07 인분 탁류", Z(), SD, "탁류", 0.1, "- | -"],
    ["08 인분 안개제거(변화기는 통함)", Z(), SD, "안개제거", 0.5, "- | evasion-1"],
    ["09 클리어바디 진흙뿌리기", Z(), CB, "진흙뿌리기", 0.5, "- | -"],
    ["10 클리어바디 안개제거", Z(), CB, "안개제거", 0.5, "- | -"],
    ["11 클리어바디 달콤한향기", Z(), CB, "달콤한향기", 0.5, "- | -"],
    ["12 하얀연기 진흙뿌리기", Z(), WS, "진흙뿌리기", 0.5, "- | -"],
    ["13 하얀연기 안개제거", Z(), WS, "안개제거", 0.5, "- | -"],
    ["14 플라워베일 진흙뿌리기", Z(), FV, "진흙뿌리기", 0.5, "- | -"],
    ["15 플라워베일 달콤한향기", Z(), FV, "달콤한향기", 0.5, "- | -"],
    ["16 날카로운눈 진흙뿌리기", Z(), KE, "진흙뿌리기", 0.5, "- | -"],
    ["17 날카로운눈 안개제거(회피는 내려감)", Z(), KE, "안개제거", 0.5, "- | evasion-1"],
    ["18 발광 탁류", Z(), Z("발광"), "탁류", 0.1, "- | -"],
    ["19 괴력집게 진흙뿌리기", Z(), Z("괴력집게"), "진흙뿌리기", 0.5, "- | accuracy-1"],
    ["20 틀깨기 vs 클리어바디", Z("틀깨기"), CB, "진흙뿌리기", 0.5, "- | accuracy-1"],
    ["21 미러아머 진흙뿌리기", Z(), MA, "진흙뿌리기", 0.5, "accuracy-1 | -"],
    ["22 미러아머 안개제거", Z(), MA, "안개제거", 0.5, "evasion-1 | -"],
    ["23 미러아머 달콤한향기", Z(), MA, "달콤한향기", 0.5, "evasion-2 | -"],
    ["24 반사 대상이 날카로운눈", KE, MA, "진흙뿌리기", 0.5, "- | -"],
    ["25 반사 대상이 클리어바디", CB, MA, "진흙뿌리기", 0.5, "- | -"],
    ["26 겁나는얼굴 반사 대상이 클리어바디", CB, MA, "겁나는얼굴", 0.5, "- | -"],
    ["27 반사 대상이 오기", DF, MA, "진흙뿌리기", 0.5, "atk+2 accuracy-1 | -"],
    ["28 방어측 오기", Z(), DF, "진흙뿌리기", 0.5, "- | atk+2 accuracy-1"],
    ["29 심술꾸러기 탁류", Z(), CT, "탁류", 0.1, "- | accuracy+1"],
    ["30 부자유친 진흙뿌리기", Z("부자유친", null, "캥카"), Z(), "진흙뿌리기", 0.5, "- | accuracy-2"],
    ["31 클리어바디 자신의 그림자분신", CB, Z(), "그림자분신", 0.5, "evasion+1 | -"],
    ["36 괴력집게의 간지르기 반사", Z("괴력집게"), MA, "간지르기", 0.5, "def-1 | -"],
    ["36b 부풀린가슴의 깨물어부수기 반사", Z("부풀린가슴"), MA, "깨물어부수기", 0.1, "- | -"],
    ["41 탁류 난수 0.35", Z(), Z(), "탁류", 0.35, "- | -"],
    ["41b 나이트버스트 난수 0.35", Z(), Z(), "나이트버스트", 0.35, "- | accuracy-1"],
  ];
  for (const [name, a, b, move, r, want] of rows) guard(name, want, () => both(run([a], [b], [[move, IDLE]], { r })));

  guard("32: 감미로운꿀 — 클리어바디·하얀연기·플라워베일(선봉·교체)", ["- | -", "- | -", "- | -", "- | -"], () => [
    ...[CB, WS, FV].map((x) => both(run([HY], [x], [[IDLE, IDLE]]))),
    both(run([Z(), HY], [CB], [[1, IDLE]])),
  ]);
  guard("33: 감미로운꿀 — 미러아머 반사", "evasion-1 | -", () => both(run([HY], [MA], [[IDLE, IDLE]])));
  guard("34: 감미로운꿀 — 오기·승기", ["- | atk+2 evasion-1", "- | spa+2 evasion-1"], () => [
    both(run([HY], [DF], [[IDLE, IDLE]])),
    both(run([HY], [Z("승기")], [[IDLE, IDLE]])),
  ]);
  guard("35: 감미로운꿀 — 클리어바디+하양허브는 허브 남음", false, () => run([HY], [Z("클리어바디", "하양허브")], [[IDLE, IDLE]]).b.itemConsumed ?? false);
  guard("37: 클리어바디가 깐 네트에 미러아머 등장", "- | -", () =>
    both(run([CB], [Z(), Z("미러아머", null, "메가니움")], [["끈적끈적네트", IDLE], [IDLE, 1]])));
  guard("38: 위협 → 공격 −6인 미러아머", 0, () =>
    run([Z(), Z("위협")], [MA], [[1, IDLE]], { setup: (st) => { st.b.stages = { ...st.b.stages, atk: -6 }; } }).a.stages.atk);
  guard("39: 심술꾸러기의 달콤한향기 반사 + 흉내허브", ["evasion+2 | evasion+2", true], () => {
    const r = run([CT], [Z("미러아머", "흉내허브")], [["달콤한향기", IDLE]]);
    return [both(r), r.b.itemConsumed ?? false];
  });
  guard("40: 회피 −5인 미러아머에 달콤한향기", "evasion-1 | evasion-5", () =>
    both(run([Z()], [MA], [["달콤한향기", IDLE]], { setup: (st) => { st.b.accuracyStages = { accuracy: 0, evasion: -5 }; } })));
  guard("막힌 하락은 편승이 따라 오르지 않음", "- | -", () => both(run([Z("편승")], [CB], [["진흙뿌리기", IDLE]])));

  const drops = (r) => {
    const x = r.last.actions.find((e) => e.actor === "a");
    return [x.reflectedStatDrops ?? [], x.selfStatDrops ?? [], x.opponentStatDrops ?? []];
  };
  guard("문구: 반사 1건, 자기 하락·상대 하락 없음", [[{ stat: "accuracy", delta: 1 }], [], []], () => drops(run([Z()], [MA], [["진흙뿌리기", IDLE]])));
  guard("문구: 막히면 하락 기록 없음", [[], [], []], () => drops(run([Z()], [CB], [["진흙뿌리기", IDLE]])));
  guard("문구: 감미로운꿀 반사·방지", [true, true, true], () => {
    const mirror = run([HY], [Z("미러아머", null, "아머까오")], [[IDLE, IDLE]]).log;
    const block = run([HY], [Z("클리어바디", null, "메타그로스")], [[IDLE, IDLE]]).log;
    return [
      mirror.includes("아머까오의 미러아머! 능력을 떨어뜨리는 효과를 되받아쳤다!"),
      mirror.includes("과미드라의 회피율이 떨어졌다!"),
      block.includes("메타그로스의 클리어바디! 회피율이 떨어지지 않는다!"),
    ];
  });
}
