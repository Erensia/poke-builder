// node 8.6-A10-design-scenes.mjs <poke-builder> → s5.json (8.6-A8-review-gen의 s2에 없는 상황: 랭크 바닥·상한까지 8연속, 이성 상대, 헤롱헤롱으로 못 움직임)
// 실행: 8.6-A8-review-sd.cjs / 8.6-A8-review-engine.mjs에 넣는다(두 스크립트의 성별은 o.gd==='F'면 암컷으로 바꿔 쓴다). 상대 쪽 광합성 차이(G1)는 비교에서 뺀다.
import fs from "fs";
const MV = JSON.parse(fs.readFileSync(process.argv[2] + "/src/data/moves.json"));
const A = { sp: "파라블레이즈", ab: "타오르는불꽃" }, Z = { sp: "잠만보", ab: "두꺼운지방" }, C = { sp: "아머까오", ab: "프레셔", mv: ["광합성"] };
const U = (l) => [...new Set(l)], S = [];
const mk = (n, t, o = {}) => S.push({ n, a: [{ ...A, mv: U(t.map((x) => x.a)), ...o.a }, C], b: [{ ...Z, mv: U(t.map((x) => x.b)), ...o.b }, C], t, r: 0.5 });
for (const m of MV.filter((m) => m.category === "status")) {
  mk(m.id + "|8연속", Array.from({ length: 8 }, () => ({ a: m.id, b: "광합성" })));
  mk(m.id + "|이성", [{ a: m.id, b: "광합성" }, { a: m.id, b: "광합성" }], { b: { gd: "F" } });
}
for (const r of [0.1, 0.9]) mk("헤롱못움직임|r" + r, [{ a: "칼춤", b: "헤롱헤롱" }, { a: "칼춤", b: "광합성", r }, { a: "열불내기", b: "광합성", r: 0.6 }], { b: { gd: "F" } });
fs.writeFileSync("s5.json", JSON.stringify(S));
