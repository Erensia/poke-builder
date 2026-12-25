// 8.6 A6 대조 장면: [이름, a특성(영문), a도구, b도구, a 시작 공격 랭크, a종] — a가 깨물어부수기, b(킬가르도)가 킹실드
const rows=[
['01 일반',['두꺼운지방','thickfat']],['02 클리어바디',['클리어바디','clearbody']],['03 하얀연기',['하얀연기','whitesmoke']],['04 괴력집게',['괴력집게','hypercutter']],
['05 플라워베일(풀)',['플라워베일','flowerveil'],null,null,0,['메가니움','meganium']],['06 미러아머',['미러아머','mirrorarmor']],['07 오기',['오기','defiant']],['08 승기',['승기','competitive']],
['09 심술꾸러기',['심술꾸러기','contrary']],['10 날카로운눈(안 막음)',['날카로운눈','keeneye']],['11 하양허브',['두꺼운지방','thickfat'],['하양허브','whiteherb']],
['12 킬가르도 흉내허브 + 오기',['오기','defiant'],null,['흉내허브','mirrorherb']],['13 공격 -6 오기',['오기','defiant'],null,null,-6],['14 공격 -6 미러아머',['미러아머','mirrorarmor'],null,null,-6],['15 공격 -6',['두꺼운지방','thickfat'],null,null,-6],
];
exports.S=rows.map(([n,ab,ia,ib,atk=0,sp=['잠만보','snorlax']])=>({n,ab,sp,ia,ib,atk}));
