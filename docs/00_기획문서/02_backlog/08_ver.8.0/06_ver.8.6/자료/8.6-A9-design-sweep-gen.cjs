// node 8.6-A9-design-sweep-gen.cjs <E10-기술대응표.json> > sweep.cjs  — 마스카나(풀/악, 변환자재)가 전 기술을 1턴씩. 타입이 있는 기술이면 반드시 바뀌어야 하므로 발동 시점 차이만 남는다
const map = require(require('path').resolve(process.argv[2]));
const M = { "광합성": "synthesis", "전광석화": "quickattack" }, S = [];
for (const x of map) M[x.ko] = x.id;
for (const x of map) for (const opp of ["광합성", "전광석화"]) S.push({ n: `${x.ko}|${opp}`, a: "마스카나", b: "잠만보", t: [[x.ko, opp]], r: 0.5 });
console.log(`exports.M=${JSON.stringify(M)};exports.A={마스카나:["meowscarada","protean","변환자재"]};exports.B={잠만보:["snorlax","thickfat","두꺼운지방"]};exports.S=${JSON.stringify(S)};`);
