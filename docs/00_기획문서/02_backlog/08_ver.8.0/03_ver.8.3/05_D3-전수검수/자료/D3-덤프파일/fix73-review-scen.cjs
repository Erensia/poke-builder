// fix-73 검수 장면 — 선파워 턴 종료 손실. 명령: 숫자 = 기술 번호, {m, mega} = 메가진화하며 기술, "s" = 2번째로 교체
const M = (sp, ab, moves, item = null, extra = {}) => ({ sp, ab, moves, item, ...extra });
const SNOR = ["잠만보", "Snorlax"], ZARD = ["리자몽", "Charizard"], HOUN = ["헬가", "Houndoom"], HELIO = ["일레도리자드", "Heliolisk"];
const SP = ["선파워", "Solar Power"], CTL = ["먹보", "Gluttony"], C9 = ["날씨부정", "Cloud Nine"];
const SPL = ["잠꼬대", "Sleep Talk"], SWD = ["칼춤", "Swords Dance"], GASTRO = ["위액", "Gastro Acid"], SWAP = ["스킬스왑", "Skill Swap"];
const SUNNY = ["쾌청", "Sunny Day"], WISP = ["도깨비불", "Will-O-Wisp"], FLAME = ["화염방사", "Flamethrower"];
const ctl = (moves = [SPL]) => M(SNOR, CTL, moves);
const S = [];
const add = (id, a, d, plan, x = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, ctl()], d: Array.isArray(d) ? d : [d, ctl()], plan, ...x });
const SUN = { sun: true };
// ⑥ HP가 1/8 이하: 현재 HP까지만 깎이고 기절
add("lowhp-faint", M(SNOR, SP, [SWD]), ctl(), [[0, 0]], { ...SUN, aHp: 20 });
add("lowhp-exact", M(SNOR, SP, [SWD]), ctl(), [[0, 0]], { ...SUN, aHp: 29 });
// 턴 종료 순서: 날씨(order 1) → 화상(order 10). 30 → 1 → 화상 14로 기절 / 20 → 날씨로 기절, 화상 없음
add("order-burn-30", M(SNOR, SP, [SWD]), ctl([WISP]), [[0, 0]], { ...SUN, aHp: 30 });
add("order-burn-20", M(SNOR, SP, [SWD]), ctl([WISP]), [[0, 0]], { ...SUN, aHp: 20 });
add("order-burn-ctl", M(SNOR, CTL, [SWD]), ctl([WISP]), [[0, 0]], { ...SUN, aHp: 30 });
// 특성 억제·교체
add("gastroacid", M(SNOR, SP, [SWD]), ctl([GASTRO]), [[0, 0], [0, 0]], SUN);
add("skillswap", M(SNOR, SP, [SWD]), ctl([SWAP, SPL]), [[0, 0], [0, 1]], SUN);
add("switchin-turn", [ctl([SWD]), M(SNOR, SP, [SWD])], ctl(), [["s", 0], [0, 0]], SUN);
add("cloudnine-switchin", M(SNOR, SP, [SWD]), [ctl(), M(SNOR, C9, [SPL])], [[0, 0], [0, "s"], [0, 0]], SUN);
// 쾌청을 그 턴에 쓴다(날씨 없음 → 쾌청)
add("sunnyday-self", M(SNOR, SP, [SUNNY, SWD]), ctl(), [[0, 0], [1, 0]]);
// 메가진화(쾌청 미리 깔림)
add("zard-sp-nomega", M(ZARD, SP, [SWD], ["리자몽나이트Y", "Charizardite Y"]), ctl(), [[0, 0]], SUN);
add("zard-sp-megaY", M(ZARD, SP, [SWD], ["리자몽나이트Y", "Charizardite Y"]), ctl(), [[{ m: 0, mega: true }, 0]], SUN);
add("zard-sp-megaX", M(ZARD, SP, [SWD], ["리자몽나이트X", "Charizardite X"]), ctl(), [[{ m: 0, mega: true }, 0]], SUN);
add("houndoom-mega", M(HOUN, ["긴장감", "Unnerve"], [SWD], ["헬가나이트", "Houndoominite"]), ctl(), [[{ m: 0, mega: true }, 0], [0, 0]], SUN);
add("houndoom-nomega", M(HOUN, ["긴장감", "Unnerve"], [SWD], ["헬가나이트", "Houndoominite"]), ctl(), [[0, 0]], SUN);
// 메가리자몽Y(가뭄)가 메가진화하는 턴: 상대 선파워가 잃는가
add("foe-megaY-sun", M(ZARD, ["맹화", "Blaze"], [SWD], ["리자몽나이트Y", "Charizardite Y"]), M(SNOR, SP, [SPL]), [[{ m: 0, mega: true }, 0]]);
// 일레도리자드 선파워, 특수 기술 피해(불변 대조)
add("helio-sp", M(HELIO, SP, [FLAME]), ctl(), [[0, 0]], SUN);
add("helio-ctl", M(HELIO, CTL, [FLAME]), ctl(), [[0, 0]], SUN);
module.exports = { S };
