// E8-a ② 능력치·데미지 배율 대조 도구 (2026-11-29). 경로는 이 PC 임시 폴더 기준이라 실행 시 바꾼다. 사용법은 영역 문서 §16 참고.
// 공용 장면 목록 — Showdown(sd-dmg.cjs)과 엔진(en-dmg.mjs)이 같은 목록을 읽는다.
const m = (sp, spk, ab, abk, item, itemk) => ({ sp, spk, ab, abk, item, itemk });
const SNORE = (ab = 'Thick Fat', abk = '두꺼운지방') => m('Snorlax', '잠만보', ab, abk);
const GARCH = (ab, abk, item, itemk) => m('Garchomp', '한카리아스', ab, abk, item, itemk);
const list = [];
const add = (id, a, d, mv, mvk, prep, dmv, dmvk) => list.push({ id, a, d, mv, mvk, prep, dmv, dmvk });
// prep: {sd:(b,A,D)=>..., en:(st)=>...} — sd/en 모두 선택
const HP = (f) => ({ // 공격자 HP를 최대의 f분수로(정확히 분수 위치 테스트는 hp 직접 지정)
  sd: (b, A) => A.sethp(typeof f === 'number' && f > 1 ? f : Math.floor(A.maxhp * f)), en: (st) => { st.a.currentHp = typeof f === 'number' && f > 1 ? f : Math.floor(st.a.maxHp * f); } });
const ST = (sd, en) => ({ sd: (b, A) => A.setStatus(sd), en: (st) => { st.a.status = { ...st.a.status, condition: en }; } });

// 근성
add('guts-none', GARCH('Guts', '근성'), SNORE(), 'Earthquake', '지진');
add('guts-brn', GARCH('Guts', '근성'), SNORE(), 'Earthquake', '지진', ST('brn', 'burn'));
add('guts-psn', GARCH('Guts', '근성'), SNORE(), 'Earthquake', '지진', ST('psn', 'poison'));
add('guts-spec-brn', m('Charizard', '리자몽', 'Guts', '근성'), SNORE(), 'Flamethrower', '화염방사', ST('brn', 'burn'));
// 벼랑 4종 + 경계: 한카리아스 HP로 경계 시험. 기준 비교는 pinch-*는 별도 스크립트(HP 경계)에서
add('torrent-low', m('Blastoise', '거북왕', 'Torrent', '급류'), SNORE(), 'Surf', '파도타기', HP(0.2));
add('torrent-full', m('Blastoise', '거북왕', 'Torrent', '급류'), SNORE(), 'Surf', '파도타기');
add('blaze-low', m('Charizard', '리자몽', 'Blaze', '맹화'), SNORE(), 'Flamethrower', '화염방사', HP(0.2));
add('overgrow-low', m('Venusaur', '이상해꽃', 'Overgrow', '심록'), SNORE(), 'Energy Ball', '에너지볼', HP(0.2));
add('swarm-low', m('Scizor', '핫삼', 'Swarm', '벌레의알림'), SNORE(), 'X-Scissor', '시저크로스', HP(0.2));
add('blaze-choice', m('Charizard', '리자몽', 'Blaze', '맹화', 'Wise Glasses', '박식안경'), SNORE(), 'Flamethrower', '화염방사', HP(0.2));
add('blaze-wrongtype', m('Charizard', '리자몽', 'Blaze', '맹화'), SNORE(), 'Air Slash', '에어슬래시', HP(0.2));
// 단단한발톱·철주먹·예리함·테크니션·페어리스킨·우격다짐·적응력
add('toughclaws-contact', GARCH('Tough Claws', '단단한발톱'), SNORE(), 'Dragon Claw', '드래곤클로');
add('toughclaws-nocontact', GARCH('Tough Claws', '단단한발톱'), SNORE(), 'Earth Power', '대지의힘');
add('ironfist', m('Machamp', '괴력몬', 'Iron Fist', '철주먹'), SNORE(), 'Mach Punch', '마하펀치');
add('ironfist-nonpunch', m('Machamp', '괴력몬', 'Iron Fist', '철주먹'), SNORE(), 'Close Combat', '인파이트');
add('ironfist-ice', m('Machamp', '괴력몬', 'Iron Fist', '철주먹'), SNORE(), 'Ice Punch', '냉동펀치');
add('sharp-slice', m('Gallade', '엘레이드', 'Sharpness', '예리함'), SNORE(), 'Leaf Blade', '리프블레이드');
add('sharp-slice2', m('Gallade', '엘레이드', 'Sharpness', '예리함'), SNORE(), 'Psycho Cut', '사이코커터');
add('sharp-slice3', m('Gallade', '엘레이드', 'Sharpness', '예리함'), SNORE(), 'Night Slash', '깜짝베기');
add('tech-40', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'Bullet Punch', '불릿펀치');
add('tech-60', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'Aerial Ace', '제비반환');
add('tech-70', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'X-Scissor', '시저크로스');
add('tech-acrobatics', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'Acrobatics', '애크러뱃');
add('tech-facade', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'Facade', '객기', ST('brn', 'burn'));
add('tech-lowkick', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'Low Kick', '로킥');
add('tech-hex', m('Scizor', '핫삼', 'Technician', '테크니션'), m('Vaporeon', '샤미드', 'Water Absorb', '저수'), 'Hex', '병상첨병', { sd: (b, A, D) => D.setStatus('brn'), en: (st) => { st.b.status = { ...st.b.status, condition: 'burn' }; } });
add('tech-weatherball', m('Scizor', '핫삼', 'Technician', '테크니션'), SNORE(), 'Weather Ball', '웨더볼', { sd: (b, A, D) => b.field.setWeather('sunnyday', D), en: (st) => { st.weather = '쾌청'; } });
add('tech-tripleaxel', m('Weavile', '포푸니라', 'Technician', '테크니션'), SNORE(), 'Triple Axel', '트리플악셀');
add('tech-lifeorb', m('Scizor', '핫삼', 'Technician', '테크니션', 'Life Orb', '생명의구슬'), SNORE(), 'Bullet Punch', '불릿펀치');
add('tech-choice', m('Scizor', '핫삼', 'Technician', '테크니션', 'Muscle Band', '힘의머리띠'), SNORE(), 'Bullet Punch', '불릿펀치');
add('fairyskin-normal', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Hyper Voice', '하이퍼보이스');
add('fairyskin-bp', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Weather Ball', '웨더볼');
add('fairyskin-bp-sun', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Weather Ball', '웨더볼', { sd: (b, A, D) => b.field.setWeather('sunnyday', D), en: (st) => { st.weather = '쾌청'; } });
add('fairyskin-nonnormal', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Moonblast', '문포스');
add('fairyskin-struggle-like', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Return', '리턴');
add('fairyskin-judgment', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Judgment', '심판의뭉치');
add('fairyskin-techno', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), SNORE(), 'Multi-Attack', '멀티어택');
add('fairyskin-vs-steel', m('Sylveon', '님피아', 'Pixilate', '페어리스킨'), m('Scizor', '핫삼', 'Technician', '테크니션'), 'Hyper Voice', '하이퍼보이스');
add('sheer-flamethrower', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Flamethrower', '화염방사');
add('sheer-nosecondary', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Earth Power', '대지의힘'); // 대지의힘은 특방 하락 2차효과 있음
add('sheer-earthquake', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Earthquake', '지진');
add('sheer-flareblitz', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Flare Blitz', '플레어드라이브');
add('sheer-overheat', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Overheat', '오버히트');
add('sheer-flamecharge', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Flame Charge', '니트로차지');
add('sheer-triattack', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Tri Attack', '트라이어택');
add('sheer-lifeorb', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐', 'Life Orb', '생명의구슬'), SNORE(), 'Flamethrower', '화염방사');
add('sheer-icefang', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Ice Fang', '얼음엄니');
add('sheer-poisonjab-tough', m('Tauros', '켄타로스', 'Sheer Force', '우격다짐'), SNORE(), 'Poison Jab', '독찌르기');
add('adapt-stab', m('Garchomp', '한카리아스', 'Adaptability', '적응력'), SNORE(), 'Earthquake', '지진');
add('adapt-nonstab', m('Garchomp', '한카리아스', 'Adaptability', '적응력'), SNORE(), 'Ice Fang', '얼음엄니');
add('adapt-fairyskin', m('Sylveon', '님피아', 'Adaptability', '적응력'), SNORE(), 'Moonblast', '문포스');
// 방어측
add('thickfat-fire', GARCH('Rough Skin', '까칠한피부'), SNORE('Thick Fat', '두꺼운지방'), 'Fire Fang', '불꽃엄니');
add('thickfat-fire-sp', m('Charizard', '리자몽', 'Blaze', '맹화'), SNORE('Thick Fat', '두꺼운지방'), 'Flamethrower', '화염방사');
add('thickfat-fire-sp2', m('Charizard', '리자몽', 'Blaze', '맹화', 'Wise Glasses', '박식안경'), SNORE('Thick Fat', '두꺼운지방'), 'Flamethrower', '화염방사');
add('thickfat-ice', m('Weavile', '포푸니라', 'Pressure', '프레셔'), SNORE('Thick Fat', '두꺼운지방'), 'Ice Beam', '냉동빔');
add('thickfat-ice-lifeorb', m('Weavile', '포푸니라', 'Pressure', '프레셔', 'Life Orb', '생명의구슬'), SNORE('Thick Fat', '두꺼운지방'), 'Icicle Crash', '고드름떨구기');
add('thickfat-water', m('Blastoise', '거북왕', 'Torrent', '급류'), SNORE('Thick Fat', '두꺼운지방'), 'Surf', '파도타기');
add('thickfat-fire-lowatk', m('Pikachu', '피카츄', 'Static', '정전기'), SNORE('Thick Fat', '두꺼운지방'), 'Fire Punch', '불꽃펀치');
add('multiscale-full', m('Pikachu', '피카츄', 'Static', '정전기'), m('Dragonite', '망나뇽', 'Multiscale', '멀티스케일'), 'Quick Attack', '전광석화');
add('multiscale-notfull', m('Pikachu', '피카츄', 'Static', '정전기'), m('Dragonite', '망나뇽', 'Multiscale', '멀티스케일'), 'Quick Attack', '전광석화', { sd: (b, A, D) => D.sethp(D.maxhp - 1), en: (st) => { st.b.currentHp -= 1; } });
add('multiscale-lifeorb', GARCH('Rough Skin', '까칠한피부', 'Life Orb', '생명의구슬'), m('Dragonite', '망나뇽', 'Multiscale', '멀티스케일'), 'Dragon Claw', '드래곤클로');
add('multiscale-se', m('Weavile', '포푸니라', 'Pressure', '프레셔'), m('Dragonite', '망나뇽', 'Multiscale', '멀티스케일'), 'Ice Beam', '냉동빔'); // 얼음은 비행에 효과 굉장
add('multiscale-expert', m('Weavile', '포푸니라', 'Pressure', '프레셔', 'Expert Belt', '달인의띠'), m('Dragonite', '망나뇽', 'Multiscale', '멀티스케일'), 'Ice Beam', '냉동빔');
add('multiscale-multihit', GARCH('Rough Skin', '까칠한피부'), m('Dragonite', '망나뇽', 'Multiscale', '멀티스케일'), 'Double Hit', '더블어택');
add('solidrock-se2', m('Weavile', '포푸니라', 'Pressure', '프레셔'), m('Rhyperior', '거대코뿌리', 'Solid Rock', '하드록'), 'Ice Beam', '냉동빔');
add('solidrock-4x', m('Blastoise', '거북왕', 'Torrent', '급류'), m('Rhyperior', '거대코뿌리', 'Solid Rock', '하드록'), 'Aqua Jet', '아쿠아제트');
add('solidrock-neutral', m('Blastoise', '거북왕', 'Torrent', '급류'), m('Rhyperior', '거대코뿌리', 'Solid Rock', '하드록'), 'Zen Headbutt', '사념의박치기');
add('solidrock-lifeorb', m('Weavile', '포푸니라', 'Pressure', '프레셔', 'Life Orb', '생명의구슬'), m('Rhyperior', '거대코뿌리', 'Solid Rock', '하드록'), 'Ice Beam', '냉동빔');
add('solidrock-expertbelt', m('Weavile', '포푸니라', 'Pressure', '프레셔', 'Expert Belt', '달인의띠'), m('Rhyperior', '거대코뿌리', 'Solid Rock', '하드록'), 'Ice Beam', '냉동빔');
// 천진: 공격 쪽 +2 / 방어 쪽 +2
const PIKA = (ab, abk) => m('Pikachu', '피카츄', ab, abk);
add('unaware-def-plus2', PIKA('Static', '정전기'), m('Clefable', '픽시', 'Unaware', '천진'), 'Brick Break', '깨트리기', { sd: (b, A) => A.setBoost({ atk: 2 }), en: (st) => { st.a.stages = { ...st.a.stages, atk: 2 }; } });
add('unaware-def-plus2-ctl', PIKA('Static', '정전기'), m('Clefable', '픽시', 'Magic Guard', '매직가드'), 'Brick Break', '깨트리기', { sd: (b, A) => A.setBoost({ atk: 2 }), en: (st) => { st.a.stages = { ...st.a.stages, atk: 2 }; } });
add('unaware-atk-vs-def2', m('Clefable', '픽시', 'Unaware', '천진'), SNORE(), 'Earthquake', '지진', { sd: (b, A, D) => D.setBoost({ def: 2, spd: 2 }), en: (st) => { st.b.stages = { ...st.b.stages, def: 2, spd: 2 }; } });
add('unaware-atk-vs-def-neg2', m('Clefable', '픽시', 'Unaware', '천진'), SNORE(), 'Earthquake', '지진', { sd: (b, A, D) => D.setBoost({ def: -2 }), en: (st) => { st.b.stages = { ...st.b.stages, def: -2 }; } });
add('unaware-own-plus2', m('Clefable', '픽시', 'Unaware', '천진'), SNORE(), 'Earthquake', '지진', { sd: (b, A) => A.setBoost({ atk: 2 }), en: (st) => { st.a.stages = { ...st.a.stages, atk: 2 }; } });
add('unaware-own-plus2-ctl', m('Clefable', '픽시', 'Magic Guard', '매직가드'), SNORE(), 'Earthquake', '지진', { sd: (b, A) => A.setBoost({ atk: 2 }), en: (st) => { st.a.stages = { ...st.a.stages, atk: 2 }; } });
add('unaware-bodypress', m('Clefable', '픽시', 'Unaware', '천진'), SNORE(), 'Body Press', '바디프레스', { sd: (b, A) => A.setBoost({ def: 2 }), en: (st) => { st.a.stages = { ...st.a.stages, def: 2 }; } });
add('unaware-vs-unaware-def', GARCH('Rough Skin', '까칠한피부'), m('Skeledirge', '라우드본', 'Unaware', '천진'), 'Dragon Claw', '드래곤클로', { sd: (b, A) => A.setBoost({ atk: 6 }), en: (st) => { st.a.stages = { ...st.a.stages, atk: 6 }; } });
const SCZ = (ab, abk) => m('Scizor', '핫삼', ab, abk);
add('ctl-acrobatics', SCZ('Swarm', '벌레의알림'), SNORE(), 'Acrobatics', '애크러뱃');
add('ctl-lowkick', SCZ('Swarm', '벌레의알림'), SNORE(), 'Low Kick', '로킥');
add('ctl-bullet', SCZ('Swarm', '벌레의알림'), SNORE(), 'Bullet Punch', '불릿펀치');
add('tech-knockoff', SCZ('Technician', '테크니션'), SNORE(), 'Knock Off', '탁쳐서떨구기');
add('ctl-knockoff', SCZ('Swarm', '벌레의알림'), SNORE(), 'Knock Off', '탁쳐서떨구기');
add('tech-uturn', SCZ('Technician', '테크니션'), SNORE(), 'U-turn', '유턴');
add('ctl-uturn', SCZ('Swarm', '벌레의알림'), SNORE(), 'U-turn', '유턴');
add('multiscale-multihit-ctl', GARCH('Rough Skin', '까칠한피부'), m('Dragonite', '망나뇽', 'Inner Focus', '정신력'), 'Double Hit', '더블어택');
add('pix-ctl-weatherball', m('Sylveon', '님피아', 'Cute Charm', '헤롱헤롱바디'), SNORE(), 'Weather Ball', '웨더볼');
// 우선도·순서: 둘 다 HP 1 → 먼저 움직인 쪽이 이긴다(res=남은 쪽)
const H1 = { sd: (b, A, D) => { A.sethp(1); D.sethp(1); }, en: (st) => { st.a.currentHp = 1; st.b.currentHp = 1; } };
const H1notFullA = { sd: (b, A, D) => { A.sethp(A.maxhp - 1); D.sethp(1); }, en: (st) => { st.a.currentHp = st.a.maxHp - 1; st.b.currentHp = 1; } };
const TALON = (ab, abk) => m('Talonflame', '파이어로', ab, abk);
const SNORE2 = SNORE();
add('ord-gale-full', TALON('Gale Wings', '질풍날개'), SNORE2, 'Brave Bird', '브레이브버드', { sd: (b, A, D) => { D.sethp(1); }, en: (st) => { st.b.currentHp = 1; } }, 'Aqua Jet', '아쿠아제트');
add('ord-gale-notfull', TALON('Gale Wings', '질풍날개'), SNORE2, 'Brave Bird', '브레이브버드', { sd: (b, A, D) => { A.sethp(A.maxhp - 1); D.sethp(1); }, en: (st) => { st.a.currentHp = st.a.maxHp - 1; st.b.currentHp = 1; } }, 'Aqua Jet', '아쿠아제트');
add('ord-gale-nonflying', TALON('Gale Wings', '질풍날개'), SNORE2, 'Flare Blitz', '플레어드라이브', { sd: (b, A, D) => { D.sethp(1); }, en: (st) => { st.b.currentHp = 1; } }, 'Aqua Jet', '아쿠아제트');
add('ord-gale-ctl', TALON('Flame Body', '불꽃몸'), SNORE2, 'Brave Bird', '브레이브버드', { sd: (b, A, D) => { D.sethp(1); }, en: (st) => { st.b.currentHp = 1; } }, 'Aqua Jet', '아쿠아제트');
add('ord-gale-roost-like', TALON('Gale Wings', '질풍날개'), SNORE2, 'Tailwind', '순풍', { sd: (b, A, D) => { D.sethp(1); }, en: (st) => { st.b.currentHp = 1; } }, 'Aqua Jet', '아쿠아제트'); // 비행 변화기: 질풍날개 +1이 붙는가(예측 SD)
// 짓궂은마음·매직미러 (C2): 상태 확인 sA/sD
const LIEP = (ab, abk) => m('Liepard', '레파르다스', ab, abk);
const WHIM = (ab, abk) => m('Whimsicott', '엘풍', ab, abk);
add('pr-dark-immune', WHIM('Prankster', '짓궂은마음'), LIEP('Limber', '유연'), 'Will-O-Wisp', '도깨비불');
add('pr-dark-noprank', WHIM('Chlorophyll', '엽록소'), LIEP('Limber', '유연'), 'Will-O-Wisp', '도깨비불');
add('pr-nondark', WHIM('Prankster', '짓궂은마음'), SNORE(), 'Will-O-Wisp', '도깨비불');
add('pr-dark-bounce', LIEP('Prankster', '짓궂은마음'), m('Espeon', '에브이', 'Magic Bounce', '매직미러'), 'Will-O-Wisp', '도깨비불');
add('pr-dark-bounce-ctl', LIEP('Limber', '유연'), m('Espeon', '에브이', 'Magic Bounce', '매직미러'), 'Will-O-Wisp', '도깨비불');
// 배틀스위치
const AEGI = (ab, abk) => m('Aegislash', '킬가르도', ab, abk);
add('stance-spec', AEGI('Stance Change', '배틀스위치'), m('Vaporeon', '샤미드', 'Water Absorb', '저수'), 'Shadow Ball', '섀도볼');
add('stance-phys', AEGI('Stance Change', '배틀스위치'), SNORE(), 'Iron Head', '아이언헤드');
add('stance-ctl-phys', AEGI('Stance Change', '배틀스위치'), SNORE(), 'Iron Head', '아이언헤드');
// 날씨 속도: HP1 순서
const H1b = { sd: (b, A, D) => { A.sethp(1); D.sethp(1); b.field.setWeather('sunnyday', D); }, en: (st) => { st.a.currentHp = 1; st.b.currentHp = 1; st.weather = '쾌청'; } };
const H1c = { sd: (b, A, D) => { A.sethp(1); D.sethp(1); }, en: (st) => { st.a.currentHp = 1; st.b.currentHp = 1; } };
const H1s = { sd: (b, A, D) => { A.sethp(1); D.sethp(1); b.field.setWeather('snowscape', D); }, en: (st) => { st.a.currentHp = 1; st.b.currentHp = 1; st.weather = '눈'; } };
const VENU = (ab, abk) => m('Venusaur', '이상해꽃', ab, abk);
add('spd-chloro-sun', VENU('Chlorophyll', '엽록소'), GARCH('Rough Skin', '까칠한피부'), 'Energy Ball', '에너지볼', H1b, 'Earthquake', '지진');
add('spd-chloro-nosun', VENU('Chlorophyll', '엽록소'), GARCH('Rough Skin', '까칠한피부'), 'Energy Ball', '에너지볼', H1c, 'Earthquake', '지진');
add('spd-slush-snow', m('Beartic', '툰베어', 'Slush Rush', '눈치우기'), m('Pikachu', '피카츄', 'Static', '정전기'), 'Icicle Crash', '고드름떨구기', H1s, 'Thunderbolt', '10만볼트');
// 배틀스위치 다턴: seq=A가 쓸 기술 순번(1-based) 목록, mv2/mvk2=2번째 기술
const add2 = (id, a, d, mv, mvk, mv2, mvk2, seq, dmv, dmvk) => list.push({ id, a, d, mv, mvk, mv2, mvk2, seq, dmv, dmvk });
add2('stance-seq-blade-hit', AEGI('Stance Change', '배틀스위치'), SNORE(), 'Iron Head', '아이언헤드', "King's Shield", '킹실드', [1], 'Waterfall', '폭포오르기');
add2('stance-seq-shield-back', AEGI('Stance Change', '배틀스위치'), SNORE(), 'Iron Head', '아이언헤드', "King's Shield", '킹실드', [1, 2, 1], 'Waterfall', '폭포오르기');
add2('stance-seq-ks-first', AEGI('Stance Change', '배틀스위치'), SNORE(), 'Iron Head', '아이언헤드', "King's Shield", '킹실드', [2, 1], 'Waterfall', '폭포오르기');
add('ds-ironfist', m('Pawmot', '빠르모트', 'Iron Fist', '철주먹'), SNORE(), 'Double Shock', '전광쌍격');
add('ds-ctl', m('Pawmot', '빠르모트', 'Volt Absorb', '축전'), SNORE(), 'Double Shock', '전광쌍격');
add('ds-ctl-wild', m('Pawmot', '빠르모트', 'Volt Absorb', '축전'), SNORE(), 'Thunderbolt', '10만볼트');
module.exports = { list };
if (process.env.MATRIX) module.exports = { list: require('./matrix.json') };
