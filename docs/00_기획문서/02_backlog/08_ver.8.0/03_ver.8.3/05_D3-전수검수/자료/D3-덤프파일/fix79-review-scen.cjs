// fix-79 검수 장면: {id, a, d, turns:[[공격측 기술 번호, 방어측 기술 번호], ...]}. 측 = {sp:[ko,en], ab:[ko,en], mv:[[ko,en],...], item:[ko,en]|null}
const GAR=["한카리아스","Garchomp"], SNOR=["잠만보","Snorlax"], LOP=["이어롭","Lopunny"], PERR=["나이킹","Perrserker"], SCI=["핫삼","Scizor"], GOL=["골루그","Golurk"];
const GL=["먹보","Gluttony"], ST=["점착","Sticky Hold"], KL=["서투름","Klutz"], TC=["단단한발톱","Tough Claws"], TE=["테크니션","Technician"];
const KO=["탁쳐서떨구기","Knock Off"], SPL=["잠꼬대","Sleep Talk"], MR=["매직룸","Magic Room"], PR=["방어","Protect"];
const MW=["신비의물방울","Mystic Water"], BG=["검은안경","Black Glasses"], GS=["한카리아스나이트","Garchompite"];
const m=(sp,ab,mv,item=null)=>({sp,ab,mv,item});
const one=(id,a,d)=>({id,a,d,turns:[[0,0]]});
const S=[
 one("K1 도구없음", m(GAR,GL,[KO]), m(SNOR,GL,[SPL])),
 one("K2 신비의물방울", m(GAR,GL,[KO]), m(SNOR,GL,[SPL],MW)),
 one("K3 점착+신비의물방울", m(GAR,GL,[KO]), m(SNOR,ST,[SPL],MW)),
 one("K6 제 종 메가스톤", m(GAR,GL,[KO]), m(GAR,["모래숨기","Sand Veil"],[SPL],GS)),
 one("C1 서투름+신비의물방울", m(GAR,GL,[KO]), m(LOP,KL,[SPL],MW)),
 one("C1c 서투름 도구없음", m(GAR,GL,[KO]), m(LOP,KL,[SPL])),
 {id:"C2 매직룸 중+신비의물방울(2턴째)", a:m(GAR,GL,[KO,PR]), d:m(SNOR,GL,[MR,SPL],MW), turns:[[1,0],[0,1]]},
 {id:"C2c 매직룸 중 도구없음(2턴째)", a:m(GAR,GL,[KO,PR]), d:m(SNOR,GL,[MR,SPL]), turns:[[1,0],[0,1]]},
 one("P1 공격측 검은안경 → 신비의물방울", m(GAR,GL,[KO],BG), m(SNOR,GL,[SPL],MW)),
 one("P1c 공격측 검은안경 → 도구없음", m(GAR,GL,[KO],BG), m(SNOR,GL,[SPL])),
 one("P2 단단한발톱 → 신비의물방울", m(PERR,TC,[KO]), m(SNOR,GL,[SPL],MW)),
 one("P2c 단단한발톱 → 도구없음", m(PERR,TC,[KO]), m(SNOR,GL,[SPL])),
 one("P3 테크니션 → 신비의물방울", m(SCI,TE,[KO]), m(SNOR,GL,[SPL],MW)),
 one("P3c 테크니션 → 도구없음", m(SCI,TE,[KO]), m(SNOR,GL,[SPL])),
 {id:"M1 연속 탁쳐서떨구기 2턴(신비의물방울)", a:m(GAR,GL,[KO]), d:m(SNOR,GL,[SPL],MW), turns:[[0,0],[0,0]]},
 {id:"M2 연속 탁쳐서떨구기 2턴(점착+신비의물방울)", a:m(GAR,GL,[KO]), d:m(SNOR,ST,[SPL],MW), turns:[[0,0],[0,0]]},
];
module.exports={S};
