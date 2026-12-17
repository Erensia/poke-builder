import { modify4096 } from "./damageFormula";
import { POKEMON, getItem } from "./data";
import { dexNumberOf } from "./dexOrder";
import type { Item } from "../types/item";
import type { Move } from "../types/move";
import type { StatusCondition } from "../types/status";
import type { AccuracyEvasionStages, StatStages } from "../types/battleStats";

/**
 * 탁쳐서떨구기 위력 배율(8.3 D3-fix-79). 엔진·평가기 공용.
 */
export function getKnockOffPowerMultiplier(move: Move, item: Item | undefined, consumed = false, holderPokemonId?: string): number {
  if (!move.targetItemPowerMultiplier || !item || consumed || (holderPokemonId ? isOwnMegaStone(holderPokemonId, item.id) : item.category === "mega-stone")) return 1;
  return move.targetItemPowerMultiplier;
}

/**
 * 8.3 D3-fix-110(S17): 그 종의 메가스톤만 뺏기지 않는다(Showdown 메가스톤 onTakeItem: `megaStone[baseSpecies.baseSpecies]`).
 * 종은 도감 번호로 묶는다 — 알로라라이츄의 라이츄나이트X·가라르야도란의 야도란나이트도 보호. 변신은 원래 종(slot.pokemonId)으로 본다.
 */
export function isOwnMegaStone(pokemonId: string, itemId: string | null | undefined): boolean {
  if (!itemId || getItem(itemId)?.category !== "mega-stone") return false;
  const owner = POKEMON.find((p) => p.megaEvolutions?.some((m) => m.megaStone === itemId));
  if (!owner) return false;
  const dex = dexNumberOf(pokemonId);
  return owner.id === pokemonId || (dex !== undefined && dex === dexNumberOf(owner.id));
}

/** 메트로놈: 연속 같은 기술 스트릭에 따른 위력 배율. streak=1(첫 사용)이면 아직 보너스 없음(1배) */
function consecutiveSameMoveMultiplier(item: Item | undefined, streak: number): number {
  if (!item?.consecutiveSameMoveMultiplier || streak <= 1) return 1;
  const { perStreak, max } = item.consecutiveSameMoveMultiplier;
  return Math.min(max, 1 + perStreak * (streak - 1));
}

/**
 * 공격측이 지닌 도구가 이번 기술에 주는 "위력 단계" 배율 — 실크스카프류(타입 일치)·힘의머리띠/박식안경(분류 일치).
 * 기본 데미지 안에서 위력에 곱해진다(2.4 B3 사례 ⑨ 용의이빨).
 */
export function getItemBasePowerMultiplier(item: Item | undefined, move: Move): number {
  if (!item) return 1;
  let multiplier = 1;
  if (item.moveTypeMultiplier && move.type === item.moveTypeMultiplier.type) {
    multiplier *= item.moveTypeMultiplier.multiplier;
  }
  if (item.moveCategoryMultiplier && move.category === item.moveCategoryMultiplier.category) {
    multiplier *= item.moveCategoryMultiplier.multiplier;
  }
  return multiplier;
}

/**
 * 공격측이 지닌 도구가 "최종 보정" 단계에 주는 배율 — 생명의구슬(전체)·달인의띠(효과가 굉장했을 때)·메트로놈(연속 사용).
 * 상성까지 끝난 데미지에 곱해진다(2.4 B3 사례 ① 생명의구슬; 달인의띠·메트로놈은 같은 단계로 두되 미확인).
 */
export function getItemFinalMultiplier(
  item: Item | undefined,
  typeEffectiveness: number,
  sameMoveStreak: number,
): number {
  if (!item) return 1;
  let multiplier = 1;
  if (item.powerMultiplier) multiplier *= item.powerMultiplier;
  if (item.superEffectiveMultiplier && typeEffectiveness >= 2) multiplier *= item.superEffectiveMultiplier;
  multiplier *= consecutiveSameMoveMultiplier(item, sameMoveStreak);
  return multiplier;
}

/**
 * 공격측이 지닌 도구가 이번 기술에 주는 총 배율(위력 단계 × 최종 보정). 곱한 값만 필요한 결정력·AI 근사식이 쓴다 —
 * 정수 데미지 공식은 getItemBasePowerMultiplier / getItemFinalMultiplier를 따로 쓴다.
 */
export function getItemOffenseMultiplier(
  item: Item | undefined,
  move: Move,
  typeEffectiveness: number,
  sameMoveStreak: number,
): number {
  return getItemBasePowerMultiplier(item, move) * getItemFinalMultiplier(item, typeEffectiveness, sameMoveStreak);
}

/**
 * 방어측이 지닌 나무열매(카리열매 등 18종)가 이번 피격에 주는 방어 배율. 타입이 일치하고
 * 상성이 2배 이상("효과가 굉장하다")이며 아직 안 쓴 상태일 때만 데미지를 반감시킨다. 카리열매(노말)만 예외로 상성과 무관하게(면역 제외) 발동한다.
 * bulkMultiplier는 데미지 공식에서 나누는 값이라, 데미지를 반으로 줄이려면 2를 반환해야 한다.
 * 실제로 소모됐는지는 consumed로 알려준다 — 호출부가 BattleFighterState.itemConsumed를 갱신해야 한다.
 */
/**
 * 명중률 전용 배율 배선 — 랭크(accuracyStages)와 별개로 적용하는 특성/도구 배율 중 도구 쪽(8.3 D3-fix-8부터 곱이 아니라 배율 목록).
 * 광각렌즈(공격측, 항상)·포커스렌즈(공격측, 이번 턴 상대보다 늦게 움직일 때만)·반짝가루(방어측,
 * 상대가 자신에게 쓰는 기술 한정). 공격측 도구와 방어측 도구가 같은 판정에 동시에 걸리는 경우가 있어 목록으로 돌려주고,
 * 호출부(hitChance.ts)가 4096분율 분자로 바꿔 체인으로 곱한다.
 */
export function getItemAccuracyFactors(
  attackerItem: Item | undefined,
  defenderItem: Item | undefined,
  attackerMovesSecond: boolean,
): number[] {
  const factors: number[] = [];
  if (attackerItem?.accuracyMultiplier) factors.push(attackerItem.accuracyMultiplier);
  if (attackerItem?.accuracyMultiplierWhenMovingSecond && attackerMovesSecond) factors.push(attackerItem.accuracyMultiplierWhenMovingSecond);
  if (defenderItem?.opponentAccuracyMultiplier) factors.push(defenderItem.opponentAccuracyMultiplier);
  return factors;
}

/** 큰뿌리(Item.drainHealMultiplier)가 없으면 1배 그대로 */
export function getDrainHealMultiplier(item: Item | undefined): number {
  return item?.drainHealMultiplier ?? 1;
}

/**
 * 큰뿌리 대상 회복(흡수 기술·뿌리박기·아쿠아링·씨뿌리기·힘흡수 회복)의 최종 회복량(8.3 D3-fix-32, Showdown `heal` → `bigroot.onTryHeal`):
 * 회복량을 먼저 `trunc`하고, 큰뿌리면 ×5324/4096(0.5 내림). AI 흡수 추정은 연속 기대값이라 이 함수 대신 `getDrainHealMultiplier`를 쓴다.
 */
export function healWithBigRoot(amount: number, item: Item | undefined): number {
  const base = Math.trunc(amount);
  return item?.drainHealMultiplier ? modify4096(base, item.drainHealMultiplier, "final") : base;
}

/**
 * 리샘열매 등 7종 — 대상이 이 도구가 커버하는 주 상태이상에 걸리는 "그 순간" 치료하고 소모된다.
 * 이미 소모됐거나, 상태이상이 없거나, 이 도구가 커버하는 상태이상이 아니면 아무 일도 없다.
 */
export function getStatusCureBerryResult(
  item: Item | undefined,
  status: StatusCondition | null,
  alreadyConsumed: boolean,
): boolean {
  if (alreadyConsumed || !status || !item?.curesStatusOnInflict) return false;
  return item.curesStatusOnInflict.includes(status);
}

/** 시몬열매 — 혼란에 걸리는 순간 치료하고 소모된다 */
export function getConfusionCureBerryResult(item: Item | undefined, alreadyConsumed: boolean): boolean {
  return !alreadyConsumed && !!item?.curesConfusionOnInflict;
}

/**
 * 멘탈허브 — 헤롱헤롱·도발·사슬묶기·앙코르 중 하나가 걸리는 순간 치료하고 소모된다.
 * 시몬열매(혼란)와 완전히 같은 축이지만 나무열매가 아니라 별도 도구라 긴장감(preventsOpponentBerries)의
 * 영향을 받지 않는다 — 호출부에서 나무열매 차단 플래그와 무관하게 이 함수만 확인한다.
 */
export function getMentalHerbCureResult(item: Item | undefined, alreadyConsumed: boolean): boolean {
  return !alreadyConsumed && !!item?.curesMentalVolatilesOnInflict;
}

/**
 * 자뭉열매(1/4 회복)·오랭열매(고정 10 회복) — 체력이 최대 HP 1/2 이하가 되면 1회 자동 발동한다.
 * 두 도구 다 healsBelowHalfHp* 계열 필드 중 하나만 갖고 있어서 겹칠 일은 없다.
 * (본가에서 먹보가 바꾸는 게 이 1/4→1/2 문턱인데, 이 게임은 baseline이 이미 1/2이라 먹보는 사실상 무배선.)
 * ripen(숙성)이면 회복량이 2배가 된다.
 */
export function getHpThresholdBerryHeal(
  item: Item | undefined,
  currentHp: number,
  maxHp: number,
  alreadyConsumed: boolean,
  ripen = false,
): number {
  if (alreadyConsumed || currentHp <= 0 || currentHp > maxHp / 2) return 0;
  const mult = ripen ? 2 : 1;
  if (item?.healsBelowHalfHpDenominator) return Math.floor(maxHp / item.healsBelowHalfHpDenominator) * mult;
  if (item?.healsBelowHalfHpFlat) return item.healsBelowHalfHpFlat * mult;
  return 0;
}

export function getBerryDefenseResult(
  item: Item | undefined,
  moveType: string | null,
  typeEffectiveness: number,
  alreadyConsumed: boolean,
  ripen = false,
): { bulkMultiplier: number; consumed: boolean } {
  if (!item?.resistsSuperEffectiveType || alreadyConsumed) return { bulkMultiplier: 1, consumed: false };
  // 카리열매(노말)는 상성과 무관하게 발동한다(Showdown chilanberry — typeMod 조건 없음). 단 면역(상성 0)은 피해가 없으니 먹지 않는다(8.3 D3-fix-76 R3).
  const needed = item.resistsSuperEffectiveType === "노말" ? typeEffectiveness > 0 : typeEffectiveness >= 2;
  if (moveType !== item.resistsSuperEffectiveType || !needed) {
    return { bulkMultiplier: 1, consumed: false };
  }
  // 자바열매류는 데미지 1/2 경감(내구력 배율 2). 숙성이면 데미지 1/4로(내구력 배율 4).
  return { bulkMultiplier: ripen ? 4 : 2, consumed: true };
}

/** 하양허브: 지닌 쪽의 랭크(명중·회피 포함 7종)가 하나라도 마이너스면(자신이 내렸든 상대가 내렸든) 발동 후보가 된다 */
export function shouldTriggerWhiteHerb(
  item: Item | undefined,
  stages: StatStages,
  accuracyStages: AccuracyEvasionStages,
  alreadyConsumed: boolean,
): boolean {
  if (alreadyConsumed || !item?.restoresLoweredStatsOnce) return false;
  return Object.values(stages).some((v) => v < 0) || accuracyStages.accuracy < 0 || accuracyStages.evasion < 0;
}

/**
 * 기합의띠(최대 HP 상태에서만, 1회)·기합의머리띠(조건 없이 매번 확률) 판정. 이번 데미지로
 * 정확히(또는 그 이상) 기절할 상황에서만 호출한다 — preHp는 이번 데미지를 받기 직전 HP.
 * survives면 호출부가 currentHp를 1로 clamp해야 하고, consumes면 itemConsumed를 세워야 한다.
 */
export function getEnduranceResult(
  item: Item | undefined,
  preHp: number,
  maxHp: number,
  alreadyConsumed: boolean,
  random: () => number,
): { survives: boolean; consumes: boolean } {
  if (item?.survivesLethalAtFullHpOnce && !alreadyConsumed && preHp === maxHp) {
    return { survives: true, consumes: true };
  }
  if (item?.survivesLethalChance && random() * 100 < item.survivesLethalChance) {
    return { survives: true, consumes: false };
  }
  return { survives: false, consumes: false };
}

/** 구애스카프(1.5)·검은철구(0.5) 등 실효 스피드 배율. 없으면 1배 */
export function getItemSpeedMultiplier(item: Item | undefined): number {
  return item?.speedMultiplier ?? 1;
}

/** 전기구슬: 종 한정 공격 스탯 배율. 분류가 물리면 공격, 특수면 특공(바디프레스·속임수도 분류 기준 — Showdown getDamage). 종은 slot.pokemonId(변신 무관) */
export function getItemAttackStatMultiplier(item: Item | undefined, holderSpeciesId: string | undefined, category: Move["category"]): number {
  // 구애머리띠·구애안경: 바디프레스·속임수도 분류 기준이다 — Showdown은 스탯 값(바디프레스면 방어)을 구한 뒤 이벤트를 분류(Atk/SpA)로 다시 정한다(8.5 N4 R1)
  const m = item?.statMultiplier;
  if (m) return m.stat === (category === "special" ? "spa" : "atk") ? m.multiplier : 1;
  const b = item?.attackStatMultiplierForSpecies;
  if (!b || !holderSpeciesId || !b.speciesIds.includes(holderSpeciesId)) return 1;
  return b.stats.includes(category === "special" ? "spa" : "atk") ? b.multiplier : 1;
}

/**
 * 초점렌즈: 급소율 랭크에 항상 더해지는 보너스. 대파(critStageBonusForSpecies)는 종족이 목록에
 * 있을 때만 더해진다 — holderSpeciesId를 안 넘기면(매치업 페이지 등) 그 보너스는 적용 안 된다.
 */
export function getItemCritStageBonus(item: Item | undefined, holderSpeciesId?: string): number {
  const speciesBonus =
    holderSpeciesId && item?.critStageBonusForSpecies?.speciesIds.includes(holderSpeciesId)
      ? item.critStageBonusForSpecies.bonus
      : 0;
  return (item?.critStageBonus ?? 0) + speciesBonus;
}

/** 돌격조끼: 이 기술이 실제로 때리는 방어 스탯(특방)에 곱하는 배율. 사이코쇼크류처럼 특수기가 물리 방어를 치면 안 붙는다 */
export function getItemDefenseStatMultiplier(item: Item | undefined, defenseStat: "def" | "spd"): number {
  return item?.statMultiplier?.stat === defenseStat ? item.statMultiplier.multiplier : 1;
}
