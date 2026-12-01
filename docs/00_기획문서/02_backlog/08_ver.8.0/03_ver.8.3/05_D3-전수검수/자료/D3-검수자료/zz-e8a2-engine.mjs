// E8-a ② 능력치·데미지 배율 대조 도구 (2026-11-29). 경로는 이 PC 임시 폴더 기준이라 실행 시 바꾼다. 사용법은 영역 문서 §16 참고.
// 엔진 데미지 대조 — cd <repo> && node <이 파일> ; scen.cjs와 같은 장면. 출력 JSON
import { createServer } from "vite";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const S = require("C:/Users/fnrld/.claude/jobs/bc44650d/tmp/scen.cjs");
const RND = Number(process.env.RND ?? "0.9999");
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const out = {};
try {
  const data = await server.ssrLoadModule("/src/lib/data.ts");
  const state = await server.ssrLoadModule("/src/lib/battle/state.ts");
  const rt = await server.ssrLoadModule("/src/lib/battle/runTurn.ts");
  const pts = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const mon = (x, moves) => ({ slot: { pokemonId: x.spk, moves: [...moves, null, null, null, null].slice(0, 4), ability: x.abk, item: x.itemk ?? null, nature: null, points: pts }, moves: moves.map((mm) => data.getMove(mm)) });
  for (const sc of S.list) {
    try {
      const A = mon(sc.a, sc.mvk2 ? [sc.mvk, sc.mvk2] : [sc.mvk]), D = mon(sc.d, [sc.dmvk ?? "잠꼬대"]);
      const B1 = mon({ spk: "잠만보", abk: "두꺼운지방" }, ["잠꼬대"]);
      const st = state.createBattleState({ a: { slots: [A.slot, B1.slot], movesList: [A.moves, B1.moves] }, b: { slots: [D.slot, B1.slot], movesList: [D.moves, B1.moves] } });
      st.a.accuracyStages = { accuracy: 6, evasion: 0 };
      if (sc.prep?.en) sc.prep.en(st);
      const hp0 = st.b.currentHp;
      let cur = st, o;
      for (const i of (sc.seq ?? [1])) { o = rt.runTurn(cur, { kind: "move", move: data.getMove(i === 2 ? sc.mvk2 : sc.mvk) }, { kind: "move", move: data.getMove(sc.dmvk ?? "잠꼬대") }, () => RND); cur = o.nextState; }
      out[sc.id] = { dmg: hp0 - o.nextState.b.currentHp, atk: st.a.realStats.atk, maxD: st.b.maxHp, hpA: o.nextState.a.currentHp, sA: ({burn:'brn',poison:'psn',toxic:'tox',paralysis:'par',sleep:'slp',freeze:'frz'})[o.nextState.a.status.condition] ?? '', sD: ({burn:'brn',poison:'psn',toxic:'tox',paralysis:'par',sleep:'slp',freeze:'frz'})[o.nextState.b.status.condition] ?? '', fa: o.nextState.a.currentHp <= 0, fd: o.nextState.b.currentHp <= 0 };
    } catch (e) { out[sc.id] = { err: String(e.message).slice(0, 80) }; }
  }
} finally { await server.close(); }
console.log(JSON.stringify(out));
