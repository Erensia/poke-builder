// fix-116 검수 장면 — node cmp.mjs <SD 빌드> <저장소> fix116-review-scenes.mjs [id]
const P = (ko, en) => [ko, en];
const LAX = P("잠만보", "Snorlax"), DIT = P("메타몽", "Ditto"), GYA = P("갸라도스", "Gyarados"), STU = P("가라르메더", "Stunfisk-Galar");
const PEL = P("펠리퍼", "Pelipper"), PIN = P("찌르성게", "Pincurchin"), ZOR = P("조로아크", "Zoroark");
const FAT = P("두꺼운지방", "Thick Fat"), IMP = P("괴짜", "Imposter"), INT = P("위협", "Intimidate"), MIM = P("의태", "Mimicry");
const DRZ = P("잔비", "Drizzle"), ESU = P("일렉트릭메이커", "Electric Surge"), ILL = P("일루전", "Illusion");
const SCARF = P("구애스카프", "Choice Scarf");
const M = { 칼춤: P("칼춤", "Swords Dance"), 필드: P("일렉트릭필드", "Electric Terrain"), 파도: P("파도타기", "Surf"), 대지: P("대지의힘", "Earth Power"),
  볼트: P("10만볼트", "Thunderbolt"), 물붓기: P("물붓기", "Soak"), 미러: P("미러타입", "Reflect Type"), 롤러: P("아이언롤러", "Steel Roller") };
const mon = (s, a, moves, item) => ({ s, a, moves, ...(item ? { item } : {}) });
const filler = mon(LAX, FAT, [M.칼춤]);
const terrain = (dur) => ({
  sd: (b) => { b.field.setTerrain("electricterrain", b.p1.active[0]); b.field.terrainState.duration = dur; },
  en: (st, E) => { st.field = "일렉트릭필드"; st.fieldTurnsRemaining = dur; E.state.refreshMimicryTypes ? E.state.refreshMimicryTypes(st, []) : E.state.applyMimicryForm(st.a, st.field); },
});
export default [
  // ── S34 ──
  { id: "A1 시작 괴짜(느림) vs 위협 갸라도스", a: [mon(DIT, IMP, [M.칼춤]), filler], b: [mon(GYA, INT, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "A2 시작 괴짜(스카프·빠름) vs 위협 갸라도스", a: [mon(DIT, IMP, [M.칼춤], SCARF), filler], b: [mon(GYA, INT, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "A3 시작 괴짜 vs 잔비 펠리퍼", a: [mon(DIT, IMP, [M.칼춤], SCARF), filler], b: [mon(PEL, DRZ, [M.칼춤]), filler], turns: [["m1", "m1"]] },
  { id: "A4 교체 등장 괴짜 vs 위협 갸라도스", a: [filler, mon(DIT, IMP, [M.칼춤])], b: [mon(GYA, INT, [M.칼춤]), filler], turns: [["s2", "m1"]] },
  { id: "A5 시작 괴짜 vs 의태 가라르메더(필드 없음) — 10만볼트", a: [mon(DIT, IMP, [M.볼트]), filler], b: [mon(STU, MIM, [M.볼트]), filler], turns: [["m1", "m1"]] },
  { id: "A6 시작 괴짜 vs 의태 가라르메더 → 메타몽이 일렉트릭필드, 뒤이어 10만볼트", a: [mon(DIT, IMP, [M.필드, M.볼트]), filler], b: [mon(STU, MIM, [M.필드, M.볼트]), filler], turns: [["m1", "m2"]] },
  { id: "A6b A6을 메타몽 스카프로(순서 고정)", a: [mon(DIT, IMP, [M.필드, M.볼트], SCARF), filler], b: [mon(STU, MIM, [M.필드, M.볼트]), filler], turns: [["m1", "m2"]] },
  { id: "A7 시작 괴짜 vs 일루전 조로아크", a: [mon(DIT, IMP, [M.칼춤]), filler], b: [mon(ZOR, ILL, [M.칼춤]), mon(GYA, INT, [M.칼춤])], turns: [["m1", "m1"]] },
  // ── S35 ──
  { id: "B1 설계 장면(가라르메더가 필드, 잠만보 파도타기)", a: [mon(STU, MIM, [M.필드]), filler], b: [mon(LAX, FAT, [M.파도]), filler], turns: [["m1", "m1"]] },
  { id: "B2 상대(스카프)가 필드 → 가라르메더 대지의힘(자속)", a: [mon(STU, MIM, [M.대지]), filler], b: [mon(LAX, FAT, [M.필드], SCARF), filler], turns: [["m1", "m1"]] },
  { id: "B3 상대가 일렉트릭메이커로 교체 등장 → 가라르메더 대지의힘", a: [mon(STU, MIM, [M.대지]), filler], b: [filler, mon(PIN, ESU, [M.칼춤])], turns: [["m1", "s2"]] },
  { id: "B3b 상대 유턴 → 일렉트릭메이커 등장 → 가라르메더 대지의힘", a: [mon(STU, MIM, [M.대지]), filler], b: [mon(LAX, FAT, [P("유턴", "U-turn")], SCARF), mon(PIN, ESU, [M.칼춤])], turns: [["m1", "m1"]] },
  { id: "B4 필드 중 가라르메더가 아이언롤러로 제거 → 잠만보 파도타기", ...terrain(5), a: [mon(STU, MIM, [M.롤러]), filler], b: [mon(LAX, FAT, [M.파도]), filler], turns: [["m1", "m1"]] },
  { id: "B5 필드 만료 턴(남은 1) → 다음 턴 파도타기", ...terrain(1), a: [mon(STU, MIM, [M.칼춤]), filler], b: [mon(LAX, FAT, [M.칼춤, M.파도]), filler], turns: [["m1", "m1"], ["m1", "m2"]] },
  { id: "B6 필드 없음, 물붓기 → 다음 턴 10만볼트", a: [mon(STU, MIM, [M.칼춤]), filler], b: [mon(LAX, FAT, [M.물붓기, M.볼트]), filler], turns: [["m1", "m1"], ["m1", "m2"]] },
  { id: "B7 필드 중 물붓기 → 다음 턴 10만볼트", ...terrain(5), a: [mon(STU, MIM, [M.칼춤]), filler], b: [mon(LAX, FAT, [M.물붓기, M.볼트]), filler], turns: [["m1", "m1"], ["m1", "m2"]] },
  { id: "B8 필드 없음, 가라르메더 미러타입(잠만보) → 다음 턴 대지의힘", a: [mon(STU, MIM, [M.미러, M.대지]), filler], b: [mon(LAX, FAT, [M.칼춤]), filler], turns: [["m1", "m1"], ["m2", "m1"]] },
  { id: "B9 필드 없는 장면 불변(파도타기)", a: [mon(STU, MIM, [M.칼춤]), filler], b: [mon(LAX, FAT, [M.파도]), filler], turns: [["m1", "m1"]] },
];
