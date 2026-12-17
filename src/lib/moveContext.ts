import type { Ability } from "../types/ability";
import type { Item } from "../types/item";
import type { Move } from "../types/move";
import type { PokemonType } from "../types/pokemon-type";
import type { WeatherKind } from "../types/weather";
import type { FieldKind } from "../types/field";
import type { StatusCondition } from "../types/status";
import { resolveAbilityOffense, resolveAbilityDefense, resolveStabMultiplier } from "./abilityModifiers";
import { getEffectiveness } from "./typeEffectiveness";
import { needsLivingTarget } from "./fieldEffects";
import { getItemAttackStatMultiplier } from "./itemEffects";

/**
 * 기술 하나가 공격측→방어측으로 나갈 때 항상 필요한 배율/실효 기술을 한 번에 계산한다.
 * evaluateSlotMatchup(1턴 스냅샷 판정)과 배틀 엔진의 resolveAction(다중 턴 엔진)이
 * 둘 다 "특성 배율 + 타입 변경 + 자속 + 상대 타입 상성"을 똑같이 구해야 해서, 이 계산을
 * 한 곳으로 모아 양쪽이 재사용하게 만들었다 — Phase 1.5 문서에 적어뒀던 "evaluateSlotMatchup을
 * 재사용 가능하게 설계"를 실제로 지키는 지점.
 */
interface MoveContext {
  /** 특성으로 타입이 바뀌었으면(페어리스킨 등) 그 타입이 반영된 기술. 안 바뀌었으면 원본과 동일 */
  effectiveMove: Move;
  /** 공격측 특성이 이 기술에 주는 배율 (테크니션/모래의힘/메가런처 등) */
  abilityOffenseMultiplier: number;
  /** abilityOffenseMultiplier 중 공격 스탯 단계에 곱하는 몫(맹화류·선파워 — 스탯에 곱해 내림). 나머지는 위력 단계 */
  statOffenseMultiplier: number;
  /** 방어측 특성이 이 기술을 받을 때 주는 배율 (두꺼운지방 등) — finalDefenseMultiplier를 포함한 총 내구력 배율 */
  abilityDefenseMultiplier: number;
  /**
   * abilityDefenseMultiplier 중 "최종 보정" 단계에 곱해지는 몫(내구력 배율 형태: 하드록·필터 0.75 → 1/0.75,
   * 멀티스케일·복슬복슬·펑크록·파동의방호 데미지 ×0.5 → 2). 없으면 1.
   * 정수 데미지 공식은 총 배율 ÷ 이 값을 방어 스탯 단계에, 이 값을 최종 단계에 쓴다(2.4 B3 사례 ⑩, 2.5 D1-a).
   */
  finalDefenseMultiplier: number;
  /** 자속보정 배율. 기본 1.5, 적응력이면 2.0 */
  stabMultiplier: number;
  /** 상대 타입 상성 배율 (0/0.25/0.5/1/2/4). 기술에 타입이 없으면(필드기 등) 1 */
  typeEffectiveness: number;
  /** 타오르는불꽃/피뢰침처럼 방어측 특성(absorbsType)이 이 기술 타입을 통째로 무효화했으면 true */
  absorbedByDefenderAbility: boolean;
  /** 방음: 방어측이 이 소리 기술을 완전히 무효화했으면 true (데미지 0 + 상대 방향 효과 전부 차단) */
  blockedBySoundproof: boolean;
  /** 방탄: 방어측이 이 구슬·폭탄 기술을 완전히 무효화했으면 true (방음과 동일 처리) */
  blockedByBulletproof: boolean;
}

/** resolveMoveContext의 전투 상황 입력. 안 넘긴 값은 매치업 페이지 기본값(1턴 스냅샷) */
interface MoveContextOptions {
  weather?: WeatherKind;
  defenderItem?: Item;
  /** 맹화·급류·심록·벌레의알림(HP 1/3 이하 조건)용. 안 넘기면 풀피로 간주 */
  attackerHpFraction?: number;
  /** 독폭주(공격측 상태이상 조건)용. 안 넘기면 상태이상 없음으로 간주 */
  attackerStatus?: StatusCondition | null;
  /** 멀티스케일(HP 풀피 조건)용. 안 넘기면 풀피로 간주 */
  defenderHpIsFull?: boolean;
  /** 이상한비늘(상태이상 조건)용. 안 넘기면 상태이상 없음으로 간주 */
  defenderHasStatusCondition?: boolean;
  /** 풀모피(그래스필드 조건)용 현재 필드. 안 넘기면 필드 없음으로 간주 */
  field?: FieldKind;
  /**
   * 트랙 M4: 방어측이 지금 땅에 있는지(battle/grounding.ts isGrounded). 넘기면 땅 기술 면역을 이 값으로 정한다 —
   * 공중(비행·부유·풍선·전자부유)이면 면역, 땅(중력·떨어뜨리기·검은철구)이면 비행 타입이어도 맞는다. 안 넘기면 기존 판정.
   */
  defenderGrounded?: boolean;
  /** 전기구슬(종 한정 공격 스탯 배율)용 공격측 실효 도구·종 */
  attackerItem?: Item;
  attackerSpeciesId?: string;
  /** 슬로스타트 5턴이 지났으면 true. 안 넘기면 아직 절반 */
  attackerSlowStartOver?: boolean;
}

export function resolveMoveContext(
  attackerAbility: Ability | undefined,
  move: Move,
  defenderTypes: PokemonType[],
  defenderAbility: Ability | undefined,
  options: MoveContextOptions = {},
): MoveContext {
  // 원격(Showdown longreach.onModifyMove): 접촉 판정을 지운다. 엔진 피해·평가기·AI가 모두 이 함수를 지나고, 셸암즈의 물리 판정보다도 뒤다(8.3 D3-fix-98)
  if (attackerAbility?.movesIgnoreContact && move.makesContact) move = { ...move, makesContact: false };
  const { weather, defenderItem, attackerHpFraction, defenderHpIsFull = true, defenderHasStatusCondition = false, field, defenderGrounded, attackerItem, attackerSpeciesId, attackerStatus } = options;
  const abilityOffense = resolveAbilityOffense(attackerAbility, move, weather, attackerHpFraction, attackerStatus);
  const effectiveMove = abilityOffense.overrideMoveType ? { ...move, type: abilityOffense.overrideMoveType } : move;

  // 페어리오라(오라): 공격측·방어측 중 한쪽이라도 이 특성을 지녔고, 이 기술의 (타입 변경 반영 후)
  // 타입이 오라 타입과 같으면 위력 배율을 추가로 곱한다. 양쪽이 서로 다른 오라를 지녀도 타입만
  // 맞으면 각자 적용 — 곱으로 중첩한다.
  const auraMultiplier = effectiveMove.type
    ? [attackerAbility, defenderAbility].reduce(
        (acc, a) =>
          a?.auraMoveTypeMultiplier?.type === effectiveMove.type ? acc * a.auraMoveTypeMultiplier.multiplier : acc,
        1,
      )
    : 1;
  const abilityDefense = resolveAbilityDefense(defenderAbility, effectiveMove, defenderHpIsFull, defenderHasStatusCondition, field);
  let abilityDefenseMultiplier = abilityDefense.multiplier;
  const stabMultiplier = resolveStabMultiplier(attackerAbility);

  // 배짱처럼 특정 타입의 면역만 무시하는 특성(공격측)이거나, 검은철구처럼 방어측이 스스로 땅타입
  // 면역을 무시하는 도구를 지녔을 때. 방어측이 2타입이면 면역을 준 타입 쪽 배율만 1로 무시되고,
  // 다른 타입의 반감/약점 배율은 그대로 곱해진다(getEffectiveness에 위임 — 예: 고스트/독에게
  // 격투 → 0.5배, 고스트/악에게 격투 → 2배. 전체를 1배로 뭉개면 안 됨).
  const bypassImmunity =
    !!(effectiveMove.type && attackerAbility?.bypassesImmunityForTypes?.includes(effectiveMove.type)) ||
    (effectiveMove.type === "땅" && (defenderGrounded ?? !!defenderItem?.groundsHolder));

  // 타오르는불꽃/피뢰침: bypassImmunity(공격측이 상대 면역을 무시)와 정반대로, 방어측이 원래
  // 없던 면역을 스스로 얻는다. 상성표를 거치지 않고 무조건 0배로 덮어쓴다 — 카테고리 무관(상태이상
  // 기술도 흡수). 틀깨기류(공격측이 방어측 특성 자체를 무시)는 아직 이 로스터에 없어 충돌을
  // 고려하지 않았다(Phase 5 §1 잔여 항목, 나중에 붙이면 여기서 우선순위를 다시 봐야 함).
  // 8.3 D3-fix-47 E8-22: 흡수는 "사용자 이외의 포켓몬을 겨냥한 기술"(데미지 기술 ∪ 상대 대상 변화기)에만 반응한다 — 날씨·필드·설치물·자기 대상 기술은 제외(Showdown `onTryHit`).
  const absorbedByDefenderAbility = !!(effectiveMove.type && effectiveMove.type === defenderAbility?.absorbsType?.type && needsLivingTarget(effectiveMove));
  // 부유: 방어측이 원래 없던 면역을 스스로 얻는다(bypassImmunity와 반대 방향). bypassImmunity가
  // 이미 참이면(배짱류·검은철구) 이 면역은 뚫린 것으로 취급 — 위 두 경로가 이 필드보다 우선한다.
  // 풍선(Item.grantsGroundImmunity)도 같은 축의 땅타입 한정 버전 — 터지면(배틀 엔진이
  // 데미지를 준 뒤 소모) 다음 판정부터는 자연히 이 조건이 꺼진다.
  const grantsImmunity =
    effectiveMove.type === "땅" && defenderGrounded !== undefined
      ? !defenderGrounded
      : !!(
          effectiveMove.type &&
          (defenderAbility?.grantsImmunityToTypes?.includes(effectiveMove.type) ||
            (effectiveMove.type === "땅" && defenderItem?.grantsGroundImmunity)) &&
          !bypassImmunity
        );
  // 프리즈드라이: 상대가 이 타입이면 그 타입 칸만 이 배율로 치환하고, 나머지 타입은 상성표대로
  // 곱한다(물/풀 → 2×2=4배, 물/불꽃 → 2×0.5=1배). 단, 방어측이 스스로 얻은 완전 면역
  // (absorbsType·grantsImmunityToTypes)이 이미 걸려있으면 면역이 우선이다. 프리즈드라이는 얼음
  // 타입 기술이라 이 면역은 얼음 타입을 막는 특성이 있을 때만 해당한다(저수는 물 기술 전용이라 무관).
  const override = effectiveMove.overridesTypeEffectivenessFor;
  const typeEffectivenessOverride =
    !absorbedByDefenderAbility && !grantsImmunity && override && defenderTypes.includes(override.type)
      ? override.effectiveness *
        (effectiveMove.type
          ? getEffectiveness(effectiveMove.type, defenderTypes.filter((t) => t !== override.type), { bypassImmunity })
          : 1)
      : undefined;

  // 방음: 소리 기술(classification "소리")은 데미지기·변화기 모두 방어측에게 통하지 않는다.
  const blockedBySoundproof = !!(
    defenderAbility?.blocksSound && (effectiveMove.classification ?? []).includes("소리")
  );
  // 방탄: 구슬·폭탄 기술(tags "구슬"/"폭탄")은 데미지기·변화기 모두 방어측에게 통하지 않는다.
  const blockedByBulletproof = !!(
    defenderAbility?.blocksBallBomb &&
    (effectiveMove.tags ?? []).some((t) => t === "구슬" || t === "폭탄")
  );

  const typeEffectiveness = absorbedByDefenderAbility
    ? 0
    : grantsImmunity
      ? 0
      : blockedBySoundproof || blockedByBulletproof
        ? 0
        : typeEffectivenessOverride !== undefined
          ? typeEffectivenessOverride
          : effectiveMove.type
            ? getEffectiveness(effectiveMove.type, defenderTypes, { bypassImmunity }) *
              (effectiveMove.additionalType
                ? getEffectiveness(effectiveMove.additionalType, defenderTypes, { bypassImmunity })
                : 1)
            : 1;

  // 하드록/필터/프리즘아머: 효과가 굉장한(상성 > 1) 공격이면 데미지를 이 배율(0.75)로 줄인다.
  // abilityDefenseMultiplier는 "내구력 배율"이라 데미지는 그 역수 — 데미지 ×0.75 = 내구력 ÷0.75.
  let finalDefenseMultiplier = abilityDefense.finalMultiplier;
  if (defenderAbility?.reducesSuperEffectiveDamageMultiplier !== undefined && typeEffectiveness > 1) {
    const superEffectiveShare = 1 / defenderAbility.reducesSuperEffectiveDamageMultiplier;
    finalDefenseMultiplier *= superEffectiveShare;
    abilityDefenseMultiplier *= superEffectiveShare;
  }

  // 슬로스타트는 도구 배율과 같은 자리(공격 스탯) — 바디프레스·속임수도 분류가 물리면 절반
  const slowStart = attackerAbility?.slowStart && !options.attackerSlowStartOver && effectiveMove.category === "physical" ? 0.5 : 1;
  const itemStat = getItemAttackStatMultiplier(attackerItem, attackerSpeciesId, effectiveMove.category) * slowStart;
  return {
    effectiveMove,
    abilityOffenseMultiplier: abilityOffense.multiplier * auraMultiplier * itemStat,
    statOffenseMultiplier: abilityOffense.statMultiplier * itemStat,
    abilityDefenseMultiplier,
    finalDefenseMultiplier,
    stabMultiplier,
    typeEffectiveness,
    absorbedByDefenderAbility,
    blockedBySoundproof,
    blockedByBulletproof,
  };
}
