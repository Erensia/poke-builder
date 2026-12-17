import type { PokemonType } from "../types/pokemon-type";
import type { FieldKind } from "../types/field";
import type { StatusCondition } from "../types/status";
import type { Move } from "../types/move";
import type { Ability } from "../types/ability";

/** 필드는 기본 5턴 지속. 그라운드코트를 지닌 쪽이 펼치면 +3(총 8턴) — Item.fieldDurationBonus로 반영 */
export const FIELD_DURATION = 5;

/** 필드마다 위력이 1.3배 오르는 타입. 미스트필드는 특정 타입을 강화하지 않고 대신 드래곤을 반감시킨다 */
const FIELD_BOOST_TYPE: Partial<Record<FieldKind, PokemonType>> = {
  그래스필드: "풀",
  사이코필드: "에스퍼",
  일렉트릭필드: "전기",
};

/** 배경색 등 UI 표시에 쓰는 필드→타입 매핑. moves.json에서 필드 기술 자신의 타입과 동일하다 */
export const FIELD_DISPLAY_TYPE: Record<FieldKind, PokemonType> = {
  그래스필드: "풀",
  미스트필드: "페어리",
  사이코필드: "에스퍼",
  일렉트릭필드: "전기",
};

/**
 * 필드가 새로 깔릴 때 "필드가 X로 바뀌었다!" 대신 쓰는 필드별 전용 문구(ver.1.6 §3-3-1~4).
 * 등장 특성(사이코/그래스/일렉트릭메이커)과 미스트필드 기술 양쪽에서 공유한다.
 */
export const FIELD_ENTRY_ANNOUNCEMENT: Record<FieldKind, string> = {
  그래스필드: "발밑에 풀이 무성해졌다!",
  미스트필드: "발밑이 안개로 자욱해졌다!",
  사이코필드: "발밑에서 이상한 느낌이 든다!",
  일렉트릭필드: "발밑에 전기가 떠돌기 시작했다!",
};

/** 필드가 기술 데미지에 주는 배율. 그래스/사이코/일렉트릭=해당 타입 1.3배, 미스트필드=드래곤타입 0.5배 */
export function getFieldDamageMultiplier(
  field: FieldKind | undefined,
  moveType: PokemonType | null,
  /** 트랙 M4: 공격측이 땅에 있는지 — 필드 타입 강화는 땅에 있는 포켓몬만(생략하면 땅에 있다고 봄) */
  attackerGrounded = true,
  /** 트랙 M4: 방어측이 땅에 있는지 — 미스트필드의 드래곤 반감은 땅에 있는 대상만 */
  defenderGrounded = true,
  /** 지진·땅고르기(Move.weakenedByGrassyTerrain): 그래스필드에서 땅에 있는 대상에게 위력 ×0.5(8.3 D3-fix-23) */
  weakenedByGrassyTerrain = false,
  /** 방어측이 반무적(구멍파기 중 등)인지 — 그래스필드의 지진류 반감은 반무적 대상에게 적용되지 않는다 */
  defenderSemiInvulnerable = false,
): number {
  if (!field || !moveType) return 1;
  if (field === "그래스필드" && weakenedByGrassyTerrain) return defenderGrounded && !defenderSemiInvulnerable ? 0.5 : 1;
  if (field === "미스트필드") return moveType === "드래곤" && defenderGrounded ? 0.5 : 1;
  return FIELD_BOOST_TYPE[field] === moveType && attackerGrounded ? 1.3 : 1;
}

/**
 * 미스트필드(모든 상태이상+혼란 면역)·일렉트릭필드(잠듦만 면역) 조건에 걸려 상태이상을 못 거는지.
 * 두 필드 다 "땅에 있는 포켓몬"이 대상이다 — 트랙 M4부터 배틀 엔진은 grounded(battle/grounding.ts)를 넘긴다(생략하면 땅에 있다고 봄).
 */
export function isStatusBlockedByField(field: FieldKind | undefined, status: StatusCondition, grounded = true): boolean {
  if (!grounded) return false;
  if (field === "미스트필드") return true;
  if (field === "일렉트릭필드" && status === "sleep") return true;
  return false;
}

/** 혼란도 미스트필드의 "각종 상태이상" 면역 범위에 포함된다 (본가 규칙) — 땅에 있는 대상만 */
export function isConfusionBlockedByField(field: FieldKind | undefined, grounded = true): boolean {
  return field === "미스트필드" && grounded;
}

/**
 * 이 기술이 "상대(방어측)를 향한" 효과를 하나라도 가졌는지. 사이코필드 우선도 차단이 정확히
 * 이 축으로 갈린다 — 순풍/리플렉터/빛의장막처럼 자신(또는 필드 전역)에게만 적용되는 기술은
 * 우선도가 올라가 있어도(짓궂은마음 등) 사이코필드에 막히지 않는다(사용자 확인). 데미지 기술은
 * 항상 상대를 노리므로 카테고리만으로 먼저 걸러진다.
 */
export function isOpponentTargetingMove(move: Move): boolean {
  if (move.category !== "status") return true;
  if (move.inflictsStatus && move.inflictsStatus.length > 0) return true; // 이 스키마에서 대상은 항상 상대
  if (move.inflictsVolatile?.some((v) => v.target === "opponent")) return true;
  if (move.statChanges?.some((s) => s.target === "opponent")) return true;
  if (move.setsLeechSeed) return true;
  if (move.instructsTarget) return true; // 지휘(8.3 D3-fix-117) — 방어에 막히고 짓궂은마음 악 면역 대상
  // 트랙 M1: 트릭·바꿔치기(도구 교환)·아픔나누기(HP 나눔)는 상대를 겨냥한다(방어·대타·매직미러 판정 대상)
  if (move.swapsItemsWithTarget || move.sharesHpWithTarget) return true;
  if (move.setsDisable || move.setsEncore || move.reducesTargetLastMovePp) return true;
  // 트랙 M3: 상대 특성·타입을 바꾸는 기술(심플빔·고민씨·스킬스왑·동료만들기·위액·마법가루·물붓기·숲의저주·핼러윈)
  if (move.setsTargetAbilityId || move.swapsAbilityWithTarget || move.givesAbilityToTarget || move.suppressesTargetAbility) return true;
  if (move.setsTargetType || move.addsTypeToTarget || move.changesUserTypeToResistLastMove) return true;
  // 트랙 M6: 부식가스(상대 도구 제거)
  if (move.removesTargetItem) return true;
  if (move.curesStatus?.target === "opponent") return true;
  if (move.healsTarget === "opponent") return true;
  return false;
}

/**
 * 매직미러가 되돌릴 수 있는 변화기 — Showdown `reflectable` 플래그와 같은 집합(8.3 D3-fix-44, E8-10).
 * 상대를 향한 효과가 있는 변화기·설치기에 더해 강제 교체(울부짖기·날려버리기)·뒤집어엎기를 포함한다. `isOpponentTargetingMove`에 이 기술들을 넣으면
 * 사이코필드 우선도 차단·방어 판정까지 바뀌므로 반사 전용으로 따로 둔다. 엔진(preHitEffects)과 AI(statusMoveEffects·opponentMoveModel)가 같은 함수를 쓴다.
 */
export function isMagicBounceReflectable(move: Move): boolean {
  return (
    move.category === "status" &&
    !move.notReflectable &&
    (isOpponentTargetingMove(move) || !!move.setsHazard || !!move.forcesTargetSwitch || !!move.invertsTargetStatStages)
  );
}

/**
 * 대타가 이 기술의 상대 방향 효과를 막는가(8.3 D3-fix-45). Showdown은 `bypasssub` 플래그로 정한다 — 소리 기술·`bypassesSubstitute` 기술(도발·트집 등)·
 * 틈새포착·굳건한신념은 대타를 무시한다. 엔진(직접 사용·매직미러 반사)과 AI가 같은 판정을 쓴다.
 */
export function substituteBlocksMove(
  move: Move,
  userAbility: Ability | undefined,
  target: { substituteHp?: number },
): boolean {
  return (
    target.substituteHp !== undefined &&
    !(move.classification ?? []).includes("소리") &&
    !move.bypassesSubstitute &&
    !userAbility?.bypassesScreensAndSubstitute &&
    !userAbility?.bypassesSubstitute
  );
}

/** 상대를 겨냥하는 가루 기술인가 — 분노가루는 자기 대상이라 제외한다(Showdown: target self, 8.3 D3-fix-68 R1) */
function powderMove(move: Move): boolean {
  return (move.classification ?? []).includes("가루") && isOpponentTargetingMove(move);
}

/** 가루 면역(풀 타입·방진) 공용 판정 — 직접·반사·AI·상대 모델이 같은 규칙을 읽는다(8.3 D3-fix-68) */
export function powderBlocks(move: Move, targetTypes: PokemonType[], targetAbility: Ability | undefined): boolean {
  return powderMove(move) && (targetTypes.includes("풀") || !!targetAbility?.immuneToPowder);
}

/** `opponentEffectBlockers`의 결과 — 방어측이 이 기술의 상대 방향 효과를 막는 사유별 판정 */
export interface OpponentEffectBlockers {
  goldBodyAbilityName?: string;
  substitute: boolean;
  powder: boolean;
  /** 풀 타입이 아니고 방진이 막았을 때만(풀 타입이면 풀 줄만 — 8.3 D3-fix-68) */
  powderAbilityName?: string;
  soundproofAbilityName?: string;
  bulletproofAbilityName?: string;
  /** 반사된 전기자석파가 원래 사용자의 타입에 상성 무효(8.3 D3-fix-95) — 호출부(반사 구간)가 채운다 */
  typeImmune?: boolean;
  /** 원래 사용자의 흡수 특성(축전·피뢰침·전기엔진·타오르는불꽃·저수·건조피부·초식·흙먹기)이 반사된 기술을 흡수했다(TryHit 단계) — 호출부(반사 구간)가 채운다 */
  absorbedMoveType?: PokemonType;
  absorbAbilityName?: string;
  absorbHealAmount?: number;
  /** 반사한 쪽이 회복봉인·지옥찌르기·중력으로 그 기술을 못 쓴다(Showdown ModifyMove cant, 8.3 D3-fix-99) — 호출부(반사 구간)가 채운다 */
  bouncerRestriction?: "healBlock" | "throatChop" | "gravity";
  /** 위 사유 중 하나라도 있는가 */
  any: boolean;
}

/**
 * 방어측(target)이 이 기술의 상대 방향 효과를 막는 사유 — 황금몸·대타·가루 면역(풀 타입)·방음·방탄(8.3 D3-fix-45).
 * 직접 사용(preHitEffects)과 매직미러 반사 구간(mirroredEffects, 맞바뀐 방어측 = 원래 사용자)이 같은 규칙을 쓴다. 방어류·상성 면역은 호출부 몫이다.
 * 방어측 특성은 호출부가 정한다(틀깨기가 무시했으면 undefined).
 */
export function opponentEffectBlockers(
  move: Move,
  userAbility: Ability | undefined,
  target: { substituteHp?: number; types: PokemonType[] },
  targetAbility: Ability | undefined,
): OpponentEffectBlockers {
  const classification = move.classification ?? [];
  const goldBodyAbilityName = move.category === "status" && targetAbility?.blocksOpponentStatusMoveEffects ? targetAbility.name : undefined;
  const substitute = substituteBlocksMove(move, userAbility, target);
  const powderAbilityName = powderMove(move) && !target.types.includes("풀") && targetAbility?.immuneToPowder ? targetAbility.name : undefined;
  const powder = powderBlocks(move, target.types, targetAbility);
  const soundproofAbilityName = targetAbility?.blocksSound && classification.includes("소리") ? targetAbility.name : undefined;
  const bulletproofAbilityName =
    targetAbility?.blocksBallBomb && (move.tags ?? []).some((t) => t === "구슬" || t === "폭탄") ? targetAbility.name : undefined;
  return {
    goldBodyAbilityName,
    substitute,
    powder,
    powderAbilityName,
    soundproofAbilityName,
    bulletproofAbilityName,
    any: !!goldBodyAbilityName || substitute || powder || !!soundproofAbilityName || !!bulletproofAbilityName,
  };
}

/**
 * 상대(대상)가 살아 있어야 실행되는 기술인지(7.3 B4). isOpponentTargetingMove에 더해, 대상의 능력 랭크·특성·타입·스피드를 읽거나
 * 바꾸는 변화기(변신·미러타입·역할·자기암시·가드스왑·파워스왑·파워셰어·가드셰어·스피드스왑·힘흡수·뒤집어엎기·송전)와 강제 교체(울부짖기·날려버리기)를 포함한다.
 * 이 기술들은 방어·사이코필드 판정에는 쓰이지 않아 isOpponentTargetingMove는 그대로 둔다. 먼저 움직인 상대가 쓰러진 턴에 뒤 행동을 생략할지 판단하는 데 쓴다.
 */
export function needsLivingTarget(move: Move): boolean {
  return (
    isOpponentTargetingMove(move) ||
    !!(
      move.forcesTargetSwitch ||
      move.copiesTargetStages ||
      move.swapsStagesWithTarget ||
      move.copiesTargetTypes ||
      move.copiesTargetAbility ||
      move.averagesAttacksWithTarget ||
      move.averagesDefensesWithTarget ||
      move.transformsIntoTarget ||
      move.swapsSpeedWithTarget ||
      move.drainsFromTargetAttackStat ||
      move.invertsTargetStatStages ||
      move.changesTargetMoveTypeThisTurn
    )
  );
}

/**
 * "상대 포켓몬을 겨냥하는 기술인가" — 짓궂은마음 악 타입 면역(8.3 D3-fix-64)과 "대상 없음" 판정(fix-56 `noTargetApplies`)이 같이 쓴다.
 * `needsLivingTarget`에 더해 고스트 저주(사용자가 고스트일 때만 상대 대상)·록온·문어굳히기를 포함한다. 설치기·필드·자기·전체 대상(멸망의노래·흑안개)은 포함하지 않는다.
 * Showdown 대조(검수 `fix64-xcheck`): 엔진 변화기 전부에서 일치 169·과차단 0·누락은 싱글에서 실패하는 순서미루기·당신먼저뿐(지휘·데코레이션은 8.3 D3-fix-117에서 배선).
 */
export function targetsFoePokemon(move: Move, attacker: { types: PokemonType[] }): boolean {
  return (
    needsLivingTarget(move) ||
    (!!move.setsCurse && attacker.types.includes("고스트")) ||
    !!move.inflictsVolatile?.some((v) => v.volatile === "lockOn") ||
    !!move.octolock
  );
}

/**
 * 사이코필드: 우선도 +1 이상인 기술이 상대를 노리면 그 기술 자체가 실패한다. 짓궂은마음처럼
 * 특성으로 우선도가 올라간 변화기라도, 그 기술 자체가 상대를 겨냥하지 않으면(순풍·리플렉터·
 * 빛의장막 등 자신/필드 전역 효과) 막히지 않는다(사용자 확인 — Phase 5 §4-3에서 우선도만 보고
 * 막던 걸 정정).
 */
export function isPriorityMoveBlockedByField(
  field: FieldKind | undefined,
  priority: number,
  move: Move,
  /** 트랙 M4: 사이코필드는 땅에 있는 대상만 지킨다(생략하면 땅에 있다고 봄) */
  targetGrounded = true,
): boolean {
  return field === "사이코필드" && priority >= 1 && isOpponentTargetingMove(move) && targetGrounded;
}

/** 그래스필드일 때 턴 종료 시 최대 HP의 1/16을 회복한다 */
export function computeFieldEndOfTurnHeal(field: FieldKind | undefined, maxHp: number): number {
  return field === "그래스필드" ? Math.floor(maxHp / 16) : 0;
}

/**
 * 그래스슬라이더처럼 특정 필드에서만 우선도가 오르는 기술의 실제 우선도(조건 안 맞으면 원래 priority).
 * 필드 효과라 사용자가 땅에 있을 때만(ver.1.8 한계점 정리 — 이전엔 접지를 안 봤다).
 */
export function getFieldAdjustedPriority(move: Move, field: FieldKind | undefined, userGrounded = true): number {
  if (move.priorityBoostInField && field === move.priorityBoostInField.field && userGrounded) {
    return move.priority + move.priorityBoostInField.delta;
  }
  return move.priority;
}

/**
 * 미스트버스트·와이드포스·라이징볼트처럼 특정 필드에서 위력이 배가되는 기술의 배율(조건 안 맞으면 1).
 * 미스트버스트·와이드포스는 사용자가, 라이징볼트(requiresTargetGrounded)는 상대가 땅에 있어야 한다.
 */
export function getFieldPowerMultiplier(move: Move, field: FieldKind | undefined, userGrounded = true, targetGrounded = true): number {
  const boost = move.powerMultiplierInField;
  if (boost && field === boost.field && (boost.requiresTargetGrounded ? targetGrounded : userGrounded)) {
    return boost.multiplier;
  }
  return 1;
}

/**
 * 대지의파동(fieldPulse) 전용. 필드가 활성 상태면 그 필드의 표시 타입으로 바뀌고 위력이 2배가
 * 된다. fieldPulse가 없거나 필드가 없으면 원본 타입/위력을 그대로 돌려준다.
 */
export function applyFieldPulse(
  move: Move,
  field: FieldKind | undefined,
  /** 대지의파동은 사용자가 땅에 있을 때만 필드 타입·위력 2배 */
  userGrounded = true,
): { type: PokemonType | null; power: number | null } {
  if (!move.fieldPulse || !field || !userGrounded) return { type: move.type, power: move.power };
  return { type: FIELD_DISPLAY_TYPE[field], power: move.power === null ? null : move.power * 2 };
}
