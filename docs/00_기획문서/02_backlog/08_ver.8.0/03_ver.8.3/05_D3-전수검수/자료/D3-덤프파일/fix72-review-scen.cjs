// fix-72 검수 장면: [id, 공격측, 방어측]. 각 측 = [종(ko,en), 특성(ko,en), 기술(ko,en), 도구(ko,en)|null]
const GAR=["한카리아스","Garchomp"], SNOR=["잠만보","Snorlax"], EXC=["몰드류","Excadrill"];
const GL=["먹보","Gluttony"], ST=["점착","Sticky Hold"], MB=["틀깨기","Mold Breaker"], SV=["모래숨기","Sand Veil"];
const KO=["탁쳐서떨구기","Knock Off"], TH=["도둑질","Thief"], TR=["트릭","Trick"], SPL=["잠꼬대","Sleep Talk"];
const MW=["신비의물방울","Mystic Water"], LO=["생명의구슬","Life Orb"], GS=["한카리아스나이트","Garchompite"];
const m=(sp,ab,mv,item=null)=>({sp,ab,mv,item});
const S=[
 ["K1 도구없음(대조)", m(GAR,GL,KO), m(SNOR,GL,SPL)],
 ["K2 중립도구(대조)", m(GAR,GL,KO), m(SNOR,GL,SPL,MW)],
 ["K3 점착+중립도구", m(GAR,GL,KO), m(SNOR,ST,SPL,MW)],
 ["K4 점착 도구없음", m(GAR,GL,KO), m(SNOR,ST,SPL)],
 ["K5 점착+중립도구, 공격측 생명의구슬", m(GAR,GL,KO,LO), m(SNOR,ST,SPL,MW)],
 ["K5c 중립도구, 공격측 생명의구슬(대조)", m(GAR,GL,KO,LO), m(SNOR,GL,SPL,MW)],
 ["K6 메가스톤(제 종) 보유", m(GAR,GL,KO), m(GAR,SV,SPL,GS)],
 ["K6c 도구없음 한카리아스(대조)", m(GAR,GL,KO), m(GAR,SV,SPL)],
 ["K7 점착+메가스톤(남의 종)", m(GAR,GL,KO), m(SNOR,ST,SPL,GS)],
 ["K8 남의 종 메가스톤(점착 아님)", m(GAR,GL,KO), m(SNOR,GL,SPL,GS)],
 ["K9 틀깨기 → 점착+중립도구", m(EXC,MB,KO), m(SNOR,ST,SPL,MW)],
 ["K9c 틀깨기 → 도구없음(대조)", m(EXC,MB,KO), m(SNOR,ST,SPL)],
 ["T1 도둑질 → 점착+중립도구", m(GAR,GL,TH), m(SNOR,ST,SPL,MW)],
 ["T2 도둑질 → 중립도구(대조)", m(GAR,GL,TH), m(SNOR,GL,SPL,MW)],
 ["R1 트릭(생명의구슬) → 점착+중립도구", m(GAR,GL,TR,LO), m(SNOR,ST,SPL,MW)],
];
module.exports={S};
