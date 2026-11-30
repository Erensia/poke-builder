// fix-66 검수 추가 장면(e8a6-scen 형식). Showdown(fix66-review-sd.cjs)·엔진(fix66-review-engine.mjs) 공통.
const M = (sp, ab, moves, item = null) => ({ sp, ab, moves, item });
const mv = (ko, en) => [ko, en];
const ROT = ["히트로토무", "Rotom-Heat"], SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], FARI = ["키키링", "Farigiraf"], WHIM = ["엘풍", "Whimsicott"], SCIZ = ["핫삼", "Scizor"], TSAR = ["달코퀸", "Tsareena"], UMB = ["블래키", "Umbreon"], LIEP = ["레파르다스", "Liepard"];
const LEV = ["부유", "Levitate"], THICK = ["두꺼운지방", "Thick Fat"], ARMOR = ["테일아머", "Armor Tail"], PRANK = ["짓궂은마음", "Prankster"], SWARM = ["벌레의알림", "Swarm"], ROUGH = ["까칠한피부", "Rough Skin"], QM = ["여왕의위엄", "Queenly Majesty"], LIMBER = ["유연", "Limber"], CHLORO = ["엽록소", "Chlorophyll"], SYNC = ["싱크로", "Synchronize"];
const SPL = mv("잠꼬대", "Sleep Talk"), EQ = mv("지진", "Earthquake"), INGR = mv("뿌리박기", "Ingrain"), PSY = mv("사이코필드", "Psychic Terrain"), MACH = mv("마하펀치", "Mach Punch"), ELEC = mv("일렉트릭필드", "Electric Terrain"), TBOLT = mv("10만볼트", "Thunderbolt"), GRASS = mv("그래스필드", "Grassy Terrain");
const CLAW = mv("드래곤클로", "Dragon Claw"), COPY = mv("흉내쟁이", "Copycat"), TAIL = mv("순풍", "Tailwind"), SUB = mv("대타출동", "Substitute"), TAUNT = mv("도발", "Taunt"), QUICK = mv("전광석화", "Quick Attack"), STOMP = mv("분함의발구르기", "Stomping Tantrum"), BALLOON = ["풍선", "Air Balloon"];
const S = [];
const add = (id, a, d, plan, extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, THICK, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, THICK, [SPL])], plan, ...extra });
const slp = (m) => Object.assign(m, { asleep: true });
// ── E8-62 시험 ⑤ ⑥
add("r-ingrain-psyfield-mach", M(SCIZ, SWARM, [PSY, MACH]), M(ROT, LEV, [INGR, SPL]), [[0, 0], [1, 1]]);
add("r-ingrain-elecfield-tbolt", M(ROT, LEV, [INGR, ELEC, TBOLT]), M(SNOR, THICK, [SPL]), [[0, 0], [1, 0], [2, 0]]);
add("r-noingrain-elecfield-tbolt", M(ROT, LEV, [SPL, ELEC, TBOLT]), M(SNOR, THICK, [SPL]), [[0, 0], [1, 0], [2, 0]]);
add("r-ingrain-grassy-heal", M(GAR, ROUGH, [GRASS, SPL]), M(ROT, LEV, [INGR, SPL]), [[1, 0], [0, 1], [1, 1]], { dhp: 0.5 });
add("r-noingrain-grassy-heal", M(GAR, ROUGH, [GRASS, SPL]), M(ROT, LEV, [SPL, SPL]), [[1, 0], [0, 1], [1, 1]], { dhp: 0.5 });
add("r-ingrain-switch-back", M(GAR, ROUGH, [EQ]), [M(ROT, LEV, [INGR, SPL]), M(SNOR, THICK, [SPL])], [[0, 0], [0, "s1"], [0, "s1"], [0, 1]]);
add("r-ingrain-balloon-item", M(GAR, ROUGH, [EQ]), M(SNOR, THICK, [INGR, SPL], BALLOON), [[0, 0], [0, 1], [0, 1]]);
// ── E8-63 시험 ⑦'⑧⑪⑫⑬
add("r-pst-claw-qm", slp(M(WHIM, PRANK, [SPL, CLAW])), M(TSAR, QM, [SPL]), [[0, 0]]);
add("r-pst-claw-qm-ctl", slp(M(WHIM, CHLORO, [SPL, CLAW])), M(TSAR, QM, [SPL]), [[0, 0]]);
add("r-pst-tailwind-arm", slp(M(WHIM, PRANK, [SPL, TAIL])), M(FARI, ARMOR, [SPL]), [[0, 0]]);
add("r-pst-sub-arm", slp(M(WHIM, PRANK, [SPL, SUB])), M(FARI, ARMOR, [SPL]), [[0, 0]]);
add("r-pst-taunt-arm", slp(M(WHIM, PRANK, [SPL, TAUNT])), M(FARI, ARMOR, [SPL]), [[0, 0]]);
add("r-pcopy-psyfield", M(WHIM, PRANK, [CLAW, COPY]), M(SNOR, THICK, [QUICK]), [[0, 0], [1, 0]], { terrain: ["사이코필드", "psychicterrain"] });
add("r-pcopy-qm", M(LIEP, PRANK, [CLAW, COPY]), M(TSAR, QM, [QUICK]), [[0, 0], [1, 0]]);
add("r-pst-claw-dark-psyfield", slp(M(WHIM, PRANK, [SPL, CLAW])), M(UMB, SYNC, [SPL]), [[0, 0]], { terrain: ["사이코필드", "psychicterrain"] });
add("r-pst-claw-dark-arm-like", slp(M(WHIM, PRANK, [SPL, CLAW])), M(UMB, SYNC, [SPL]), [[0, 0]]);
// ⑬: 1턴째 잠꼬대→드래곤클로(막힘 / 대조는 유연 키키링이라 맞음), 2턴째 깨서 분함의발구르기
add("r-stomp-after-block", Object.assign(M(WHIM, PRANK, [SPL, STOMP, CLAW]), { asleep: true, wake: 1 }), M(FARI, ARMOR, [SPL]), [[0, 0], [1, 0]]);
add("r-stomp-after-block-ctl", Object.assign(M(WHIM, PRANK, [SPL, STOMP, CLAW]), { asleep: true, wake: 1 }), M(FARI, LIMBER, [SPL]), [[0, 0], [1, 0]]);
module.exports = { S };
