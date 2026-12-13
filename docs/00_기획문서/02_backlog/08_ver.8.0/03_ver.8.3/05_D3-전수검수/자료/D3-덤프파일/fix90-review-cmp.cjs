// fix-90 검수 비교 — node fix90-review-cmp.cjs sd.json en-현행.json [en-패치.json ...]
// 장면·턴마다 사용자 HP 손실(aLost)과 상대 랭크(dBoosts)를 나란히 낸다. 사용자가 기절한 턴의 사용자 랭크(aBoosts)는 하네스 표기 차이라 보지 않는다.
const fs = require("fs");
const [sd, ...ens] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const f = (t) => (t || []).map((x) => (x.err ? "ERR " + x.err : `${x.aLost}/${JSON.stringify(x.dBoosts)}`)).join(" · ");
const bad = ens.map(() => 0);
for (const id of Object.keys(sd.res)) {
  const a = f(sd.res[id]);
  const cols = ens.map((e, i) => { const b = f(e.res[id]); if (b !== a) bad[i]++; return (b === a ? "  " : "✗ ") + b; });
  console.log(id.padEnd(26), "SD", a.padEnd(28), cols.join(" | "));
}
console.log("불일치 장면:", bad.join(" / "), "(총", Object.keys(sd.res).length + ")");
