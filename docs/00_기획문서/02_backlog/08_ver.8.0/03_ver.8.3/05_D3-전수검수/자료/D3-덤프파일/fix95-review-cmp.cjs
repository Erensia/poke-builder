// node fix95-review-cmp.cjs sd.json en1.json [en2.json …] — 장면·턴마다 SD와 각 엔진 결과를 맞대고 다른 칸만 낸다(V=1이면 로그도)
const fs = require("fs");
const [sdF, ...enF] = process.argv.slice(2);
const sd = JSON.parse(fs.readFileSync(sdF, "utf8")), ens = enF.map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const TYPEKO = { Normal: "노말", Fire: "불꽃", Water: "물", Electric: "전기", Grass: "풀", Ice: "얼음", Fighting: "격투", Poison: "독", Ground: "땅", Flying: "비행", Psychic: "에스퍼", Bug: "벌레", Rock: "바위", Ghost: "고스트", Dragon: "드래곤", Dark: "악", Steel: "강철", Fairy: "페어리" };
const AB = { gluttony: "먹보", flashfire: "타오르는불꽃", lightningrod: "피뢰침", voltabsorb: "축전", motordrive: "전기엔진", waterabsorb: "저수", sapsipper: "초식", insomnia: "불면", prankster: "짓궂은마음", mimicry: "의태" };
const norm = (t, sdSide) => ({ aLost: t.aLost, dLost: t.dLost, aStatus: t.aStatus, dStatus: t.dStatus, aBoosts: JSON.stringify(t.aBoosts), aTypes: t.aTypes === undefined ? undefined : sdSide ? t.aTypes.split("/").map((x) => TYPEKO[x] || x).sort().join("/") : t.aTypes.split("/").sort().join("/"), aAbility: sdSide ? AB[t.aAbility] || t.aAbility : t.aAbility, aFF: t.aFF, err: t.err });
const K = ["aLost", "dLost", "aStatus", "dStatus", "aBoosts", "aTypes", "aAbility", "aFF", "err"];
const bad = ens.map(() => 0); let rows = 0;
for (const id of Object.keys(sd)) {
  sd[id].forEach((t, i) => {
    rows++;
    const x = norm(t, true);
    const ys = ens.map((e) => (e[id] && e[id][i] ? norm(e[id][i], false) : { err: "없음" }));
    const diffs = ys.map((y) => K.filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])));
    diffs.forEach((d, j) => { if (d.length) bad[j]++; });
    const mark = diffs.map((d) => (d.length ? "✗" : "○")).join("");
    const show = diffs.some((d) => d.length) || process.env.ALL;
    if (show) {
      console.log(`${mark} ${id} 턴${i + 1}: SD ${K.filter((k) => x[k] !== undefined).map((k) => `${k}=${JSON.stringify(x[k])}`).join(" ")}`);
      ys.forEach((y, j) => diffs[j].length && console.log(`     EN${j + 1} ${diffs[j].map((k) => `${k}=${JSON.stringify(y[k])}`).join(" ")}`));
    }
    if (process.env.V) { console.log("     SD log", (t.log || []).join(" ")); ens.forEach((e, j) => console.log(`     EN${j + 1} log`, ((e[id] || [])[i]?.log || []).join(" "))); }
  });
}
console.log(`행 ${rows}개 중 불일치: ` + bad.map((n, j) => `EN${j + 1} ${n}`).join(", "));
