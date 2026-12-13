// E10-a 실행 대조 — 공격 기술의 부가 효과(흡수·반동·고정 피해·일격필살·연속기·위력 변동). 기술 한영 이름은 E10 대응표로 찾는다(손 매핑 금지).
// 환경: E8TABLE(특성 대응표 — 기본 ../D3-검수자료/E8-특성대응표.md). 실행: node e10a2-sd.cjs <빌드> / e10a2-en.mjs, 비교는 e8a6-cmp.cjs.
const fs = require("fs"), path = require("path");
const table = fs.readFileSync(process.env.E8TABLE || path.join(__dirname, "../D3-검수자료/E8-특성대응표.md"), "utf8");
const abId = {}; for (const m of table.matchAll(/^\| ([^|\s]+) \| `([a-z]+)` \|/gm)) abId[m[1]] = m[2];
const AB = (ko) => { if (!abId[ko]) throw new Error("특성 대응표에 없음 " + ko); return [ko, abId[ko]]; };
const mapJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../D3-검수자료/E10-기술대응표.json"), "utf8"));
const enOf = Object.fromEntries(mapJson.map((r) => [r.ko, r.en]));
const MV = (ko) => { if (!enOf[ko]) throw new Error("기술 대응표에 없음 " + ko); return [ko, enOf[ko]]; };
const M = (sp, ab, moves, item = null, extra = {}) => ({ sp, ab, moves, item, ...extra });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], GENGAR = ["팬텀", "Gengar"], VAPOR = ["샤미드", "Vaporeon"], KING = ["대도각참", "Kingambit"];
const CTL = AB("먹보");
const SPL = MV("잠꼬대"), SLAM = MV("누르기");
const BIGROOT = ["큰뿌리", "Big Root"], WATERI = ["신비의물방울", "Mystic Water"];
const S = [];
// a/d: 첫 포켓몬 하나만 주면 벤치는 잠만보(잠꼬대)로 채운다
const add = (id, a, d, plan = [[0, 0]], extra = {}) => S.push({ id, a: Array.isArray(a) ? a : [a, M(SNOR, CTL, [SPL])], d: Array.isArray(d) ? d : [d, M(SNOR, CTL, [SPL])], plan, ...extra });
const ctl = (moves = [SPL], sp = SNOR, ab = CTL, item = null) => M(sp, ab, moves, item);
const half = (m) => ({ ...m, half: true });

// ── A. 흡수(L1): 공격자 HP 절반, 상대 만피. aLost가 음수면 회복
for (const k of ["기가드레인", "드레인펀치", "드레인키스", "원념의칼", "흡혈", "파라볼라차지", "우드혼", "휘적휘적포"])
  add("drain-" + k, half(M(GAR, CTL, [MV(k)])), ctl());
add("drain-bigroot", half(M(GAR, CTL, [MV("기가드레인")], BIGROOT)), ctl());
add("drain-bigroot-kiss", half(M(GAR, CTL, [MV("드레인키스")], BIGROOT)), ctl());
add("drain-ooze", half(M(GAR, CTL, [MV("기가드레인")])), ctl([SPL], SNOR, AB("해감액")));
add("drain-lowhp", half(M(GAR, CTL, [MV("기가드레인")])), ctl(), [[0, 0]], { dhp: 0.04 });
add("drain-sub", half(M(GAR, CTL, [SPL, MV("기가드레인")])), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]]);
add("strengthsap", half(M(GAR, CTL, [MV("힘흡수")])), ctl());
add("strengthsap-bigroot", half(M(GAR, CTL, [MV("힘흡수")], BIGROOT)), ctl());
add("strengthsap-ooze", half(M(GAR, CTL, [MV("힘흡수")])), ctl([SPL], SNOR, AB("해감액")));

// ── B. 반동·자해(L1)
for (const k of ["이판사판태클", "우드해머", "웨이브태클", "브레이브버드", "플레어드라이브", "양날박치기", "볼트태클", "와일드볼트", "파멸의빛"])
  add("recoil-" + k, M(GAR, CTL, [MV(k)]), ctl());
add("recoil-lowhp", M(GAR, CTL, [MV("이판사판태클")]), ctl(), [[0, 0]], { dhp: 0.04 });
add("recoil-sub", M(GAR, CTL, [SPL, MV("이판사판태클")]), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]]);
add("recoil-immune", M(GAR, CTL, [MV("이판사판태클")]), ctl([SPL], GENGAR));
add("steelbeam", M(GAR, CTL, [MV("철제광선")]), ctl());
add("crash-jumpkick", M(GAR, CTL, [MV("무릎차기")]), ctl([SPL], GENGAR));
add("crash-hijump", M(GAR, CTL, [MV("발꿈치찍기")]), ctl([SPL], GENGAR));
add("crash-supercell", M(GENGAR, CTL, [MV("썬더다이브")]), ctl([SPL], GAR));
add("crash-hit", M(GAR, CTL, [MV("무릎차기")]), ctl());

// ── C. 고정 피해·비율·일격필살
add("nightshade", M(GAR, CTL, [MV("나이트헤드")]), ctl([SPL], VAPOR));
add("nightshade-resisted", M(GAR, CTL, [MV("나이트헤드")]), ctl([SPL], KING));
add("nightshade-immune", M(GAR, CTL, [MV("나이트헤드")]), ctl());
add("seismictoss", M(GAR, CTL, [MV("지구던지기")]), ctl([SPL], KING));
add("seismictoss-immune", M(GAR, CTL, [MV("지구던지기")]), ctl([SPL], GENGAR));
add("finalgambit", half(M(GAR, CTL, [MV("목숨걸기")])), ctl());
add("finalgambit-full", M(GAR, CTL, [MV("목숨걸기")]), ctl());
add("superfang", M(GAR, CTL, [MV("분노의앞니")]), ctl());
add("superfang-half", M(GAR, CTL, [MV("분노의앞니")]), ctl(), [[0, 0]], { dhp: 0.5 });
add("superfang-1hp", M(GAR, CTL, [MV("분노의앞니")]), ctl(), [[0, 0]], { dhp: 0.005 });
add("superfang-immune", M(GAR, CTL, [MV("분노의앞니")]), ctl([SPL], GENGAR));
add("ohko-fissure", M(GAR, CTL, [MV("땅가르기")]), ctl(), [[0, 0]], { rnd: 0.05 });
add("ohko-horndrill", M(GAR, CTL, [MV("뿔드릴")]), ctl(), [[0, 0]], { rnd: 0.05 });
add("ohko-horndrill-ghost", M(GAR, CTL, [MV("뿔드릴")]), ctl([SPL], GENGAR));
add("ohko-guillotine", M(GAR, CTL, [MV("가위자르기")]), ctl(), [[0, 0]], { rnd: 0.05 });
add("ohko-sheercold", M(GAR, CTL, [MV("절대영도")]), ctl(), [[0, 0]], { rnd: 0.05 });
add("ohko-sub", M(GAR, CTL, [SPL, MV("땅가르기")]), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]], { rnd: 0.05 });

// ── D. 연속기(타수는 양쪽 최대로 맞춘다 — maxhits)
for (const k of ["스케일샷", "본러시", "더블어택", "더블윙", "트리플악셀", "씨기관총", "록블라스트", "스위프뺨치기", "고드름침", "물수리검", "드래곤애로", "바늘미사일", "찍찍베기", "트윈빔"])
  add("multi-" + k, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { maxhits: true });
add("multi-beatup", M(GAR, CTL, [MV("집단구타")]), ctl());
add("multi-sub-bonerush", M(GAR, CTL, [SPL, MV("본러시")]), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]], { maxhits: true });
add("multi-lowhp-bonerush", M(GAR, CTL, [MV("본러시")]), ctl(), [[0, 0]], { dhp: 0.05, maxhits: true });
add("multi-roughskin-bonerush", M(GAR, CTL, [MV("본러시")]), ctl([SPL], SNOR, AB("까칠한피부")), [[0, 0]], { maxhits: true });
add("multi-roughskin-single", M(GAR, CTL, [SLAM]), ctl([SPL], SNOR, AB("까칠한피부")));

// ── E. 위력 변동 — conditionalDoublePower 12종(조건 참/거짓 한 쌍씩)
add("cdp-avalanche-t", M(SNOR, CTL, [MV("눈사태")]), M(GAR, CTL, [SLAM]));
add("cdp-avalanche-f", M(SNOR, CTL, [MV("눈사태")]), M(GAR, CTL, [SPL]));
add("cdp-assurance-t", M(SNOR, CTL, [MV("승부굳히기")]), M(GAR, CTL, [MV("이판사판태클")]));
add("cdp-assurance-f", M(SNOR, CTL, [MV("승부굳히기")]), M(GAR, CTL, [SPL]));
add("cdp-payback-t", M(SNOR, CTL, [MV("보복")]), M(GAR, CTL, [SPL]));
add("cdp-payback-f", M(GAR, CTL, [MV("보복")]), ctl());
add("cdp-facade-burn", M(SNOR, CTL, [SPL, MV("객기")]), M(GAR, CTL, [MV("도깨비불"), SPL]), [[0, 0], [1, 1]]);
add("cdp-facade-none", M(SNOR, CTL, [SPL, MV("객기")]), M(GAR, CTL, [SPL, SPL]), [[0, 0], [1, 1]]);
add("cdp-facade-toxic", M(SNOR, CTL, [SPL, MV("객기")]), M(GAR, CTL, [MV("맹독"), SPL]), [[0, 0], [1, 1]]);
add("cdp-facade-par", M(SNOR, CTL, [SPL, MV("객기")]), M(GAR, CTL, [MV("전기자석파"), SPL]), [[0, 0], [1, 1]]);
add("cdp-acrobatics-noitem", M(GAR, CTL, [MV("애크러뱃")]), ctl());
add("cdp-acrobatics-item", M(GAR, CTL, [MV("애크러뱃")], WATERI), ctl());
add("cdp-stomp-t", M(GAR, CTL, [SPL, MV("분함의발구르기")]), ctl(), [[0, 0], [1, 0]]);
add("cdp-stomp-f", M(GAR, CTL, [SLAM, MV("분함의발구르기")]), ctl(), [[0, 0], [1, 0]]);
add("cdp-temperflare-t", M(GAR, CTL, [SPL, MV("열불내기")]), ctl(), [[0, 0], [1, 0]]);
add("cdp-temperflare-f", M(GAR, CTL, [SLAM, MV("열불내기")]), ctl(), [[0, 0], [1, 0]]);
add("cdp-lashout-t", M(SNOR, CTL, [MV("분풀이")]), M(GAR, CTL, [MV("싫은소리")]));
add("cdp-lashout-f", M(SNOR, CTL, [MV("분풀이")]), M(GAR, CTL, [SPL]));
add("cdp-hex-brn", M(GAR, CTL, [MV("병상첨병")]), ctl([SPL], VAPOR), [[0, 0]], { dstatus: ["burn", "brn"] });
add("cdp-hex-none", M(GAR, CTL, [MV("병상첨병")]), ctl([SPL], VAPOR));
add("cdp-infernalparade-par", M(GENGAR, CTL, [MV("백귀야행")]), ctl([SPL], VAPOR), [[0, 0]], { dstatus: ["paralysis", "par"] });
add("cdp-infernalparade-none", M(GENGAR, CTL, [MV("백귀야행")]), ctl([SPL], VAPOR));
add("cdp-venoshock-psn", M(GAR, CTL, [MV("베놈쇼크")]), ctl(), [[0, 0]], { dstatus: ["poison", "psn"] });
add("cdp-venoshock-tox", M(GAR, CTL, [MV("베놈쇼크")]), ctl(), [[0, 0]], { dstatus: ["badly-poisoned", "tox"] });
add("cdp-venoshock-brn", M(GAR, CTL, [MV("베놈쇼크")]), ctl(), [[0, 0]], { dstatus: ["burn", "brn"] });
add("cdp-venoshock-none", M(GAR, CTL, [MV("베놈쇼크")]), ctl());
add("cdp-barbbarrage-psn", M(GAR, CTL, [MV("독침천발")]), ctl(), [[0, 0]], { dstatus: ["poison", "psn"] });
add("cdp-barbbarrage-none", M(GAR, CTL, [MV("독침천발")]), ctl());

// ── F. 2차(1차 어긋남 후속·가변 위력)
add("strengthsap-low", M(GAR, CTL, [MV("힘흡수")]), ctl(), [[0, 0]], { ahp: 0.2 });
add("strengthsap-low-bigroot", M(GAR, CTL, [MV("힘흡수")], BIGROOT), ctl(), [[0, 0]], { ahp: 0.2 });
add("strengthsap-low-ooze", M(GAR, CTL, [MV("힘흡수")]), ctl([SPL], SNOR, AB("해감액")), [[0, 0]], { ahp: 0.5 });
add("strengthsap-low-ooze-bigroot", M(GAR, CTL, [MV("힘흡수")], BIGROOT), ctl([SPL], SNOR, AB("해감액")), [[0, 0]], { ahp: 0.5 });
add("drain-odd-bigroot", M(GAR, CTL, [MV("기가드레인")], BIGROOT), ctl(), [[0, 0]], { ahp: 0.3 });
add("recoil-odd-doubleedge", M(GAR, CTL, [MV("양날박치기")]), ctl(), [[0, 0]], { dhp: 0.04 });
add("recoil-odd-wildcharge", M(GAR, CTL, [MV("와일드볼트")]), ctl(), [[0, 0]], { dhp: 0.04 });
add("recoil-odd-lightofruin", M(GAR, CTL, [MV("파멸의빛")]), ctl(), [[0, 0]], { dhp: 0.2 });
add("steelbeam-even", M(VAPOR, CTL, [MV("철제광선")]), ctl());
add("cdp-barbbarrage-tox", M(GAR, CTL, [MV("독침천발")]), ctl(), [[0, 0]], { dstatus: ["badly-poisoned", "tox"] });
add("cdp-venoshock-tox2", M(GAR, CTL, [MV("베놈쇼크")]), ctl(), [[0, 0]], { dstatus: ["badly-poisoned", "tox"] });
// 연속기 × 대타(타수 많고 대타 HP가 작게)
add("multi-sub-doublekick", M(GAR, CTL, [SPL, MV("더블어택")]), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]], { maxhits: true });
add("multi-sub-tripleaxel", M(GAR, CTL, [SPL, MV("트리플악셀")]), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]], { maxhits: true });
add("multi-sub-scaleshot", M(GAR, CTL, [SPL, MV("스케일샷")]), M(SNOR, CTL, [MV("대타출동"), SPL]), [[0, 0], [1, 1]], { maxhits: true });
// 가변 위력
for (const k of ["해수스파우팅", "분화"]) { add("var-" + k + "-full", M(GAR, CTL, [MV(k)]), ctl()); add("var-" + k + "-half", M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: 0.5 }); }
for (const k of ["히트스탬프", "헤비봄버"]) { add("var-" + k + "-heavy", M(GAR, CTL, [MV(k)]), ctl()); add("var-" + k + "-light", M(GAR, CTL, [MV(k)]), ctl([SPL], GENGAR)); add("var-" + k + "-self-heavy", M(SNOR, CTL, [MV(k)]), ctl([SPL], VAPOR)); }
for (const k of ["안다리걸기", "풀묶기"]) { add("var-" + k + "-heavy", M(GAR, CTL, [MV(k)]), ctl()); add("var-" + k + "-light", M(GAR, CTL, [MV(k)]), ctl([SPL], GENGAR)); }
add("var-하드프레스-full", M(GAR, CTL, [MV("하드프레스")]), ctl());
add("var-하드프레스-half", M(GAR, CTL, [MV("하드프레스")]), ctl(), [[0, 0]], { dhp: 0.5 });
add("var-하드프레스-low", M(GAR, CTL, [MV("하드프레스")]), ctl(), [[0, 0]], { dhp: 0.1 });
for (const k of ["기사회생", "바둥바둥"]) for (const h of [1, 0.7, 0.35, 0.1]) add("var-" + k + "-" + h, M(GAR, CTL, [MV(k)]), ctl(), [[0, 0]], { ahp: h === 1 ? undefined : h });
add("var-자이로볼-slow", M(SNOR, CTL, [MV("자이로볼")]), M(GAR, CTL, [SPL]));
add("var-자이로볼-fast", M(GAR, CTL, [MV("자이로볼")]), ctl());
add("var-일렉트릭볼-fast", M(GAR, CTL, [MV("일렉트릭볼")]), ctl());
add("var-일렉트릭볼-slow", M(SNOR, CTL, [MV("일렉트릭볼")]), M(GAR, CTL, [SPL]));
add("var-분노의주먹-0", M(GAR, CTL, [MV("분노의주먹")]), ctl([SPL], VAPOR));
add("var-분노의주먹-1", M(GAR, CTL, [SPL, MV("분노의주먹")]), M(VAPOR, CTL, [SLAM, SPL]), [[0, 0], [1, 1]]);
add("var-분노의주먹-sub", M(GAR, CTL, [MV("대타출동"), MV("분노의주먹")]), M(VAPOR, CTL, [SLAM, SPL]), [[0, 0], [1, 1]]);
add("var-어시스트파워-0", M(GAR, CTL, [MV("어시스트파워")]), ctl());
add("var-어시스트파워-5", M(GAR, CTL, [MV("배수의진"), MV("어시스트파워")]), ctl(), [[0, 0], [1, 0]]);
add("var-기어오르기-5", M(GAR, CTL, [MV("배수의진"), MV("기어오르기")]), ctl(), [[0, 0], [1, 0]]);
add("var-와이드포스-psy", M(GENGAR, CTL, [MV("와이드포스")]), ctl(), [[0, 0]], { terrain: ["사이코필드", "psychicterrain"] });
add("var-와이드포스-none", M(GENGAR, CTL, [MV("와이드포스")]), ctl());
add("var-라이징볼트-elec", M(GAR, CTL, [MV("라이징볼트")]), ctl(), [[0, 0]], { terrain: ["일렉트릭필드", "electricterrain"] });
add("var-라이징볼트-none", M(GAR, CTL, [MV("라이징볼트")]), ctl());
add("var-G의힘-gravity", M(GAR, CTL, [MV("중력"), MV("G의힘")]), ctl(), [[0, 0], [1, 0]]);
add("var-G의힘-none", M(GAR, CTL, [SPL, MV("G의힘")]), ctl(), [[0, 0], [1, 0]]);
add("var-사이코쇼크", M(GENGAR, CTL, [MV("사이코쇼크")]), ctl());
add("var-성스러운칼-boosted", M(GAR, CTL, [SPL, MV("성스러운칼")]), M(SNOR, CTL, [MV("철벽"), SPL]), [[0, 0], [1, 1]]);
add("var-성스러운칼-plain", M(GAR, CTL, [SPL, MV("성스러운칼")]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 1]]);
add("var-DD래리어트-boosted", M(GAR, CTL, [SPL, MV("DD래리어트")]), M(SNOR, CTL, [MV("철벽"), SPL]), [[0, 0], [1, 1]]);
for (const k of ["드래곤다이브", "누르기", "썬더다이브", "플라잉프레스"]) { add("var-minimize-" + k, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [MV("작아지기"), SPL]), [[0, 0], [1, 1]]); add("var-nominimize-" + k, M(GAR, CTL, [SPL, MV(k)]), M(SNOR, CTL, [SPL, SPL]), [[0, 0], [1, 1]]); }
add("var-탁쳐서떨구기-item", M(GAR, CTL, [MV("탁쳐서떨구기")]), ctl([SPL], SNOR, CTL, WATERI));
add("var-탁쳐서떨구기-none", M(GAR, CTL, [MV("탁쳐서떨구기")]), ctl());
add("var-minimize-히트스탬프", M(GAR, CTL, [SPL, MV("히트스탬프")]), M(SNOR, CTL, [MV("작아지기"), SPL]), [[0, 0], [1, 1]]);
add("var-minimize-헤비봄버", M(GAR, CTL, [SPL, MV("헤비봄버")]), M(SNOR, CTL, [MV("작아지기"), SPL]), [[0, 0], [1, 1]]);
add("var-분노의주먹-immune", M(GAR, CTL, [SPL, MV("분노의주먹")]), M(VAPOR, CTL, [MV("10만볼트"), SPL]), [[0, 0], [1, 1]]);
add("var-분노의주먹-multihit", M(GAR, CTL, [SPL, MV("분노의주먹")]), M(VAPOR, CTL, [MV("더블어택"), SPL]), [[0, 0], [1, 1]], { maxhits: true });
add("var-분노의주먹-fixed", M(GAR, CTL, [SPL, MV("분노의주먹")]), M(VAPOR, CTL, [MV("나이트헤드"), SPL]), [[0, 0], [1, 1]]);
module.exports = { S };
