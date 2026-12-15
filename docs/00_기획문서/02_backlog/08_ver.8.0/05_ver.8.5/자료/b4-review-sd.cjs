// node b4-review-sd.cjs <SD 폴더>  (TBL=자료/D3-검수자료). 명중 항상, 급소·확률 부가 없음, 최대 난수
const PS = process.argv[2], T = process.env.TBL; const { Battle } = require(PS + "/dist/sim"); const { S } = require("./b4-review-scen.cjs");
const en = Object.fromEntries(require(T + "/E10-기술대응표.json").map((r) => [r.ko, r.en])), it = Object.fromEntries(require(T + "/E9-도구대응표.json").map((r) => [r.ko, r.sdName]));
it["무장조나이트"] = "Skarmorite";
const mon = (m) => ({ species: m.spEn, ability: m.abEn, level: 50, item: m.item ? it[m.item] : "", nature: "Serious", evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, moves: m.moves.map((x) => { if (!en[x]) throw Error("기술 " + x); return en[x]; }) });
const RES = { species: "Snorlax", ability: "Gluttony", level: 50, moves: ["Sleep Talk"], evs: {} };
const ST = { par: "마비" }; const out = {};
for (const sc of S) {
  const b = new Battle({ formatid: "gen9championscustomgame@@@!teampreview", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", { team: [mon(sc.a), { ...RES }] }); b.setPlayer("p2", { team: [mon(sc.d), { ...RES }] });
  b.randomizer = (d) => d; b.randomChance = (n, m) => !(n === 1 && (m === 24 || m === 8 || m === 2)); b.random = (a, z) => (z === undefined ? (a === undefined ? 0.999 : a - 1) : z - 1);
  const A = b.p1.active[0], D = b.p2.active[0]; 
  if (D.item && !b.dex.items.get(D.item).exists) throw Error("도구 " + sc.d.item);
  for (const [am, dm] of sc.plan) {
    const ch = (s, m, side) => { if (s.trapped && 0) return; const req = b[side].activeRequest?.active?.[0]; const nm = en[m.replace("+mega", "")]; const ms = req.moves; if (ms.length === 1) return "move 1"; return "move " + (ms.findIndex((x) => x.move === nm) + 1) + (m.includes("+mega") ? " mega" : ""); };
    b.makeChoices(ch(b.p1.active[0], am, "p1"), ch(b.p2.active[0], dm, "p2"));
    for (let g = 0; g < 4 && b.requestState === "switch"; g++) for (const s of ["p1", "p2"]) if (b[s].requestState === "switch" && !b[s].isChoiceDone()) b.choose(s, "switch 2");
  }
  const bo = (p) => ["atk", "def", "spa", "spd", "spe"].map((k) => p.boosts[k]).join(",");
  out[sc.id] = { dHp: D.hp, dSub: D.isActive ? D.volatiles.substitute?.hp ?? null : null, dSt: ST[D.status] ?? null, dBo: D.isActive ? bo(D) : "-", dOut: !D.isActive, dItem: !!D.item, aHp: A.hp, aSub: A.isActive ? A.volatiles.substitute?.hp ?? null : null, aSt: ST[A.status] ?? null, aOut: !A.isActive, refl: !!b.p2.sideConditions.reflect };
}
console.log(JSON.stringify(out));
