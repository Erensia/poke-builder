const r = (f) => JSON.parse(require("fs").readFileSync(f, "utf8").trim().split("\n").pop()); const sd = r("sd.json"), b = r("base.json"), p = r("patch.json"); let n = 0, db = 0, dp = 0;
const diff = (x, y) => Object.keys(x).filter((k) => x[k] !== y[k] && !(process.env.SKIP ?? "").split(",").includes(k)).map((k) => `${k}:${x[k]}→${y[k]}`).join(" ");
for (const id in sd) { n++; const e = b[id].err ?? diff(sd[id], b[id]), q = p[id].err ?? diff(sd[id], p[id]); db += !!e; dp += !!q; console.log(`${id} | SD ${JSON.stringify(Object.values(sd[id]))} | 현행 ${e || "="} | 패치 ${q || "="}`); }
console.log({ 장면: n, 현행불일치: db, 패치불일치: dp });
