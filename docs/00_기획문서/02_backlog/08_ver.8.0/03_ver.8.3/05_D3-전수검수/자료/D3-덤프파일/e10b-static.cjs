// E10-b 정적 대조 — 511종 전체의 변화·부가 효과 "데이터"(랭크 변화·상태이상·휘발성·회복·날씨/필드/설치물)를 Showdown과 비교한다(실행 없음).
// 사용: node e10b-static.cjs <Showdown 빌드 폴더>   (대응표 E10-기술대응표.json 필요)
const PS = process.argv[2];
const Dex = require(PS + "/dist/sim").Dex.forFormat("gen9championsbssregmc"); // 기본 Dex가 아니라 Champions 모드 데이터(문포스 10%·골드러시 −2 등이 다르다)
const moves = require("../../../../../../../../src/data/moves.json");
const map = require("../D3-검수자료/E10-기술대응표.json");
const byKo = Object.fromEntries(moves.map((m) => [m.name, m]));
const out = {};
const note = (k, s) => (out[k] = out[k] || []).push(s);
const STAT = { atk: "atk", def: "def", spa: "spa", spd: "spd", spe: "spe", accuracy: "accuracy", evasion: "evasion" };
const ST = { slp: "sleep", brn: "burn", par: "paralysis", psn: "poison", tox: "badly-poisoned", frz: "freeze" };
const selfTarget = (t) => ["self", "adjacentAllyOrSelf", "allySide", "allyTeam", "allies"].includes(t);
const boostsToSet = (b, who, chance, set) => { for (const [k, v] of Object.entries(b || {})) set.add(`${who}:${k}:${v}@${chance}`); };
function sdBoosts(s) {
  const set = new Set();
  if (s.boosts) boostsToSet(s.boosts, selfTarget(s.target) ? "self" : "opponent", 100, set);
  if (s.self && s.self.boosts) boostsToSet(s.self.boosts, "self", s.self.chance ?? 100, set);
  for (const sec of [s.secondary, ...(s.secondaries || [])].filter(Boolean)) {
    if (sec.boosts) boostsToSet(sec.boosts, "opponent", sec.chance ?? 100, set);
    if (sec.self && sec.self.boosts) boostsToSet(sec.self.boosts, "self", sec.chance ?? 100, set);
  }
  return set;
}
function enBoosts(e) {
  const set = new Set();
  for (const c of e.statChanges || []) set.add(`${c.target === "self" ? "self" : "opponent"}:${STAT[c.stat] || c.stat}:${c.delta}@${c.chance ?? 100}`);
  for (const c of e.chargeStatChanges || []) set.add(`charge:${c.stat}:${c.delta}`);
  return set;
}
const eq = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const fmt = (s) => [...s].sort().join(" ") || "-";
for (const r of map) {
  const e = byKo[r.ko], s = Dex.moves.get(r.id);
  if (!e || !s.exists) continue;
  const tag = `${r.ko}(${r.en})`;
  // 1) 랭크 변화
  const sb = sdBoosts(s), eb = enBoosts(e);
  for (const x of [...eb]) if (x.startsWith("charge:")) eb.delete(x);
  if (!eq(sb, eb)) note("랭크변화", `${tag} EN ${fmt(eb)} / SD ${fmt(sb)}`);
  // 2) 상태이상
  const ss = new Set(), es = new Set();
  if (s.status) ss.add(`${selfTarget(s.target) ? "self" : "opponent"}:${ST[s.status]}@100`);
  for (const sec of [s.secondary, ...(s.secondaries || [])].filter(Boolean)) if (sec.status) ss.add(`opponent:${ST[sec.status]}@${sec.chance ?? 100}`);
  for (const c of e.inflictsStatus || []) es.add(`${c.target === "self" ? "self" : "opponent"}:${c.status}@${c.chance ?? 100}`);
  if (!eq(ss, es)) note("상태이상", `${tag} EN ${fmt(es)} / SD ${fmt(ss)}`);
  // 3) 휘발성(이름은 그대로 출력해 눈으로 매핑)
  const sv = new Set(), ev = new Set();
  if (s.volatileStatus) sv.add(s.volatileStatus + "@100");
  for (const sec of [s.secondary, ...(s.secondaries || [])].filter(Boolean)) if (sec.volatileStatus) sv.add(`${sec.volatileStatus}@${sec.chance ?? 100}`);
  if (s.self && s.self.volatileStatus) sv.add(`self:${s.self.volatileStatus}@${s.self.chance ?? 100}`);
  for (const c of e.inflictsVolatile || []) ev.add(`${c.volatile}${c.target === "self" ? "(self)" : ""}@${c.chance ?? 100}`);
  if (sv.size !== ev.size) note("휘발성(개수)", `${tag} EN ${fmt(ev)} / SD ${fmt(sv)}`);
  else if (sv.size) note("휘발성(이름 대조용)", `${tag} EN ${fmt(ev)} / SD ${fmt(sv)}`);
  // 4) 회복
  const sh = s.heal ? s.heal[0] / s.heal[1] : null;
  const eh = e.healsFraction ?? null;
  if ((sh === null) !== (eh === null) || (sh !== null && Math.abs(sh - eh) > 1e-9 && !e.healsWeatherDependent)) note("회복", `${tag} EN ${eh ?? "-"}${e.healsWeatherDependent ? "(날씨)" : ""} / SD ${s.heal ? s.heal.join("/") : "-"}`);
  // 5) 날씨·필드·설치·방어 — 있고 없음 + 값
  const env = [];
  if (s.weather) env.push("weather:" + s.weather);
  if (s.terrain) env.push("terrain:" + s.terrain);
  if (s.pseudoWeather) env.push("pseudo:" + s.pseudoWeather);
  if (s.sideCondition) env.push("side:" + s.sideCondition);
  if (s.slotCondition) env.push("slot:" + s.slotCondition);
  const een = [];
  if (e.setsWeather) een.push("weather:" + e.setsWeather);
  if (e.setsField) een.push("field:" + e.setsField);
  if (e.setsHazard) een.push("hazard:" + e.setsHazard);
  if (e.setsScreen) een.push("screen:" + e.setsScreen);
  for (const k of ["setsTailwind", "setsTrickRoom", "setsGravity", "setsRoom", "setsSafeguard", "setsMagnetRise", "setsHealingWish", "setsFairyLock"]) if (e[k]) een.push(k);
  if (env.length !== een.length) note("환경(개수)", `${tag} EN ${een.join(",") || "-"} / SD ${env.join(",") || "-"}`);
  else if (env.length) note("환경(이름 대조용)", `${tag} EN ${een.join(",")} / SD ${env.join(",")}`);
  // 6) 방어류·우선도(필드 값은 E0) — 방어 종류 개수
  const prot = ["protect", "detect", "endure", "wideguard", "quickguard", "matblock", "craftyshield", "kingsshield", "spikyshield", "banefulbunker", "obstruct", "silktrap", "burningbulwark"].includes(s.id) || s.stallingMove;
  if (!!prot !== !!(e.protectEffect)) note("방어류", `${tag} EN ${e.protectEffect ?? "-"} / SD stalling ${!!s.stallingMove}`);
}
for (const [k, v] of Object.entries(out)) console.log(`== ${k} ${v.length}건\n  ` + v.join("\n  "));
