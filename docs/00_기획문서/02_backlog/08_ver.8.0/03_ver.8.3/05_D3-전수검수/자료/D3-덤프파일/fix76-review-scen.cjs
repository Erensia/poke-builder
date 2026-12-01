// fix-76 검수 장면 — 카리열매(Chilan) 규칙·경계, 다른 반감 열매 대타 경로
const ab = { 먹보: "gluttony", 배짱: "scrappy", 페어리스킨: "pixilate", 숙성: "ripen", 긴장감: "unnerve", 틈새포착: "infiltrator" };
const AB = (k) => [k, ab[k]];
const M = (sp, a, moves, item = null, extra = {}) => ({ sp, ab: AB(a), moves, item, ...extra });
const SNOR = ["잠만보", "Snorlax"], GAR = ["한카리아스", "Garchomp"], CORV = ["아머까오", "Corviknight"], AGG = ["보스로라", "Aggron"],
  GEN = ["팬텀", "Gengar"], META = ["메타그로스", "Metagross"];
const SPL = ["잠꼬대", "Sleep Talk"], HV = ["하이퍼보이스", "Hyper Voice"], FAC = ["객기", "Facade"], EQ = ["지진", "Earthquake"],
  DH = ["더블어택", "Double Hit"], SF = ["분노의앞니", "Super Fang"], END = ["죽기살기", "Endeavor"], SUB = ["대타출동", "Substitute"],
  FT = ["화염방사", "Flamethrower"];
const CH = ["카리열매", "Chilan Berry"], OC = ["오카열매", "Occa Berry"];
const S = [];
const ctl = (moves = [SPL]) => M(SNOR, "먹보", moves);
const pair = (id, atk, defSp, defAb, plan, extra = {}, defMoves = [SPL], item = CH) => {
  S.push({ id, a: [atk, ctl()], d: [M(defSp, defAb, defMoves, item), ctl()], plan, acc6: true, ...extra });
  S.push({ id: id + "-ctl", a: [atk, ctl()], d: [M(defSp, defAb, defMoves, null), ctl()], plan, acc6: true, ...extra });
};
const G = (moves, a = "먹보", extra = {}) => M(GAR, a, moves, null, extra);
pair("c1-hv-snorlax", G([HV]), SNOR, "먹보", [[0, 0]]);
pair("c1b-facade-snorlax", G([FAC]), SNOR, "먹보", [[0, 0]]);
pair("c2-hv-corv(x0.5)", G([HV]), CORV, "먹보", [[0, 0]]);
pair("c2b-hv-aggron(x0.25)", G([HV]), AGG, "먹보", [[0, 0]]);
pair("c3-hv-gengar(immune)", G([HV]), GEN, "먹보", [[0, 0]]);
pair("c3b-scrappy-hv-gengar", G([HV], "배짱"), GEN, "먹보", [[0, 0]]);
pair("c4-eq-snorlax(non-normal)", G([EQ]), SNOR, "먹보", [[0, 0]]);
pair("c5-doublehit", G([DH]), SNOR, "먹보", [[0, 0]]);
pair("c6-sub-facade", G([SPL, FAC]), SNOR, "먹보", [[0, 1], [1, 0]], {}, [SPL, SUB]);
pair("c6b-sub-hv(sound)", G([SPL, HV]), SNOR, "먹보", [[0, 1], [1, 0]], {}, [SPL, SUB]);
pair("c6c-sub-facade-infiltrator", G([SPL, FAC], "틈새포착"), SNOR, "먹보", [[0, 1], [1, 0]], {}, [SPL, SUB]);
pair("c7-pixilate-hv", G([HV], "페어리스킨"), SNOR, "먹보", [[0, 0]]);
pair("c8-ripen", G([HV]), SNOR, "숙성", [[0, 0]]);
pair("c9-unnerve", G([HV], "긴장감"), SNOR, "먹보", [[0, 0]]);
pair("c10-superfang", G([SF]), SNOR, "먹보", [[0, 0]]);
pair("c11-endeavor", G([END], "먹보", { half: true }), SNOR, "먹보", [[0, 0]]);
pair("o1-occa-sub-flamethrower", G([SPL, FT]), META, "먹보", [[0, 1], [1, 0]], {}, [SPL, SUB], OC);
pair("o2-occa-flamethrower", G([FT]), META, "먹보", [[0, 0]], {}, [SPL], OC);
module.exports = { S };
