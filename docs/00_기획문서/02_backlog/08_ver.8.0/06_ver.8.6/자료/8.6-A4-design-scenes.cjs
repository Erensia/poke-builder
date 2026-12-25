// [이름, a{sp,ab,item}[], b{sp,ab,item}[], turns[[a행동,b행동]]]  — a 첫째가 편승(특별히 바꾸지 않으면). 행동: [ko,sd] 또는 {sw:n}
const M={칼춤:'swordsdance',니트로차지:'flamecharge',뽐내기:'swagger',겁나는얼굴:'scaryface',애교부리기:'charm',깨물어부수기:'crunch',화염방사:'flamethrower',파도타기:'surf',누르기:'bodyslam',그림자분신:'doubleteam',자기암시:'psychup',배턴터치:'batonpass',방어:'protect',벌크업:'bulkup',광합성:'synthesis'};
const m=n=>[n,M[n]];
const E={sp:['클레스퍼트라','espathra'],ab:['편승','opportunist']};
const s=(ko,id,ab=['두꺼운지방','thickfat'],item)=>({sp:[ko,id],ab,item});
const Z=s('잠만보','snorlax');const idle=m('광합성');
exports.S=[
 ['01 칼춤',[E],[Z],[[idle,m('칼춤')]]],
 ['02 니트로차지 부가효과',[E],[Z],[[idle,m('니트로차지')]]],
 ['03 다운로드 선봉 등장',[E],[s('폴리곤Z','porygonz',['다운로드','download'])],[[idle,idle]]],
 ['04 다운로드 중간 교체 등장',[E],[Z,s('폴리곤Z','porygonz',['다운로드','download'])],[[idle,{sw:1}]]],
 ['05 오기(겁나는얼굴)',[E],[s('잠만보','snorlax',['오기','defiant'])],[[m('겁나는얼굴'),idle]]],
 ['06 승기(애교부리기)',[E],[s('잠만보','snorlax',['승기','competitive'])],[[m('애교부리기'),idle]]],
 ['07 정의의마음 피격',[E],[s('잠만보','snorlax',['정의의마음','justified'])],[[m('깨물어부수기'),idle]]],
 ['08 꾸덕꾸덕굳기 피격',[E],[s('잠만보','snorlax',['꾸덕꾸덕굳기','watercompaction'])],[[m('파도타기'),idle]]],
 ['09 가속(턴 종료)',[E],[s('번치코','blaziken',['가속','speedboost'])],[[idle,idle],[idle,idle]]],
 ['10 약점보험',[E],[s('팬텀','gengar',['저주받은바디','cursedbody'],['약점보험','weaknesspolicy'])],[[m('깨물어부수기'),idle]]],
 ['11 그림자분신(회피율)',[E],[Z],[[idle,m('그림자분신')]]],
 ['12 자기암시는 따라 하지 않음',[E],[Z],[[m('칼춤'),m('자기암시')]]],
 ['13 배턴터치 인계분은 따라 하지 않음',[E],[Z,s('타부자고','gholdengo',['황금몸','goodasgold'])],[[idle,m('칼춤')],[idle,m('배턴터치')]]],
 ['14 편승이 나중에 등장',[Z,E],[Z],[[idle,m('칼춤')],[{sw:1},idle]]],
 ['15 상대의 흉내허브는 편승분을 안 셈',[E],[s('잠만보','snorlax',['두꺼운지방','thickfat'],['흉내허브','mirrorherb'])],[[idle,m('칼춤')]]],
 ['16 뽐내기 — 상대 공격 상승',[E],[Z],[[m('뽐내기'),idle]]],
 ['17 벌크업 2회',[E],[Z],[[idle,m('벌크업')],[idle,m('벌크업')]]],
 ['18 편승이 심술꾸러기가 아님 + 양쪽 칼춤',[E],[Z],[[m('칼춤'),m('칼춤')]]],
 ['19 편승+흉내허브 동시 보유',[{...E,item:['흉내허브','mirrorherb']}],[Z],[[idle,m('칼춤')]]],
 ['20 양쪽 편승 — 서로 되받지 않음',[E],[s('잠만보','snorlax',['편승','opportunist'])],[[idle,m('칼춤')]]],
 ['21 다운로드 — 편승이 늦게 교체해 들어오면 따라 하지 않음',[Z,E],[s('폴리곤Z','porygonz',['다운로드','download'])],[[{sw:1},idle]]],
];
