import { type Ability } from "@/types/ability";
import { type Item } from "@/types/item";
import { type Move } from "@/types/move";
import { accuracyNumerator, computeHitChance, computePerHitChance, GRAVITY_ACCURACY_NUMERATOR } from "@/lib/accuracyCrit";
import { getItemAccuracyFactors } from "@/lib/itemEffects";
import { hasVolatile } from "@/lib/volatileConditions";
import { activeWeather, isSemiInvulnerable, type BattleFighterState, type BattleState } from "./state";

/**
 * 상대가 숨어 있고(공중날기 등) 뚫을 수단이 없는가 — 노가드(어느 쪽이든)·록온은 뚫는다(Showdown Invulnerability 이벤트, 8.6 A3).
 * 기술별 예외(bypassesHiding·독 타입 맹독)는 rollHit이 따로 본다.
 */
export function isOutOfReach(
  attacker: BattleFighterState, attackerAbility: Ability | undefined, defender: BattleFighterState, defenderAbility: Ability | undefined,
): boolean {
  return isSemiInvulnerable(defender) && !attackerAbility?.alwaysHits && !defenderAbility?.alwaysHits && !hasVolatile(attacker.volatile, "lockOn");
}

interface BattleHitChanceInput {
  state: BattleState;
  attacker: BattleFighterState;
  defender: BattleFighterState;
  /** 타입/분류 변경까지 반영된 실효 기술 */
  move: Move;
  /** 의욕 판정에 쓸 분류. 생략하면 move.category (실전 엔진은 변경 전 원래 기술의 분류를 넘긴다) */
  hustleCategory?: Move["category"];
  attackerAbility: Ability | undefined;
  /** 틀깨기 반영 후의 방어측 특성 */
  defenderAbility: Ability | undefined;
  attackerItem: Item | undefined;
  defenderItem: Item | undefined;
  attackerMovesSecond: boolean;
  /** true면 연속기 2타째 이후(트리플악셀·찍찍베기)의 적중 확률(소수 랭크·정수일 때만 보정·올림, 8.3 D3-fix-8) */
  perHit?: boolean;
}

/**
 * 독 타입이 쓰는 맹독은 필중이고 무적 상태(구멍파기 1턴째 등)도 통과한다(Showdown hitStepAccuracy·hitStepInvulnerabilityEvent, 8.3 D3-fix-7).
 * 사용자 타입은 현재 타입(물붓기 등으로 바뀐 값 포함). 명중 판정(computeBattleHitChance)과 무적 판정(preHitEffects)이 이 한 함수를 쓴다.
 */
export function toxicNeverMisses(attacker: BattleFighterState, move: Move): boolean {
  return move.id === "맹독" && attacker.types.includes("독");
}

/**
 * 실전 명중 확률(0~1). 반드시 명중하면 null. 실전 엔진(preHitEffects)과 배틀 AI가 같은 계산을 쓴다.
 *  - 배율: 반짝가루(방어측 0.9)·광각렌즈(1.1)·포커스렌즈(후공 시 1.2)·모래숨기/눈숨기(날씨 조건부 0.8)·
 *    갈지자걸음(방어측 혼란 시 0.5)·복안(1.3)·의욕(물리 0.8)을 전부 한 배율로 곱한다.
 *  - 날카로운눈·발광·천진(사용자)·성스러운칼류: 상대 회피 랭크를 음수까지 통째로 0으로 본다(Showdown `ignoreEvasion`·천진 `onAnyModifyBoost`, 8.3 D3-fix-65).
 *    천진(방어자)은 사용자의 명중 랭크만 0으로 보고 방어자 자신의 회피는 그대로 쓴다. `ignoresOpponentStatStagesInDamage`는 이름과 달리 명중·회피도 포함한다.
 *  - 노가드(어느 한쪽)·플라잉프레스 vs 작아지기를 쓴 상대(`minimized`, 교체하면 사라짐): 필중.
 */
export function computeBattleHitChance(input: BattleHitChanceInput): number | null {
  const { state, attacker, defender, move, attackerAbility, defenderAbility, attackerItem, defenderItem, attackerMovesSecond } =
    input;
  const hustleCategory = input.hustleCategory === undefined ? move.category : input.hustleCategory;
  const weatherAccuracyBoost = defenderAbility?.weatherOpponentAccuracyMultiplier;
  const hustleAccuracyMultiplier =
    hustleCategory === "physical" && attackerAbility?.hustlePhysicalAccuracyMultiplier !== undefined
      ? attackerAbility.hustlePhysicalAccuracyMultiplier
      : 1;
  const tangledFeetMultiplier =
    defenderAbility?.confusedOpponentAccuracyMultiplier !== undefined && hasVolatile(defender.volatile, "confusion")
      ? defenderAbility.confusedOpponentAccuracyMultiplier
      : 1;
  // 보정 순서(Showdown 우선도): 중력 → 복안·의욕·모래숨기·눈숨기·갈지자걸음 → 렌즈류·반짝가루. 값은 소스의 4096분율 분자(8.3 D3-fix-8)
  const accuracyNumerators = [
    ...(state.gravityTurnsRemaining !== undefined ? [GRAVITY_ACCURACY_NUMERATOR] : []), // 중력(트랙 M4) ×5/3 — 소스는 6840
    ...[
      attackerAbility?.userAccuracyMultiplier ?? 1, // 복안
      hustleAccuracyMultiplier,
      weatherAccuracyBoost && weatherAccuracyBoost.weather === activeWeather(state) ? weatherAccuracyBoost.multiplier : 1, // 모래숨기·눈숨기
      tangledFeetMultiplier,
    ]
      .filter((m) => m !== 1)
      .map(accuracyNumerator),
    ...getItemAccuracyFactors(attackerItem, defenderItem, attackerMovesSecond).map(accuracyNumerator),
  ];
  const effectiveDefenderEvasion =
    attackerAbility?.ignoresOpponentEvasionBoost || attackerAbility?.ignoresOpponentStatStagesInDamage || move.ignoresDefenderStatStagesInDamage
      ? 0
      : defender.accuracyStages.evasion;
  const effectiveAttackerAccuracy = defenderAbility?.ignoresOpponentStatStagesInDamage ? 0 : attacker.accuracyStages.accuracy;
  const minimizeBonusActive = !!(move.bonusVsMinimize && defender.minimized);
  if (attackerAbility?.alwaysHits || defenderAbility?.alwaysHits || minimizeBonusActive || toxicNeverMisses(attacker, move)) return null;
  // 눈보라(눈)·번개·폭풍(비): 해당 날씨면 필중. 날씨 무효 특성이면 activeWeather가 undefined라 적용되지 않는다.
  if (move.alwaysHitsInWeather && move.alwaysHitsInWeather === activeWeather(state)) return null;
  // 록온(트랙 M6): 다음 기술은 반드시 맞는다(일격기 포함)
  if (hasVolatile(attacker.volatile, "lockOn")) return null;
  // 일격기(트랙 M5): 명중 30% 고정(레벨 50 동일 가정) — 명중·회피 랭크와 명중 보정을 받지 않는다. 절대영도는 얼음 타입이
  // 아닌 사용자면 20%.
  if (move.oneHitKo) {
    const reduced = move.oneHitKo.accuracyUnlessUserType;
    const accuracy = reduced && !attacker.types.includes(reduced.type) ? reduced.accuracy : (move.accuracy ?? 30);
    return accuracy / 100;
  }
  // 폭풍: 쾌청이면 명중률 수치가 50이 된다(그 위에 랭크·보정이 곱해진다). 날씨 무효면 activeWeather가 undefined.
  const weatherAcc = move.accuracyInWeather;
  const baseAccuracy = weatherAcc && weatherAcc.weather === activeWeather(state) ? weatherAcc.accuracy : move.accuracy;
  const compute = input.perHit ? computePerHitChance : computeHitChance;
  return compute(baseAccuracy, effectiveAttackerAccuracy, effectiveDefenderEvasion, accuracyNumerators);
}
