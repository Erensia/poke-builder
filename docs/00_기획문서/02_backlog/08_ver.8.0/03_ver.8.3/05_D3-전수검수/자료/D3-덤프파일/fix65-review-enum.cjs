const ko2sd = require("./fix65-review-komap.cjs");
const { Dex } = require("/home/claude/sd/dist/sim"); const dex = Dex.forFormat(Dex.formats.get("gen9championsbssregmc"));
const P = require("/home/claude/erensia/poke-builder/src/data/pokemon.json");
const M = require("/home/claude/erensia/poke-builder/src/data/moves.json");
const holders = P.filter((p) => [...(p.abilities || []), p.hiddenAbility].includes("테크니션"));
const learn = new Map();
for (const p of holders) for (const m of p.learnset) { if (!learn.has(m)) learn.set(m, []); learn.get(m).push(p.name); }
const rows = [];
for (const [ko, who] of learn) {
  const em = M.find((x) => x.id === ko || x.name === ko); if (!em || em.category === "status") continue;
  const sd = dex.moves.get(ko2sd[ko.replace(/\s/g, "")]);
  const src = sd.exists ? [sd.basePowerCallback && "bpCallback", sd.onBasePower && "onBasePower", sd.onModifyMove && "onModifyMove", sd.onPrepareHit && "onPrepareHit", sd.onHit && "", sd.multihit && "multihit"].filter(Boolean).join("+") : "SD없음";
  const varKeys = Object.keys(em).filter((k) => /Power|power(?!$)|fling|reversal|weather|fieldPulse|conditionalDouble|beatUp|electroBall|gyro|Weight|multiHitPowers|spitUp|rageFist|randomDouble|echo/i.test(k) && k !== "power");
  const interesting = em.power === null || em.power !== sd.basePower || sd.basePowerCallback || sd.onBasePower || varKeys.length || /Power/.test(sd.onModifyMove?.toString() ?? "") || /basePower/.test(sd.onPrepareHit?.toString() ?? "");
  if (!interesting) continue;
  rows.push([ko, sd.name, `EN ${em.power}`, `SD ${sd.basePower}`, src, varKeys.join(","), who.join("/")]);
}
rows.sort((a, b) => a[1].localeCompare(b[1]));
for (const r of rows) console.log(r.join(" | "));
console.log("count", rows.length, "holders", holders.map((h) => h.name).join(","));
