// fix-91 검수: node fix91-review-seeddiff.cjs a-seeds.err b-seeds.err — 시드별 해시 비교(바뀐 판·승자 바뀐 판·턴 합 차)
const fs = require("fs");
const rd = (f) => Object.fromEntries(fs.readFileSync(f, "utf8").split("\n").filter((l) => l.startsWith("SEED ")).map((l) => { const [, s, w, t, h] = l.split(" "); return [s, { w, t: +t, h }]; }));
const A = rd(process.argv[2]), B = rd(process.argv[3]);
const ch = Object.keys(A).filter((s) => A[s].h !== B[s].h);
const win = ch.filter((s) => A[s].w !== B[s].w);
const dt = ch.reduce((n, s) => n + B[s].t - A[s].t, 0);
console.log(JSON.stringify({ seeds: Object.keys(A).length, changed: ch.length, winnerChanged: win.length, winSeeds: win.map((s) => `${s}:${A[s].w}->${B[s].w}`), turnDelta: dt, in200: ch.filter((s) => +s <= 200), list: ch.map(Number).sort((a, b) => a - b) }));
