// fix-83 검수 장면 — 철제광선 자해(반올림·조건·시점). 기술·특성은 대응표로 찾는다(손 매핑 금지)
// 환경: TBL=<자료/D3-검수자료 폴더>, PJSON=<프로젝트>/src/data/pokemon.json, SPCSV=<종 한영 CSV>
const fs = require("fs");
const TBL = process.env.TBL;
const table = fs.readFileSync(TBL + "/E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 없음 " + ko); return [ko, abId[ko]]; };
const enOf = Object.fromEntries(JSON.parse(fs.readFileSync(TBL + "/E10-기술대응표.json", "utf8")).map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], MIMI = ["따라큐", "Mimikyu"];
const CTL = AB("먹보"), SPL = MV("잠꼬대"), SB = MV("철제광선"), DE = MV("이판사판태클");
const SITRUS = ["자뭉열매", "Sitrus Berry"], LO = ["생명의구슬", "Life Orb"], SHELL = ["조개껍질방울", "Shell Bell"];
const S = [];
const bench = M(SNOR, CTL, [SPL]);
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a, bench], d: [d, bench], plan, ...extra });
const solo = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: [a], d: [d], plan, ...extra });
const gar = (ab = CTL, item = null, moves = [SB]) => M(GAR, ab, moves, item);
const snor = (moves = [SPL], ab = CTL, item = null) => M(SNOR, ab, moves, item);
// ── A. 설계서 §1 재현
add("sb-plain", gar(), snor());
add("sb-rockhead", gar(AB("돌머리")), snor());
add("sb-magicguard", gar(AB("매직가드")), snor());
add("sb-protect", gar(), snor([MV("방어"), SPL]));
add("sb-sub", gar(CTL, null, [SPL, SB]), snor([MV("대타출동"), SPL]), [[0, 0], [1, 1]]);
add("sb-lowhp", gar(), snor(), [[0, 0]], { ahp: 0.2 });
add("sb-vaporeon", M(["샤미드", "Vaporeon"], CTL, [SB]), snor());
// ── B. 조건 누락 점검(§8-2-2)
add("sb-miss", gar(), snor(), [[0, 0]], { miss: true });
add("sb-disguise", gar(CTL, null, [SB]), M(MIMI, AB("탈"), [SPL]), [[0, 0], [0, 0]]);
add("sb-disguise-lowhp", gar(), M(MIMI, AB("탈"), [SPL]), [[0, 0]], { ahp: 0.2 });
add("sb-disguise-sitrus", gar(CTL, SITRUS), M(MIMI, AB("탈"), [SPL]));
add("sb-disguise-sub", gar(CTL, null, [SPL, SB]), M(MIMI, AB("탈"), [MV("대타출동"), SPL]), [[0, 0], [1, 1]]);
add("sb-notarget-memento", snor([SB]), M(GAR, CTL, [MV("추억의선물")]));
add("sb-notarget-explosion", snor([SB]), M(GAR, CTL, [MV("대폭발")]));
add("sb-flinch-fakeout", snor([SB]), M(GAR, CTL, [MV("속이기")]));
add("sb-sleeptalk", gar(CTL, null, [SPL, SB]), snor(), [[0, 0]], { asleep: true });
add("sb-copycat", gar(), snor([MV("흉내쟁이")]));
// ── C. 도구 반응·시점
add("sb-sitrus", gar(CTL, SITRUS), snor());
add("sb-sitrus-lowhp", gar(CTL, SITRUS), snor(), [[0, 0]], { ahp: 0.2 });
add("sb-lifeorb", gar(CTL, LO), snor());
add("sb-lifeorb-lowhp", gar(CTL, LO), snor(), [[0, 0]], { ahp: 0.2 });
add("sb-shellbell", gar(CTL, SHELL), snor());
add("sb-shellbell-lowhp", gar(CTL, SHELL), snor(), [[0, 0]], { ahp: 0.2 });
add("sb-shellbell-justko", gar(CTL, SHELL), snor(), [[0, 0]], { ahpAbs: 92 });
add("sb-aegislash-stance", M(["킬가르도", "Aegislash"], AB("배틀스위치"), [SB]), snor());
add("de-shellbell-lowhp", gar(CTL, SHELL, [DE]), snor(), [[0, 0]], { ahpAbs: 10 });
add("de-lifeorb-shellbell-free", gar(CTL, SHELL, [DE]), snor());
// ── D. 마지막 포켓몬끼리(승자 판정)
solo("last-both-sb", gar(), snor(), [[0, 0]], { ahp: 0.2, dhpAbs: 1 });
solo("last-both-doubleedge", gar(CTL, null, [DE]), snor(), [[0, 0]], { ahpAbs: 1, dhpAbs: 1 });
solo("last-user-only-sb", gar(), snor(), [[0, 0]], { ahp: 0.2 });
// ── E. 종 sweep — 철제광선 학습 22종(엔진 learnset) 전부, 특성은 먹보로 통일
if (process.env.PJSON) {
  const p = JSON.parse(fs.readFileSync(process.env.PJSON, "utf8"));
  const arr = Array.isArray(p) ? p : Object.values(p);
  const csv = Object.fromEntries(fs.readFileSync(process.env.SPCSV, "utf8").replace(/^﻿/, "").split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split(",")));
  const reg = { "가라르": "Galar", "히스이": "Hisui", "알로라": "Alola", "팔데아": "Paldea" };
  const enSp = (ko) => {
    const m = ko.match(/^(.+)\((.+)\)$/);
    if (m) { const row = csv[`${m[1]} (${m[2]}의 모습)`]; if (row) return row.replace(/ \(.*\)$/, "") + "-" + reg[m[2]]; }
    return csv[ko];
  };
  for (const x of arr.filter((x) => JSON.stringify(x.learnset).includes("철제광선"))) {
    const en = enSp(x.name); if (!en) { S.push({ id: "sw-" + x.name, a: [], d: [], plan: [], err: "영문명 없음" }); continue; }
    add("sw-" + x.name, M([x.id, en], CTL, [SB]), snor());
    add("sw-sitrus-" + x.name, M([x.id, en], CTL, [SB], SITRUS), snor());
  }
}
module.exports = { S };
