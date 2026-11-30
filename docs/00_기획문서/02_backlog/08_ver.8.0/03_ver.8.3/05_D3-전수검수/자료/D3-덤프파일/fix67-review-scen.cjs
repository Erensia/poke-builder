// fix-67 검수 공통 장면: [라벨, 공격자[ko,en], 기술[ko,en], 도구[ko,en]|null, 방어자[ko,en], 방어자 특성[ko,en], 방어자 기술[ko,en], 보유특성 위치("a"|"d"), 옵션]
const PERR = ["나이킹", "Perrserker"], SNOR = ["잠만보", "Snorlax"], THICK = ["두꺼운지방", "Thick Fat"], SPL = ["잠꼬대", "Sleep Talk"];
const S = [
  ["아이언헤드", PERR, ["아이언헤드", "Iron Head"], null, SNOR, THICK, SPL, "a"],
  ["불릿펀치(설계서 ②)", PERR, ["불릿펀치", "Bullet Punch"], null, SNOR, THICK, SPL, "a"],
  ["화염방사(설계서 ③)", PERR, ["화염방사", "Flamethrower"], null, SNOR, THICK, SPL, "a"],
  ["러스터캐논(특수)", PERR, ["러스터캐논", "Flash Cannon"], null, SNOR, THICK, SPL, "a"],
  ["철제광선", PERR, ["철제광선", "Steel Beam"], null, SNOR, THICK, SPL, "a"],
  ["아이언테일", PERR, ["아이언테일", "Iron Tail"], null, SNOR, THICK, SPL, "a"],
  ["자이로볼 vs 한카리아스", PERR, ["자이로볼", "Gyro Ball"], null, ["한카리아스", "Garchomp"], ["까칠한피부", "Rough Skin"], SPL, "a"],
  ["헤비봄버 vs 피카츄", PERR, ["헤비봄버", "Heavy Slam"], null, ["피카츄", "Pikachu"], ["정전기", "Static"], SPL, "a"],
  ["메탈버스트(드래곤크루 받고)", PERR, ["메탈버스트", "Metal Burst"], null, ["한카리아스", "Garchomp"], ["까칠한피부", "Rough Skin"], ["드래곤클로", "Dragon Claw"], "a"],
  ["아이언헤드 + 금속코트", PERR, ["아이언헤드", "Iron Head"], ["금속코트", "Metal Coat"], SNOR, THICK, SPL, "a"],
  ["아이언헤드 + 생명의구슬", PERR, ["아이언헤드", "Iron Head"], ["생명의구슬", "Life Orb"], SNOR, THICK, SPL, "a"],
  ["러스터캐논 + 금속코트", PERR, ["러스터캐논", "Flash Cannon"], ["금속코트", "Metal Coat"], SNOR, THICK, SPL, "a"],
  ["아이언헤드 vs 픽시(약점)", PERR, ["아이언헤드", "Iron Head"], null, ["픽시", "Clefable"], ["매직가드", "Magic Guard"], SPL, "a"],
  ["아이언헤드 vs 리자몽(반감)", PERR, ["아이언헤드", "Iron Head"], null, ["리자몽", "Charizard"], ["선파워", "Solar Power"], SPL, "a"],
  ["섀도클로(비강철)", PERR, ["섀도클로", "Shadow Claw"], null, ["한카리아스", "Garchomp"], ["까칠한피부", "Rough Skin"], SPL, "a"],
  ["상대가 강철정신: 메타그로스 아이언헤드", ["메타그로스", "Metagross"], ["아이언헤드", "Iron Head"], null, PERR, null, SPL, "d"],
];
module.exports = S;
