// E9 도구 실행 대조 1묶음 — 타입 강화 18종 + 피해 배율·속도·반응·시드·허브류. 도구 이름은 E9 대응표(e9map.json)에서 읽는다.
// 환경: E8TABLE=<E8-특성대응표.md>, E9MAP=<e9map.json>(e9map.cjs가 만든 한국어→Showdown 이름 표). 대조군은 도구 없음 또는 무동작 특성 먹보.
const fs = require("fs");
const table = fs.readFileSync(process.env.E8TABLE || "E8-특성대응표.md", "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("대응표에 없음 " + ko); return [ko, abId[ko]]; };
const itemMap = {}; for (const r of JSON.parse(fs.readFileSync(process.env.E9MAP || "e9map.json", "utf8"))) itemMap[r.ko] = r.sdName;
const IT = (ko) => { if (!itemMap[ko]) throw new Error("도구 대응표에 없음 " + ko); return [ko, itemMap[ko]]; };
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], HIPPO = ["하마돈", "Hippowdon"], PIKA = ["피카츄", "Pikachu"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), HYPER = mv("하이퍼보이스", "Hyper Voice"), PULSE = mv("용의파동", "Dragon Pulse"), SLAM = mv("누르기", "Body Slam");
const CTL = AB("먹보");
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, acc6: true, ...extra });
const ctl = (moves = [SPL], item = null) => M(SNOR, CTL, moves, item);
// 1) 타입 강화 18종: 보유(일치 기술) / 대조(도구 없음) / 불일치 기술(도구가 무영향이어야 함)
const TYPES = [
  ["실크스카프", HYPER], ["기적의씨", mv("씨폭탄", "Seed Bomb")], ["목탄", mv("화염방사", "Flamethrower")], ["신비의물방울", mv("파도타기", "Surf")],
  ["자석", mv("10만볼트", "Thunderbolt")], ["은빛가루", mv("시저크로스", "X-Scissor")], ["예리한부리", mv("회전부리", "Drill Peck")], ["딱딱한돌", mv("파워젬", "Power Gem")],
  ["독바늘", mv("베놈쇼크", "Venoshock")], ["부드러운모래", EQ], ["녹지않는얼음", mv("아이스스피너", "Ice Spinner")], ["검은띠", mv("깨트리기", "Brick Break")],
  ["휘어진스푼", mv("사이코커터", "Psycho Cut")], ["저주의부적", mv("섀도클로", "Shadow Claw")], ["용의이빨", PULSE], ["검은안경", mv("깜짝베기", "Night Slash")],
  ["금속코트", mv("불릿펀치", "Bullet Punch")], ["요정의깃털", mv("매지컬샤인", "Dazzling Gleam")],
];
for (const [item, move] of TYPES) {
  const ghost = item === "저주의부적";
  const atk = (it, m) => M(ghost ? SNOR : GAR, CTL, [m], it);
  const def = ghost ? M(GAR, CTL, [SPL]) : ctl();
  const off = item === "부드러운모래" || item === "실크스카프" ? mv("용의파동", "Dragon Pulse") : EQ;
  add(`ti-${item}`, atk(IT(item), move), def, [[0, 0]]);
  add(`ti-${item}-ctl`, atk(null, move), def, [[0, 0]]);
  add(`ti-${item}-off`, atk(IT(item), off), def, [[0, 0]]);
  add(`ti-${item}-off-ctl`, atk(null, off), def, [[0, 0]]);
}
// 2) 피해 배율 도구
const BRICK = mv("깨트리기", "Brick Break");
for (const [k, item, move] of [["lifeorb", "생명의구슬", EQ], ["muscle-phys", "힘의머리띠", EQ], ["muscle-spec", "힘의머리띠", PULSE], ["wise-spec", "박식안경", PULSE], ["wise-phys", "박식안경", EQ], ["belt-se", "달인의띠", BRICK], ["belt-nonse", "달인의띠", PULSE]]) {
  add(`dm-${k}`, M(GAR, CTL, [move], IT(item)), ctl(), [[0, 0]]);
  add(`dm-${k}-ctl`, M(GAR, CTL, [move], null), ctl(), [[0, 0]]);
}
const six = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
add("dm-metronome", M(GAR, CTL, [HYPER], IT("메트로놈")), ctl(), six);
add("dm-metronome-ctl", M(GAR, CTL, [HYPER], null), ctl(), six);
add("dm-normalgem", M(SNOR, CTL, [HYPER], IT("노말주얼")), ctl(), [[0, 0], [0, 0]]);
add("dm-normalgem-ctl", M(SNOR, CTL, [HYPER], null), ctl(), [[0, 0], [0, 0]]);
// 3) 속도 프로브(하마돈 HP 5%를 먼저 쓰러뜨리면 반격 aLost 0)
const hp = { dhp: 0.05 };
add("sp-scarf", M(SNOR, CTL, [EQ], IT("구애스카프")), M(HIPPO, CTL, [SLAM]), [[0, 0]], hp);
add("sp-scarf-ctl", M(SNOR, CTL, [EQ], null), M(HIPPO, CTL, [SLAM]), [[0, 0]], hp);
add("sp-ironball", M(GAR, CTL, [EQ], IT("검은철구")), M(HIPPO, CTL, [SLAM]), [[0, 0]], hp);
add("sp-ironball-ctl", M(GAR, CTL, [EQ], null), M(HIPPO, CTL, [SLAM]), [[0, 0]], hp);
// 4) 반응·회복·상태 도구
add("rh-shellbell", Object.assign(M(GAR, CTL, [EQ], IT("조개껍질방울")), { half: true }), ctl(), [[0, 0]]);
add("rh-shellbell-ctl", Object.assign(M(GAR, CTL, [EQ], null), { half: true }), ctl(), [[0, 0]]);
add("rh-rocky", M(GAR, CTL, [mv("드래곤클로", "Dragon Claw")]), ctl([SPL], IT("울퉁불퉁멧")), [[0, 0]]);
add("rh-rocky-ctl", M(GAR, CTL, [mv("드래곤클로", "Dragon Claw")]), ctl(), [[0, 0]]);
add("rh-bindband", M(SNOR, CTL, [mv("조이기", "Wrap"), SPL], IT("조임밴드")), ctl(), [[0, 0], [1, 0], [1, 0]]);
add("rh-bindband-ctl", M(SNOR, CTL, [mv("조이기", "Wrap"), SPL], null), ctl(), [[0, 0], [1, 0], [1, 0]]);
add("rh-sash", M(GAR, CTL, [EQ]), M(PIKA, CTL, [SPL], IT("기합의띠")), [[0, 0]]);
add("rh-sash-ctl", M(GAR, CTL, [EQ]), M(PIKA, CTL, [SPL], null), [[0, 0]]);
add("rh-whiteherb", M(SNOR, CTL, [SPL], IT("하양허브")), M(GAR, CTL, [mv("땅고르기", "Bulldoze")]), [[0, 0]]);
add("rh-whiteherb-ctl", M(SNOR, CTL, [SPL], null), M(GAR, CTL, [mv("땅고르기", "Bulldoze")]), [[0, 0]]);
add("rh-balloon", M(GAR, CTL, [EQ]), ctl([SPL], IT("풍선")), [[0, 0]]);
add("rh-balloon-ctl", M(GAR, CTL, [EQ]), ctl(), [[0, 0]]);
add("rh-shedshell", M(SNOR, CTL, [SPL], IT("아름다운허물")), [M(GAR, CTL, [mv("검은눈빛", "Mean Look")]), M(GAR, CTL, [SPL])], [[0, 0], ["s", 0]]);
add("rh-shedshell-ctl", M(SNOR, CTL, [SPL], null), [M(GAR, CTL, [mv("검은눈빛", "Mean Look")]), M(GAR, CTL, [SPL])], [[0, 0], ["s", 0]]);
// 5) 지형 시드: 지형이 깔리면 소모되어 방어 또는 특방 +1
for (const [k, item, terr] of [["electric", "일렉트릭시드", ["일렉트릭필드", "electricterrain"]], ["grassy", "그래스시드", ["그래스필드", "grassyterrain"]], ["psychic", "사이코시드", ["사이코필드", "psychicterrain"]]]) {
  add(`seed-${k}`, M(SNOR, CTL, [SPL], IT(item)), ctl(), [[0, 0]], { terrain: terr });
  add(`seed-${k}-ctl`, M(SNOR, CTL, [SPL], null), ctl(), [[0, 0]], { terrain: terr });
}
module.exports = { S };
