// 8.5 N4 검수 장면 — Showdown(bbd68c4f) vs 엔진. node n4-review-scenes.mjs <SD 빌드 절대경로> <저장소 절대경로>   (ONLY=앞글자 LOG=1 HERB=A: 흉내허브를 스냅샷(설계 A안)으로)
// 장면 = [이름, A팀, B팀, 턴별 [a, b] (기술 번호 0~ 또는 "s1"=1번 자리로 교체), 옵션]. 턴마다 양쪽 활성의 [HP, 랭크 7종, 특성, 스피드, 상태이상, 도구]를 비교한다.
// 난수: 명중·비급소·데미지 최대, 부가효과 불발(sec이면 발동).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [SDDIR, ROOT] = process.argv.slice(2);
if (process.env.HERB) globalThis.HERB = process.env.HERB;
const { Battle, Dex } = createRequire(import.meta.url)(SDDIR + "/dist/sim");
const N = (o) => (k) => { if (!(k in o)) throw Error("표에 없음 " + k); return o[k]; };
const SP = N({ 잠만보: "Snorlax", 갸라도스: "Gyarados", 한카리아스: "Garchomp", 클레스퍼트라: "Espathra", 마릴리: "Azumarill", 가디안: "Gardevoir", 프테라: "Aerodactyl", 이상해꽃: "Venusaur", 팬텀: "Gengar", 폴리곤Z: "Porygon-Z", 메타몽: "Ditto", 블래키: "Umbreon", 코터스: "Torkoal", 루카리오: "Lucario", 메타그로스: "Metagross", 마기라스: "Tyranitar", 님피아: "Sylveon", 왕큰부리: "Toucannon", 싸리용: "Tatsugiri", 따라큐: "Mimikyu" });
const AB = N({ 먹보: "Gluttony", 위협: "Intimidate", 오기: "Defiant", 승기: "Competitive", 주눅: "Rattled", 심술꾸러기: "Contrary", 정신력: "Inner Focus", 괴력집게: "Hyper Cutter", 클리어바디: "Clear Body", 미러아머: "Mirror Armor", 파수견: "Guard Dog", 편승: "Opportunist", 서투름: "Klutz", 천하장사: "Huge Power", 근성: "Guts", 수의베일: "Water Veil", 부식: "Corrosion", 싱크로: "Synchronize", 플라워베일: "Flower Veil", 리프가드: "Leaf Guard", 매직가드: "Magic Guard", 스킬링크: "Skill Link", 다운로드: "Download", 부자유친: "Parental Bond", 탈: "Disguise", 지구력: "Stamina", 깨어진갑옷: "Weak Armor", 가속: "Speed Boost", 변덕쟁이: "Moody", 분노의경혈: "Anger Point", 자기과신: "Moxie", 곡예: "Unburden", 틀깨기: "Mold Breaker", 미끈미끈: "Gooey", 특상: "Special Order", 매직미러: "Magic Bounce", 트레이스: "Trace", 모래날림: "Sand Stream", 멀티스케일: "Multiscale", 면역: "Immunity", 괴짜: "Imposter" });
const MV = N({ 누르기: "Body Slam", 바디프레스: "Body Press", 속임수: "Foul Play", 파도타기: "Surf", 사이코쇼크: "Psyshock", 사이코키네시스: "Psychic", 칼춤: "Swords Dance", 나쁜음모: "Nasty Plot", 용의춤: "Dragon Dance", 껍질깨기: "Shell Smash", 철벽: "Iron Defense", 배북: "Belly Drum", 대타출동: "Substitute", 원더룸: "Wonder Room", 매직룸: "Magic Room", 미스트필드: "Misty Terrain", 신비의부적: "Safeguard", 잠꼬대: "Sleep Talk", 잠자기: "Rest", 흉내쟁이: "Copycat", 트릭: "Trick", 내던지기: "Fling", 탁쳐서떨구기: "Knock Off", 흑안개: "Haze", 클리어스모그: "Clear Smog", 자기암시: "Psych Up", 파워스왑: "Power Swap", 가드스왑: "Guard Swap", 뒤집어엎기: "Topsy-Turvy", 배턴터치: "Baton Pass", 변신: "Transform", 니트로차지: "Flame Charge", 문포스: "Moonblast", 부르짖기: "Noble Roar", 겁나는얼굴: "Scary Face", 작아지기: "Minimize", 지구던지기: "Seismic Toss", 나이트헤드: "Night Shade", 섀도볼: "Shadow Ball", 카운터: "Counter", 미러코트: "Mirror Coat", 메탈버스트: "Metal Burst", 목숨걸기: "Final Gambit", 앙갚음: "Comeuppance", 죽기살기: "Endeavor", 인파이트: "Close Combat", 지진: "Earthquake", 스톤에지: "Stone Edge", 씨기관총: "Bullet Seed", 록블라스트: "Rock Blast", 드래곤테일: "Dragon Tail", 유턴: "U-turn", 미래예지: "Future Sight", 악의파동: "Dark Pulse", 화염방사: "Flamethrower", 솔라빔: "Solar Beam", 쾌청: "Sunny Day", 앙코르: "Encore", 도발: "Taunt", 객기: "Facade", 방어: "Protect", 하품: "Yawn", 발버둥: "Struggle", 버티기: "Endure", 전자부유: "Magnet Rise", 탐내기: "Covet", 스킬스왑: "Skill Swap", 울부짖기: "Howl" });
const IT = { 구애머리띠: "Choice Band", 구애안경: "Choice Specs", 구애스카프: "Choice Scarf", 돌격조끼: "Assault Vest", 약점보험: "Weakness Policy", 흉내허브: "Mirror Herb", 주눅구슬: "Adrenaline Orb", 맹독구슬: "Toxic Orb", 화염구슬: "Flame Orb", 하양허브: "White Herb", 레드카드: "Red Card", 싸리용나이트: "Tatsugirinite" };
const P = (sp, ab, mv, it) => ({ sp, ab, mv, it }), S = [];
const add = (n, a, b, plan, p = {}) => S.push([n, [a].flat(), [b].flat(), plan, p]);
const Z = (mv = ["철벽"], it, ab = "먹보") => P("잠만보", ab, mv, it), R = (n, x) => Array(n).fill(x);
const O = [[0, 0]];
// A 구애머리띠·안경
for (const m of ["누르기", "바디프레스", "속임수", "파도타기", "사이코쇼크"]) for (const it of ["구애머리띠", "구애안경"]) add(`A1 ${it} ${m}`, Z([m], it), Z(), O);
add("A2 구애머리띠 바디프레스 + 철벽 뒤", [Z(["철벽", "바디프레스"])], Z(), [[0, 0], [1, 0]]);
add("A3 구애머리띠 + 천하장사", Z(["누르기"], "구애머리띠", "천하장사"), Z(), O); add("A4 서투름 구애머리띠", Z(["누르기", "칼춤"], "구애머리띠", "서투름"), Z(), [[0, 0], [1, 0]]);
add("A5 매직룸 구애머리띠", Z(["누르기", "매직룸"], "구애머리띠"), Z(["매직룸", "철벽"]), [[0, 0], [0, 1]]);
add("A6 구애머리띠 내던지기", Z(["내던지기"], "구애머리띠"), Z(), O); add("A6 돌격조끼 내던지기", Z(["내던지기"], "돌격조끼"), Z(), O);
add("A7 교체하면 풀림", [Z(["누르기", "파도타기"], "구애머리띠"), Z()], Z(), [[0, 0], ["s1", 0], ["s0", 0], [1, 0]]);
add("A8 트릭으로 구애머리띠 넘김", Z(["트릭", "누르기"], "구애머리띠"), Z(["누르기"]), [[0, 0], [1, 0]]);
add("A9 구애안경 미래예지", Z(["미래예지"], "구애안경"), Z(), R(3, [0, 0])); add("A10 미래예지 뒤 교체", [Z(["미래예지"], "구애안경"), Z()], Z(), [[0, 0], ["s1", 0], [0, 0]]);
add("A11 구애머리띠 흉내쟁이 → 솔라빔", Z(["흉내쟁이"], "구애안경"), P("이상해꽃", "먹보", ["솔라빔"]), R(3, [0, 0]));
// B 돌격조끼
for (const m of ["파도타기", "누르기", "사이코쇼크", "사이코키네시스"]) add(`B1 ${m}`, Z([m]), P("잠만보", "먹보", ["누르기"], "돌격조끼"), O);
for (const m of ["파도타기", "사이코쇼크", "누르기"]) add(`B2 원더룸 ${m}`, P("프테라", "먹보", ["원더룸", m]), P("마릴리", "먹보", ["누르기"], "돌격조끼"), [[0, 0], [1, 0]]);
add("B3 모래바람 바위 특방", P("폴리곤Z", "먹보", ["파도타기"]), P("마기라스", "모래날림", ["누르기"], "돌격조끼"), O);
add("B4 잠꼬대로 부른 변화기", Z(["누르기"]), P("잠만보", "먹보", ["흉내쟁이", "누르기"]), O); add("B5 서투름", Z(["파도타기"]), P("잠만보", "서투름", ["칼춤"], "돌격조끼"), O);
add("B6 매직룸", P("프테라", "먹보", ["매직룸", "파도타기"]), P("잠만보", "먹보", ["누르기", "칼춤"], "돌격조끼"), [[0, 0], [1, 1]]);
add("B7 미래예지", Z(["미래예지", "철벽"]), P("잠만보", "먹보", ["누르기"], "돌격조끼"), [[0, 0], [1, 0], [1, 0]]);
// C 약점보험
const W = (mv = ["누르기"], ab = "먹보") => P("마기라스", ab, mv, "약점보험"), WS = (mv = ["누르기"]) => P("잠만보", "먹보", mv, "약점보험");
add("C1 굉장", Z(["지진"]), W(), O); add("C1 보통", Z(["지진"]), WS(), O); add("C1 반감", Z(["화염방사"]), W(), O);
for (const m of ["지구던지기", "목숨걸기"]) add(`C2 ${m}`, Z([m]), W(), O); add("C2 나이트헤드", Z(["나이트헤드"]), P("팬텀", "먹보", ["누르기"], "약점보험"), O);
add("C2 카운터", Z(["카운터"]), W(["누르기"]), O); add("C2 앙갚음", Z(["앙갚음"]), P("클레스퍼트라", "먹보", ["사이코키네시스"], "약점보험"), O); add("C2 메탈버스트", Z(["메탈버스트"]), P("님피아", "먹보", ["문포스"], "약점보험"), O);
add("C3 대타", P("프테라", "먹보", ["철벽", "지진"]), W(["대타출동", "누르기"]), [[0, 0], [1, 1]]); add("C3 대타 깨고 본체(다단)", P("왕큰부리", "스킬링크", ["씨기관총"]), W(), O, { sub: 5 });
add("C4 쓰러짐", Z(["인파이트"]), [W(), Z()], O, { dF: 0.1 }); add("C5 다단", P("왕큰부리", "스킬링크", ["씨기관총"]), W(), O); add("C6 심술꾸러기", Z(["지진"]), W(["누르기"], "심술꾸러기"), O);
add("C7 이미 +6", P("잠만보", "먹보", ["철벽", "지진"]), P("마기라스", "먹보", ["칼춤", "나쁜음모", "누르기"], "약점보험"), [[0, 0], [0, 0], [0, 0], [0, 1], [0, 1], [0, 1], [1, 2]]);
add("C8 서투름", Z(["지진"]), W(["누르기"], "서투름"), O); add("C9 미래예지", Z(["미래예지", "철벽"]), P("루카리오", "먹보", ["칼춤"], "약점보험"), [[0, 0], [1, 0], [1, 0]]);
add("C10 탁쳐서떨구기", Z(["탁쳐서떨구기"]), P("팬텀", "먹보", ["누르기"], "약점보험"), O); add("C10 탐내기", Z(["스톤에지"]), P("프테라", "먹보", ["누르기"], "약점보험"), O);
add("C11 드래곤테일로 끌려감", P("잠만보", "먹보", ["드래곤테일", "철벽"]), [P("한카리아스", "먹보", ["칼춤"], "약점보험"), Z()], [[0, 0], [1, "s0"]]);
add("C12 부자유친", Z(["지진"], undefined, "부자유친"), W(), O); add("C13 버티기 피해 0", Z(["지진"]), W(["버티기"]), O, { dF: 0.001 }); add("C14 유턴", [Z(["유턴"]), Z()], P("블래키", "먹보", ["누르기"], "약점보험"), O);
add("C15 틀깨기", Z(["지진"], undefined, "틀깨기"), W(), O); add("C16 문포스 특공 -1", Z(["문포스"]), P("블래키", "먹보", ["칼춤"], "약점보험"), O, { sec: 1 }); add("C17 곡예", Z(["지진"]), W(["누르기"], "곡예"), O);
add("C18 탈이 막은 타는 제외, 다음 타는 발동", Z(["섀도볼"]), P("따라큐", "탈", ["칼춤"], "약점보험"), [[0, 0], [0, 0]]);
// D 흉내허브 (A = 보유자)
const H = (mv = ["누르기"], ab = "먹보") => P("마릴리", ab, mv, "흉내허브"), h = (n, b, plan = O, a = H(), p) => add("D " + n, a, b, plan, p);
h("칼춤", Z(["칼춤"])); h("용의춤", Z(["용의춤"])); h("껍질깨기", Z(["껍질깨기"])); h("껍질깨기 + 하양허브", Z(["껍질깨기"], "하양허브")); h("배북", Z(["배북"])); h("상승 없음", Z(["누르기"]));
h("심술꾸러기 보유자", Z(["칼춤"]), O, H(undefined, "심술꾸러기")); h("상대가 이미 +6", Z(["칼춤"]), R(5, [0, 0]), P("잠만보", "서투름", ["누르기"], "흉내허브")); h("서투름", Z(["칼춤"]), O, H(undefined, "서투름"));
h("위협 → 오기(등장)", P("마기라스", "오기", ["누르기"]), O, H(undefined, "위협")); h("겁나는얼굴 → 오기", P("마기라스", "오기", ["누르기"]), O, H(["겁나는얼굴"])); h("부르짖기 → 오기", P("마기라스", "오기", ["누르기"]), O, H(["부르짖기"])); h("부르짖기 → 승기", P("마기라스", "승기", ["누르기"]), O, H(["부르짖기"]));
h("심술꾸러기 상대에 위협", P("마기라스", "심술꾸러기", ["누르기"]), O, H(undefined, "위협")); h("파수견에 위협", P("마기라스", "파수견", ["누르기"]), O, H(undefined, "위협"));
h("흑안개로 하락이 0이 됨", Z(["흑안개"]), [[0, 0], [1, 0]], H(["부르짖기", "누르기"])); h("흑안개(상대 먼저 하락, 다음 턴 흑안개)", Z(["누르기", "흑안개"]), [[0, 0], [1, 1]], H(["부르짖기", "누르기"]));
h("내가 클리어스모그로 상대 하락을 지움", Z(["누르기"]), [[0, 0], [1, 0]], H(["부르짖기", "클리어스모그"])); h("자기암시로 내 랭크를 베낌", Z(["누르기", "자기암시"]), [[0, 0], [1, 1]], H(["칼춤", "누르기"]));
h("파워스왑", Z(["누르기", "파워스왑"]), [[0, 0], [1, 1]], H(["칼춤", "누르기"])); h("가드스왑", Z(["누르기", "가드스왑"]), [[0, 0], [1, 1]], H(["철벽", "누르기"])); h("뒤집어엎기(내가 씀)", Z(["누르기"]), [[0, 0], [1, 0]], H(["부르짖기", "뒤집어엎기"]), { noAcc: 1 });
h("변신", P("메타몽", "먹보", ["변신"]), [[0, 0], [1, 0]], H(["칼춤", "누르기"])); h("배턴터치", [P("잠만보", "서투름", ["칼춤", "배턴터치"]), Z()], [[0, 0], [1, 1]], P("프테라", "먹보", ["매직룸", "누르기"], "흉내허브"));
h("하양허브가 되돌림", Z(["누르기"], "하양허브"), O, H(["부르짖기"])); h("니트로차지 → 미끈미끈", Z(["니트로차지"]), O, H(undefined, "미끈미끈"));
h("니트로차지 부자유친", Z(["니트로차지"], undefined, "부자유친")); h("지구력", Z(["철벽"], undefined, "지구력")); h("깨어진갑옷", Z(["칼춤"], undefined, "깨어진갑옷")); h("분노의경혈 아님(비급소)", Z(["누르기"], undefined, "분노의경혈"));
h("상대 약점보험", W(), O, H(["지진"])); h("상대 약점보험(미래예지)", P("루카리오", "먹보", ["누르기"], "약점보험"), [[0, 0], [1, 0], [1, 0]], H(["미래예지", "철벽"]));
h("상대 주눅구슬", P("마기라스", "먹보", ["누르기"], "주눅구슬"), O, H(undefined, "위협")); h("상대도 흉내허브", P("마기라스", "먹보", ["칼춤"], "흉내허브"), O, H()); h("양쪽 칼춤·흉내허브", P("마기라스", "먹보", ["칼춤"], "흉내허브"), O, H(["칼춤"]));
h("상대 편승이 베낀 것", P("클레스퍼트라", "편승", ["누르기"]), O, H(["칼춤"])); h("내가 편승 + 흉내허브", Z(["칼춤"]), O, P("클레스퍼트라", "편승", ["누르기"], "흉내허브"));
h("다운로드(시작)", P("폴리곤Z", "다운로드", ["누르기"])); h("다운로드(교체)", [Z(), P("폴리곤Z", "다운로드", ["누르기"])], [[0, "s1"]]); h("메가싸리용 특상", P("싸리용", "먹보", ["누르기"], "싸리용나이트"), O, H(), { megaB: 1 });
h("가속(턴 종료)", Z(["철벽"], undefined, "가속")); h("가속 첫 턴 누르기", Z(["누르기"], undefined, "가속")); h("작아지기(회피)", Z(["작아지기"])); h("자기과신", [Z(["누르기"], undefined, "자기과신")], O, [H(["누르기"]), H()], { aF: 0.05 });
h("보유자 유턴 → 상대 약점보험", P("블래키", "먹보", ["누르기"], "약점보험"), [[0, 0], ["s0", 0]], [H(["유턴"]), Z()]); h("상대 먼저 칼춤 후 보유자 교체 등장", Z(["칼춤"]), [["s1", 0], [0, 0]], [Z(), H()]); h("칼춤 뒤 등장", Z(["칼춤", "누르기"]), [[0, 0], ["s1", 1], [0, 1]], [Z(), H()]);
h("같은 턴: 상대 칼춤 → 내가 누르기", P("프테라", "먹보", ["칼춤"])); h("상대 위협 + 내 심술", P("갸라도스", "위협", ["누르기"]), O, H(undefined, "심술꾸러기"));
h("트릭으로 허브를 얻음", P("잠만보", "먹보", ["칼춤"], "흉내허브"), [[0, 0], [1, 0]], P("프테라", "먹보", ["트릭", "누르기"])); h("상대가 스킬스왑으로 다운로드를 얻음", Z(["스킬스왑"]), O, P("폴리곤Z", "다운로드", ["누르기"], "흉내허브"));
h("곡예 보유자", Z(["칼춤"]), O, H(undefined, "곡예")); h("매직룸 중 칼춤", P("프테라", "먹보", ["매직룸", "칼춤"]), [[0, 0], [0, 1], [0, 0], [0, 0]]);
// E 주눅구슬 (B = 보유자)
const I = (mv = ["누르기"]) => P("갸라도스", "위협", mv), Q = (ab = "먹보", mv = ["누르기"]) => P("잠만보", ab, mv, "주눅구슬"), e = (n, b, plan = O, a = I(), p) => add("E " + n, a, b, plan, p);
for (const ab of ["먹보", "정신력", "괴력집게", "클리어바디", "미러아머", "파수견", "오기", "승기", "주눅", "심술꾸러기", "서투름", "곡예"]) e(ab, Q(ab));
e("위협 없음", Q(), O, Z()); e("하품 아님 부르짖기", Q(), O, Z(["부르짖기"])); e("양쪽 위협·구슬", P("갸라도스", "위협", ["누르기"], "주눅구슬"), O, P("한카리아스", "위협", ["누르기"], "주눅구슬")); e("미러아머에 되받은 쪽 구슬", P("잠만보", "미러아머", ["누르기"]), O, P("갸라도스", "위협", ["누르기"], "주눅구슬"));
const two = [Z(["부르짖기", "누르기"]), I()], dn = [...R(6, [0, 0]), ["s1", 0]];
for (const ab of ["먹보", "괴력집게", "주눅"]) e(`공격 -6 ${ab}`, P("프테라", ab === "괴력집게" ? "먹보" : ab, ["누르기"], "주눅구슬"), dn, two);
e("공격 -6에서 정신력", P("프테라", "정신력", ["누르기"], "주눅구슬"), dn, two); e("공격 -6에서 미러아머", P("프테라", "먹보", ["누르기"], "주눅구슬"), dn, two);
e("배북 심술 -6", P("잠만보", "심술꾸러기", ["칼춤", "누르기"], "주눅구슬"), [[0, 0], [0, 0], [0, 0], ["s1", 1]], [Z(["철벽"]), I()]); e("심술꾸러기 +6", P("잠만보", "심술꾸러기", ["누르기"], "주눅구슬"), dn, two);
e("스피드 +6", P("잠만보", "먹보", ["용의춤", "누르기"], "주눅구슬"), [...R(6, [0, 0]), ["s1", 1]], [Z(["철벽"]), I()]); e("대타", P("프테라", "먹보", ["대타출동", "누르기"], "주눅구슬"), [[0, 0], ["s1", 1]], [Z(["철벽"]), I()]);
e("매직룸", P("프테라", "먹보", ["누르기"], "주눅구슬"), [[0, 0], ["s1", 0]], [P("잠만보", "먹보", ["매직룸"]), I()]); e("트레이스 위협", P("갸라도스", "위협", ["누르기"], "주눅구슬"), O, P("가디안", "트레이스", ["누르기"]));
// F 구슬 (A = 보유자)
const orb = (it, sp = "잠만보", ab = "먹보", mv = ["철벽"]) => P(sp, ab, mv, it), f = (n, a, plan = [[0, 0], [0, 0]], b = Z(), p) => add("F " + n, a, b, plan, p);
for (const it of ["맹독구슬", "화염구슬"]) { f(`${it} 3턴`, orb(it), R(3, [0, 0])); for (const [sp, ab] of [["메타그로스", "먹보"], ["이상해꽃", "먹보"], ["코터스", "먹보"], ["메타그로스", "부식"], ["이상해꽃", "부식"], ["잠만보", "서투름"], ["잠만보", "면역"], ["잠만보", "수의베일"], ["잠만보", "매직가드"], ["잠만보", "싱크로"], ["이상해꽃", "플라워베일"]]) f(`${it} ${sp} ${ab}`, orb(it, sp, ab));
  f(`${it} 미스트필드(땅)`, orb(it), [[0, 0], [0, 0]], Z(["미스트필드"])); f(`${it} 미스트필드(비행)`, orb(it, "갸라도스"), [[0, 0], [0, 0]], Z(["미스트필드"])); f(`${it} 신비의부적`, orb(it, undefined, undefined, ["신비의부적"])); f(`${it} 매직룸`, orb(it), [[0, 0], [0, 0]], Z(["매직룸"]));
  f(`${it} 이미 상태이상`, orb(it), undefined, undefined, { aSt: ["par", "paralysis"] }); f(`${it} 리프가드 쾌청`, orb(it, "이상해꽃", "리프가드", ["쾌청"])); f(`${it} 내던지기`, orb(it, undefined, undefined, ["내던지기"])); f(`${it} 트릭`, orb(it, undefined, undefined, ["트릭"])); f(`${it} 교체 등장 턴`, [Z(), orb(it)], [["s1", 0], [0, 0]]); f(`${it} 하품과 같은 턴`, orb(it), [[0, 0], [0, 0]], Z(["하품", "철벽"])); f(`${it} 앙코르`, orb(it, undefined, "근성", ["객기"])); }
f("맹독구슬 + 편승 상대", orb("맹독구슬"), O, P("클레스퍼트라", "편승", ["철벽"]));
const ST = { poison: "psn", "badly-poisoned": "tox", burn: "brn", paralysis: "par", sleep: "slp" }, K5 = ["atk", "def", "spa", "spd", "spe"];
const hpF = (m, x) => Math.max(1, Math.floor(m * x)), idOf = (n) => (n ? Dex.items.get(n).id : "");
function sd([, A, D, plan, p]) {
  const b = new Battle({ formatid: "gen9championsbssregmd", seed: [1, 2, 3, 4] });
  const t = (x) => ({ name: SP(x.sp), species: SP(x.sp), ability: AB(x.ab), item: x.it ? N(IT)(x.it) : "", moves: x.mv.map(MV), level: 50, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Serious" });
  b.randomChance = (n, q) => (q === 100 ? n >= 50 : false);
  b.randomizer = (d) => (p.sec ? Math.floor((d * 85) / 100) : d);
  const rnd = b.random.bind(b); b.random = (m, n) => (m === 100 && n === undefined ? (p.sec ? 0 : 99) : rnd(m, n)); b.sample = (l) => l[0];
  b.setPlayer("p1", { team: A.map(t) }); b.setPlayer("p2", { team: D.map(t) });
  if (b.requestState === "teampreview") b.makeChoices("team 123".slice(0, 5 + A.length), "team 123".slice(0, 5 + D.length));
  const a = b.p1.active[0], d = b.p2.active[0];
  if (p.sub) { d.addVolatile("substitute"); d.volatiles.substitute.hp = p.sub; }
  if (p.aSt) a.setStatus(p.aSt[0]); if (p.aF) a.sethp(hpF(a.maxhp, p.aF)); if (p.dF) d.sethp(hpF(d.maxhp, p.dF));
  const snap = (x) => (x.fainted || !x.hp ? "-" : [x.hp, K5.map((s) => x.boosts[s]).join() + "/" + x.boosts.evasion, x.ability, x.getStat("spe"), x.status, x.item].join(" "));
  const out = []; const push = () => out.push(snap(b.p1.active[0]) + " | " + snap(b.p2.active[0])); if (!p.aF && !p.dF) push();
  const c = (side, x, m) => { if (typeof x !== "string") return `move ${x + 1}${m ? " mega" : ""}`; return `switch ${side.pokemon.findIndex((q) => q.idx === +x[1]) + 1}`; };
  [b.p1, b.p2].forEach((s) => s.pokemon.forEach((q, i) => (q.idx = i)));
  const sw = () => { for (let i = 0; i < 4 && b.requestState === "switch" && !b.ended; i++) b.makeChoices(...[b.p1, b.p2].map((s) => { if (!s.activeRequest?.forceSwitch) return ""; const n = s.pokemon.map((q, j) => [q, j]).filter(([q, j]) => j > 0 && q.hp).sort((l, r) => l[0].idx - r[0].idx)[0]; return `switch ${n[1] + 1}`; })); };
  for (const [x, y] of plan) {
    if (b.ended) break; const m = b.log.length;
    b.makeChoices(c(b.p1, x), c(b.p2, y, p.megaB)); sw(); push(); if (process.env.LOG) console.log(b.log.slice(m).filter((l, i, s) => l && l !== s[i - 1]).join("\n"));
  }
  return out;
}
const { createServer } = await import(pathToFileURL(ROOT + "/node_modules/vite/dist/node/index.js").href);
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const L_ = (x) => server.ssrLoadModule("/src/lib/" + x);
const data = await L_("data.ts"), state = await L_("battle/state.ts"), rt = await L_("battle/runTurn.ts"), sp_ = await L_("battle/turnOrderInputs.ts"), swi = await L_("battle/switching.ts");
const MVX = (m) => data.getMove(m) ?? (m === "발버둥" || m === "__struggle__" ? state.STRUGGLE_MOVE : undefined);
function en([, A, D, plan, p], r0 = 0.999) {
  const mk = (x) => { const mv = x.mv.map((m) => MVX(m) ?? (() => { throw Error("기술 없음 " + m); })()); if (!data.getPokemon(x.sp) || !data.getAbility(x.ab) || (x.it && !data.getItem(x.it))) throw Error("데이터 없음 " + x.sp + x.ab + x.it); return { slot: { pokemonId: x.sp, moves: [...x.mv, null, null, null, null].slice(0, 4), ability: x.ab, item: x.it ?? null, nature: null, points: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, moves: mv }; };
  const side = (l0) => { const l = l0.map(mk); return { slots: l.map((m) => m.slot), movesList: l.map((m) => m.moves) }; };
  let st = state.createBattleState({ a: side(A), b: side(D) });
  if (p.sub) st.b.substituteHp = p.sub; if (p.aSt) st.a.status = { condition: p.aSt[1], turnsElapsed: 0, isRestSleep: false };
  if (p.aF) st.a.currentHp = hpF(st.a.maxHp, p.aF); if (p.dF) st.b.currentHp = hpF(st.b.maxHp, p.dF);
  const snap = (x) => (x.currentHp <= 0 ? "-" : [x.currentHp, K5.map((s) => x.stages[s]).join() + "/" + x.accuracyStages.evasion, Dex.abilities.get(AB(x.effectiveAbilityId)).id, sp_.computeTurnOrderSpeed(st, x), ST[x.status.condition] ?? "", idOf(IT[x.currentItemId])].join(" "));
  const out = []; const push = () => out.push(snap(st.a) + " | " + snap(st.b)); if (!p.aF && !p.dF) push();
  const rand = () => (p.sec ? 0.05 : r0);
  const ch = (x0, x, m) => (typeof x === "string" ? { kind: "switch", toIndex: +x[1] } : { kind: "move", move: MVX(Object.keys(x0.remainingPp)[x] ?? Object.keys(x0.remainingPp)[0]), mega: m });
  const first = (s) => s.party.findIndex((q, i) => i !== s.activeIndex && q.currentHp > 0);
  for (const [x, y] of plan) {
    if (!p.noAcc) for (const q of [st.a, st.b]) q.accuracyStages = { ...q.accuracyStages, accuracy: 6 };
    let o = rt.runTurn(st, ch(st.a, x), ch(st.b, y, !!p.megaB), rand);
    while (o.awaitingSelfSwitch) o = rt.resumeTurn(o._ctx, first(o.nextState[o.awaitingSelfSwitch.side === "a" ? "sideA" : "sideB"]));
    st = o.nextState; if (process.env.LOG) console.log(JSON.stringify(o.result.actions?.map((q) => ({ who: q.actor, mv: q.move?.id, hit: q.hit, dmg: q.damage, blk: q.blockedReason }))));
    if (st.sideA.party.every((q) => q.currentHp <= 0) || st.sideB.party.every((q) => q.currentHp <= 0)) { push(); break; }
    for (const [k, s] of [["a", "sideA"], ["b", "sideB"]]) if (st[k].currentHp <= 0) swi.performSwitch(st, k, first(st[s]), [], { voluntary: false });
    push();
  }
  return out;
}
let bad = 0, n = 0; const only = process.env.ONLY;
for (const sc of S) {
  if (only && !sc[0].startsWith(only)) continue; n++;
  let s, g; try { s = sd(sc); g = en(sc); } catch (x) { console.log("! " + sc[0] + " " + (process.env.LOG ? x.stack : x.message)); bad++; continue; }
  const ok = JSON.stringify(s) === JSON.stringify(g); if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${sc[0]}` + (ok && !process.env.V ? "" : "\n   SD   " + s.join("\n        ") + "\n   엔진 " + g.join("\n        ")));
}
console.log("불일치", bad, "/", n); await server.close(); process.exit(0);
