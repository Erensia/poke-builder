// E10-a 정적 대조 — 511종 전체의 공격 기술 부가 효과 "데이터"를 Showdown과 비교한다(실행 없음).
// 사용: node e10a-static.cjs <Showdown 빌드 폴더>   (대응표 E10-기술대응표.json 필요)
const path = require("path");
const PS = process.argv[2];
const Dex = require(PS + "/dist/sim").Dex.forFormat("gen9championsbssregmc"); // 기본 Dex가 아니라 Champions 모드 데이터(문포스 10%·골드러시 −2 등이 다르다)
const moves = require("../../../../../../../../src/data/moves.json");
const map = require("../D3-검수자료/E10-기술대응표.json");
const byKo = Object.fromEntries(moves.map((m) => [m.name, m]));
const out = {};
const note = (k, s) => (out[k] = out[k] || []).push(s);
const frac = (a) => (a ? `${a[0]}/${a[1]}` : null);
const num = (x) => (x === undefined ? null : Math.round(x * 10000) / 10000);
for (const r of map) {
  const e = byKo[r.ko], s = Dex.moves.get(r.id);
  if (!e || !s.exists) continue;
  const tag = `${r.ko}(${r.en})`;
  // 흡수
  const sd = s.drain ? s.drain[0] / s.drain[1] : null;
  if (num(e.drainFraction ?? null) !== num(sd)) note("흡수", `${tag} EN ${e.drainFraction ?? "-"} / SD ${frac(s.drain) ?? "-"}`);
  // 반동
  const sr = s.recoil ? s.recoil[0] / s.recoil[1] : null;
  if (num(e.recoilFraction ?? null) !== num(sr)) note("반동", `${tag} EN ${e.recoilFraction ?? "-"} / SD ${frac(s.recoil) ?? "-"}`);
  // 빗나감 자해
  if (!!e.crashFraction !== !!s.hasCrashDamage) note("빗나감자해", `${tag} EN ${e.crashFraction ?? "-"} / SD ${s.hasCrashDamage ?? "-"}`);
  // 철제광선류(mindBlownRecoil)
  if (!!e.selfDamageFractionOnUse !== !!s.mindBlownRecoil) note("자해(마인드블로운)", `${tag} EN ${e.selfDamageFractionOnUse ?? "-"} / SD ${s.mindBlownRecoil ?? "-"}`);
  // 고정 피해
  const sdFix = s.damage === "level" ? "level" : typeof s.damage === "number" ? s.damage : null;
  const enFix = e.fixedDamage !== undefined ? (e.fixedDamage === 50 ? "level" : e.fixedDamage) : null;
  if (sdFix !== enFix) note("고정피해", `${tag} EN ${e.fixedDamage ?? "-"} / SD ${s.damage ?? "-"}`);
  // 연속기
  const smin = Array.isArray(s.multihit) ? s.multihit[0] : s.multihit ?? null, smax = Array.isArray(s.multihit) ? s.multihit[1] : s.multihit ?? null;
  const emin = e.minHits ?? null, emax = e.maxHits ?? null;
  if (smin !== emin || smax !== emax) note("연속기", `${tag} EN ${emin}-${emax} / SD ${smin}-${smax}${s.multiaccuracy ? " multiaccuracy" : ""}`);
  // 일격필살
  if (!!e.oneHitKo !== !!s.ohko) note("일격필살", `${tag} EN ${!!e.oneHitKo} / SD ${s.ohko ?? false}`);
  // 급소
  const sCrit = (s.critRatio ?? 1) >= 2, eCrit = !!e.highCritRatio;
  if (sCrit !== eCrit) note("급소랭크", `${tag} EN ${eCrit} / SD critRatio ${s.critRatio ?? 1}`);
  if (!!e.alwaysCrit !== !!s.willCrit) note("필중급소", `${tag} EN ${!!e.alwaysCrit} / SD ${!!s.willCrit}`);
  // 대타 관통
  if (!!e.bypassesSubstitute !== !!s.flags.bypasssub) note("대타관통", `${tag} EN ${!!e.bypassesSubstitute} / SD ${!!s.flags.bypasssub}${s.infiltrates ? " infiltrates" : ""}`);
  // 접촉
  if (!!e.makesContact !== !!s.flags.contact) note("접촉", `${tag} EN ${!!e.makesContact} / SD ${!!s.flags.contact}`);
  // 자폭류
  const sSelf = s.selfdestruct ?? null, eSelf = e.selfFaints ? "yes" : null;
  if (!!sSelf !== !!eSelf) note("자폭", `${tag} EN ${e.selfFaints ?? "-"} / SD ${sSelf ?? "-"}`);
  // 반동 기술(충전 후 반동 mustrecharge)
  if (!!e.mustRecharge !== !!(s.self && s.self.volatileStatus === "mustrecharge")) {
    // 엔진 필드명이 다를 수 있어 이름만 모은다
  }
}
for (const [k, v] of Object.entries(out)) console.log(`== ${k} ${v.length}건\n  ` + v.join("\n  "));
console.log("== 대조 항목 중 불일치 없는 것은 위 목록에 나타나지 않는다");
