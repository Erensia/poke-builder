// 8.3 D3-fix-113 검수 — S16 포자 구간·가루 면역 선판정(난수 소비), S19 비축 되돌림, S11 회복봉인×해감액 속도 순서
export default async function ({ server, data, mon, battle, check }) {
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const mv = (x) => ({ kind: "move", move: data.getMove(x) });
  const NOP = "잠꼬대";
  const guard = (name, fn) => { try { const r = fn(); check(name, r === true, r === true ? "" : String(r)); } catch (e) { check(name, false, `예외: ${e.message}`); } };
  // 포자 b가 a의 접촉기를 맞는다. seq: 난수 열(나머지 0.999). 반환: a 상태, 소비한 난수 수(피해 난수 등 포함)
  const spore = (aId, aAb, seq) => {
    let i = 0; const used = []; const rnd = () => { const v = i < seq.length ? seq[i] : 0.999; used.push(v); i++; return v; };
    const st = battle([mon(aId, ["아이언헤드", NOP], aAb), mon("잠만보", [NOP])], [mon("라플레시아", [NOP], "포자"), mon("잠만보", [NOP])]);
    st.a.accuracyStages.accuracy = 6;
    const o = rt.runTurn(st, mv("아이언헤드"), mv(NOP), rnd);
    return { s: (o.nextState ?? o.partialResult).a.status.condition ?? null, n: used.length };
  };
  // 포자 굴림 위치: 풀 공격자와 소비 열이 갈라지는 첫 자리(풀은 포자 굴림만 빠진다)
  const base = spore("잠만보", "두꺼운지방", []).n;
  const at = (() => { for (let k = 0; k < base; k++) { const seq = Array(base).fill(0.999); seq[k] = 0; if (spore("잠만보", "두꺼운지방", seq).s === "sleep") return k; } return -1; })();
  for (const [r, want] of [[0, "sleep"], [0.1099, "sleep"], [0.11, "paralysis"], [0.2099, "paralysis"], [0.21, "poison"], [0.2999, "poison"], [0.30, null]]) {
    guard(`포자 r=${r} → ${want} (굴림 위치 ${at}/${base})`, () => { const seq = Array(base).fill(0.999); seq[at] = r; const x = spore("잠만보", "두꺼운지방", seq); return x.s === want || `${x.s} (n=${x.n})`; });
  }
  guard("포자 풀 공격자는 포자 굴림 없음(소비 수 = 기준 − 1)", () => { const n = spore("나무킹", "심록", []).n; return n === base - 1 || `base=${base} grass=${n}`; });
}
