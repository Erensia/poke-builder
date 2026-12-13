// E8-a ⑥ 개별 특성(부유·테일아머) 대조 장면 — Showdown·엔진 공통. 기술·포켓몬·특성·도구는 [한글, 영문] 짝이고 지문(타입·위력·명중·우선도)으로 짝을 자동 검증한다.
// mon: { sp:[ko,en], ab:[ko,en], item:[ko,en]|null, moves:[[ko,en],...] } / plan: 턴마다 [a 선택, d 선택] — 숫자 = 그 기술 번호(0부터), "s1" = 1번 자리로 교체
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const ROT = ["히트로토무", "Rotom-Heat"], HYD = ["삼삼드래", "Hydreigon"], SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], FARI = ["키키링", "Farigiraf"], WHIM = ["엘풍", "Whimsicott"], TALON = ["파이어로", "Talonflame"], SCIZ = ["핫삼", "Scizor"];
const LEV = ["부유", "Levitate"], THICK = ["두꺼운지방", "Thick Fat"], ARMOR = ["테일아머", "Armor Tail"], PRANK = ["짓궂은마음", "Prankster"], MOLD = ["틀깨기", "Mold Breaker"], SWARM = ["벌레의알림", "Swarm"], GALE = ["질풍날개", "Gale Wings"], ROUGH = ["까칠한피부", "Rough Skin"];
const SPL = ["잠꼬대", "Sleep Talk"]; // 방어측 무동작(잠들지 않으면 실패) — 둘 다 무효과
const mv = (ko, en) => [ko, en];
const EQ = mv("지진", "Earthquake"), GRAV = mv("중력", "Gravity"), SMACK = mv("떨어뜨리기", "Smack Down"), INGR = mv("뿌리박기", "Ingrain"), SPIKE = mv("압정뿌리기", "Spikes"), TSPK = mv("독압정", "Toxic Spikes"), SROCK = mv("스텔스록", "Stealth Rock"), WEB = mv("끈적끈적네트", "Sticky Web");
const SAND = mv("모래뿌리기", "Sand Attack"), TBOLT = mv("10만볼트", "Thunderbolt"), ELEC = mv("일렉트릭필드", "Electric Terrain"), GRASS = mv("그래스필드", "Grassy Terrain"), PSY = mv("사이코필드", "Psychic Terrain");
const EPOW = mv("대지의힘", "Earth Power"), MUD = mv("진흙뿌리기", "Mud-Slap"), BONE = mv("뼈다귀부메랑", "Bonemerang"), TRICK = mv("트릭", "Trick"), ARROWS = mv("천개의화살", "Thousand Arrows");
const MACH = mv("마하펀치", "Mach Punch"), QUICK = mv("전광석화", "Quick Attack"), TAUNT = mv("도발", "Taunt"), TAIL = mv("순풍", "Tailwind"), BRAVE = mv("브레이브버드", "Brave Bird"), FAKE = mv("속이기", "Fake Out"), BULLET = mv("불릿펀치", "Bullet Punch");
const PROT = mv("방어", "Protect"), SUB = mv("대타출동", "Substitute"), SLEEPTALK = mv("잠꼬대", "Sleep Talk"), SHADOW = mv("섀도볼", "Shadow Ball"), AQUAJET = mv("아쿠아제트", "Aqua Jet"), ICESHARD = mv("얼음뭉치", "Ice Shard");
const IRON = ["검은철구", "Iron Ball"], LEFT = ["먹다남은음식", "Leftovers"];

const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, THICK, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, THICK, [SPL])], plan, ...extra });

// ── 부유: 땅 기술 면역과 접지 해제
const lev = (moves = [SPL], item = null, sp = ROT) => M(sp, LEV, moves, item);
const gar = (moves, ab = ["까칠한피부", "Rough Skin"], item = null) => M(GAR, ab, moves, item);
add("lev-eq", gar([EQ]), lev(), [[0, 0]]);
add("lev-eq-ctl", gar([EQ]), M(ROT, ["정전기", "Static"], [SPL]), [[0, 0]]);
add("lev-eq-hyd", gar([EQ]), lev([SPL], null, HYD), [[0, 0]]);
add("lev-epow", gar([EPOW]), lev(), [[0, 0]]);
add("lev-mud", gar([MUD]), lev(), [[0, 0]]);
add("lev-eq-moldbreaker", gar([EQ], MOLD), lev(), [[0, 0]]);
add("lev-eq-gravity", gar([GRAV, EQ]), lev(), [[0, 0], [1, 0]]);
add("lev-eq-ironball", gar([EQ]), lev([SPL], IRON), [[0, 0]]);
add("lev-eq-smackdown", gar([SMACK, EQ]), lev(), [[0, 0], [1, 0]]);
add("lev-smackdown-itself", gar([SMACK]), lev(), [[0, 0]]);
add("lev-eq-ingrain", gar([EQ]), lev([INGR]), [[0, 0], [0, 0]]); // 뿌리박기(사용자 b) 뒤 지진: Showdown은 접지
// ── 부유: 설치물·필드
const hazA = (h) => M(GAR, ROUGH, [h]);
for (const [name, h] of [["spikes", SPIKE], ["toxic", TSPK], ["rock", SROCK], ["web", WEB]]) {
  add("lev-hazard-" + name, [hazA(h), M(SNOR, THICK, [SPL])], [M(SNOR, THICK, [SPL]), lev()], [[0, 0], [0, "s1"]]);
  add("ctl-hazard-" + name, [hazA(h), M(SNOR, THICK, [SPL])], [M(SNOR, THICK, [SPL]), M(ROT, ["정전기", "Static"], [SPL])], [[0, 0], [0, "s1"]]);
}
add("lev-hazard-spikes-gravity", [M(GAR, ROUGH, [GRAV, SPIKE]), M(SNOR, THICK, [SPL])], [M(SNOR, THICK, [SPL]), lev()], [[0, 0], [1, 0], [1, "s1"]]);
add("lev-elecfield-boost", [M(ROT, LEV, [ELEC, TBOLT]), M(SNOR, THICK, [SPL])], M(SNOR, THICK, [SPL]), [[0, 0], [1, 0]]);
add("ctl-elecfield-boost", [M(ROT, ["정전기", "Static"], [ELEC, TBOLT]), M(SNOR, THICK, [SPL])], M(SNOR, THICK, [SPL]), [[0, 0], [1, 0]]);
add("lev-psychic-field-prio", [M(SCIZ, SWARM, [PSY, MACH]), M(SNOR, THICK, [SPL])], lev(), [[0, 0], [1, 0]]);
add("ctl-psychic-field-prio", [M(SCIZ, SWARM, [PSY, MACH]), M(SNOR, THICK, [SPL])], M(ROT, ["정전기", "Static"], [SPL]), [[0, 0], [1, 0]]);
add("lev-grassy-heal", [M(GAR, ROUGH, [GRASS]), M(SNOR, THICK, [SPL])], lev([SPL], null), [[0, 0]], { dhalf: true });
// ── 테일아머: 상대의 우선도 +1 이상 기술이 자신을 겨냥하면 막는다
const arm = (moves = [SPL], item = null) => M(FARI, ARMOR, moves, item);
const sc = (moves, ab = SWARM) => M(SCIZ, ab, moves);
add("arm-mach", sc([MACH]), arm(), [[0, 0]]);
add("arm-mach-ctl", sc([MACH]), M(FARI, ["유연", "Limber"], [SPL]), [[0, 0]]);
add("arm-bullet", sc([BULLET]), arm(), [[0, 0]]);
add("arm-quick", M(SNOR, THICK, [QUICK]), arm(), [[0, 0]]);
add("arm-aquajet", M(SNOR, THICK, [AQUAJET]), arm(), [[0, 0]]);
add("arm-iceshard", M(SNOR, THICK, [ICESHARD]), arm(), [[0, 0]]);
add("arm-fakeout", M(SNOR, THICK, [FAKE]), arm(), [[0, 0]]);
add("arm-prankster-taunt", M(WHIM, PRANK, [TAUNT]), arm(), [[0, 0]]);
add("arm-prankster-tailwind", M(WHIM, PRANK, [TAIL]), arm(), [[0, 0]]);
add("arm-prankster-taunt-ctl", M(WHIM, PRANK, [TAUNT]), M(FARI, ["유연", "Limber"], [SPL]), [[0, 0]]);
add("arm-galewings", M(TALON, GALE, [BRAVE]), arm(), [[0, 0]]);
add("arm-moldbreaker-mach", sc([MACH], MOLD), arm(), [[0, 0]]);
add("arm-tackle-nonprio", M(SNOR, THICK, [mv("드래곤클로", "Dragon Claw")]), arm(), [[0, 0]]);
add("arm-galewings-nofull", Object.assign(M(TALON, GALE, [BRAVE]), { half: true }), arm(), [[0, 0]]);
add("arm-self-protect", M(FARI, ARMOR, [PROT]), arm(), [[0, 0]]); // 자기 대상 우선도 기술은 막지 않는다(사용자가 테일아머여도)
add("arm-user-sub", sc([SUB]), arm(), [[0, 0]]);
add("arm-sleeptalk-mach", Object.assign(sc([SLEEPTALK, MACH]), { asleep: true }), arm(), [[0, 0]]);
add("arm-prankster-sleeptalk-tackle", Object.assign(M(WHIM, PRANK, [SLEEPTALK, mv("드래곤클로", "Dragon Claw")]), { asleep: true }), arm(), [[0, 0]]);
// ── fix-66 사전 확인(E8-62·63 범위)
const CLAW = mv("드래곤클로", "Dragon Claw"), COPY = mv("흉내쟁이", "Copycat"), BALLOON = ["풍선", "Air Balloon"];
add("e63-prankster-copycat", M(WHIM, PRANK, [CLAW, COPY]), arm([QUICK]), [[0, 0], [1, 0]]);
add("e63-copycat-ctl", M(WHIM, ["엽록소", "Chlorophyll"], [CLAW, COPY]), arm([QUICK]), [[0, 0], [1, 0]]);
add("e63-prankster-sleeptalk-psyfield", Object.assign(M(WHIM, PRANK, [SLEEPTALK, CLAW]), { asleep: true }), M(SNOR, THICK, [SPL]), [[0, 0]], { terrain: ["사이코필드", "psychicterrain"] });
add("e63-sleeptalk-psyfield-ctl", Object.assign(M(WHIM, ["엽록소", "Chlorophyll"], [SLEEPTALK, CLAW]), { asleep: true }), M(SNOR, THICK, [SPL]), [[0, 0]], { terrain: ["사이코필드", "psychicterrain"] });
add("e63-prankster-sleeptalk-psyfield-air", Object.assign(M(WHIM, PRANK, [SLEEPTALK, CLAW]), { asleep: true }), M(ROT, LEV, [SPL]), [[0, 0]], { terrain: ["사이코필드", "psychicterrain"] });
add("e62-ingrain-balloon", gar([EQ]), M(SNOR, THICK, [INGR], BALLOON), [[0, 0], [0, 0]]);
add("e62-balloon-noingrain", gar([EQ]), M(SNOR, THICK, [SPL], BALLOON), [[0, 0]]);
add("e62-ingrain-flying", gar([EQ]), M(TALON, ["불꽃몸", "Flame Body"], [INGR]), [[0, 0], [0, 0]]);
add("e62-flying-noingrain", gar([EQ]), M(TALON, ["불꽃몸", "Flame Body"], [SPL]), [[0, 0]]);
add("e62-ingrain-hazard-web", [M(GAR, ROUGH, [WEB, EQ]), M(SNOR, THICK, [SPL])], M(SNOR, THICK, [INGR]), [[0, 0], [1, 0]]);
module.exports = { S };
