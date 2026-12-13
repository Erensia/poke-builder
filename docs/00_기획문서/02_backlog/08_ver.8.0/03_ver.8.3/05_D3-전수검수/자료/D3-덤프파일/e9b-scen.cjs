// E9 도구 실행 대조 2묶음 — 지형 시드(기술·교체 등장 두 경로)·반감 열매 18종·상태 회복 열매 6종·HP 회복 열매 2종.
// 환경: E8TABLE(특성 대응표)·E9MAP(e9map.json: 한국어→Showdown 도구 이름)·E9RESIST(e9resist.json: 반감 열매별 기술·약점 수비 포켓몬, e9resist.cjs가 한영 CSV로 자동 선택).
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const itemMap = {}; for (const r of JSON.parse(fs.readFileSync(process.env.E9MAP || "e9map.json", "utf8"))) itemMap[r.ko] = r.sdName;
const IT = (ko) => { if (!itemMap[ko]) throw new Error("도구 대응표에 없음 " + ko); return [ko, itemMap[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake");
const CTL = AB("먹보");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL], item = null) => M(SNOR, CTL, moves, item);
// 1) 지형 시드 4종 — ① 상대가 지형 기술을 쓰는 경로 ② 이미 깔린 지형에 교체로 등장하는 경로
for (const [k, item, tm, terr] of [
  ["electric", "일렉트릭시드", mv("일렉트릭필드", "Electric Terrain"), ["일렉트릭필드", "electricterrain"]],
  ["grassy", "그래스시드", mv("그래스필드", "Grassy Terrain"), ["그래스필드", "grassyterrain"]],
  ["psychic", "사이코시드", mv("사이코필드", "Psychic Terrain"), ["사이코필드", "psychicterrain"]],
  ["misty", "미스트시드", mv("미스트필드", "Misty Terrain"), ["미스트필드", "mistyterrain"]],
]) {
  add(`seed-move-${k}`, M(SNOR, CTL, [SPL], IT(item)), M(GAR, CTL, [tm]), [[0, 0]]);
  add(`seed-move-${k}-ctl`, M(SNOR, CTL, [SPL], null), M(GAR, CTL, [tm]), [[0, 0]]);
  add(`seed-entry-${k}`, [ctl(), M(SNOR, CTL, [SPL], IT(item))], ctl(), [["s", 0]], { terrain: terr });
  add(`seed-entry-${k}-ctl`, [ctl(), M(SNOR, CTL, [SPL], null)], ctl(), [["s", 0]], { terrain: terr });
}
// 2) 반감 열매 18종 — 약점 기술(×2)을 맞으면 피해 ×0.5(열매 소모), 노말 열매(카리)는 노말 기술이면 항상
const R = JSON.parse(fs.readFileSync(process.env.E9RESIST || "e9resist.json", "utf8"));
for (const r of R) {
  if (!r.def) continue;
  const def = (item) => M(r.def.slice(0, 2), CTL, [SPL], item ? IT(r.item) : null);
  add(`rb-${r.item}`, M(GAR, CTL, [r.move]), [def(true), ctl()], [[0, 0]]);
  add(`rb-${r.item}-ctl`, M(GAR, CTL, [r.move]), [def(false), ctl()], [[0, 0]]);
  // 효과가 굉장하지 않은 기술(같은 열매 타입이 아닌 한카리아스 지진 vs 약점 수비)에는 열매가 발동하지 않는다
  add(`rb-${r.item}-off`, M(GAR, CTL, [r.type === "땅" ? mv("하이퍼보이스", "Hyper Voice") : EQ]), [def(true), ctl()], [[0, 0]]);
  add(`rb-${r.item}-off-ctl`, M(GAR, CTL, [r.type === "땅" ? mv("하이퍼보이스", "Hyper Voice") : EQ]), [def(false), ctl()], [[0, 0]]);
}
// 3) 상태 회복 열매 — 상태이상을 걸면 즉시 회복(열매 소모). 상태 기술은 한카리아스가 먼저 쓴다
const STATUS = [
  ["복분열매", mv("도깨비불", "Will-O-Wisp")], ["리샘열매", mv("도깨비불", "Will-O-Wisp")], ["복슝열매", mv("맹독", "Toxic")],
  ["유루열매", mv("수면가루", "Sleep Powder")], ["시몬열매", mv("초음파", "Supersonic")], ["리샘열매", mv("초음파", "Supersonic")],
];
for (const [item, move] of STATUS) {
  add(`sb-${item}-${move[0]}`, M(GAR, CTL, [move]), ctl([SPL], IT(item)), [[0, 0]]);
  add(`sb-${item}-${move[0]}-ctl`, M(GAR, CTL, [move]), ctl(), [[0, 0]]);
}
// 4) HP 회복 열매 — 절반 이하가 되면 회복(자뭉열매 최대 HP 1/4, 오랭열매 10)
for (const [k, item] of [["sitrus", "자뭉열매"], ["oran", "오랭열매"]]) {
  add(`hb-${k}`, M(GAR, CTL, [EQ]), ctl([SPL], IT(item)), [[0, 0]], { dhp: 0.6 });
  add(`hb-${k}-ctl`, M(GAR, CTL, [EQ]), ctl(), [[0, 0]], { dhp: 0.6 });
  add(`hb-${k}-high`, M(GAR, CTL, [mv("하이퍼보이스", "Hyper Voice")]), ctl([SPL], IT(item)), [[0, 0]]);
}
module.exports = { S };
