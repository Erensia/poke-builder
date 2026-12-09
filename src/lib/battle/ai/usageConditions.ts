import { type Move } from "@/types/move";
import { hasVolatile } from "@/lib/volatileConditions";
import { abilityOf, activeWeather, isHealingMove, type BattleFighterState, type BattleState } from "../state";
import { effectiveHeldItem } from "../turnOrderInputs";

/**
 * 이번 턴 이 기술이 사용 조건 때문에 실패하는지 — 실전 엔진 preHitEffects checkMoveTryGates(8.3 D3-fix-61)의 게이트를 결정 시점 정보로
 * 옮긴 것. 기습(상대가 이번 턴 고를 기술에 달림)만 결정 시점에 알 수 없어서 제외한다.
 * 엔진은 runTurn에서 turnNumber를 +1한 state로 기술을 처리하므로, 거대해머 잠금은 turnNumber + 1과 비교한다.
 */
export function isUsageBlocked(state: BattleState, fighter: BattleFighterState, move: Move, opponent: BattleFighterState): boolean {
  // 전광쌍격: 그 타입이 없으면 실패(엔진 checkMoveTryGates의 거울 — 8.3 D3-fix-63)
  if (move.losesTypeAfterUse && !fighter.types.includes(move.losesTypeAfterUse)) return true;
  // 중력(트랙 M4) 중엔 공중으로 뛰어오르는 기술을 못 쓴다
  if (move.blockedByGravity && state.gravityTurnsRemaining !== undefined) return true;
  // 내던지기(트랙 M5): 던질 수 있는 도구(서투름·매직룸 제외)가 없으면 실패
  if (move.flingsHeldItem && !effectiveHeldItem(fighter, state)?.flingPower) return true;
  // 회복봉인·지옥찌르기(6.3 B2): 걸린 동안 회복 기술 / 소리 기술은 못 쓴다
  if (hasVolatile(fighter.volatile, "healBlock") && isHealingMove(move)) return true;
  if (hasVolatile(fighter.volatile, "throatChop") && (move.classification ?? []).includes("소리")) return true;
  switch (move.usageCondition) {
    case "first-turn-only":
      if (fighter.hasActedSinceSwitchIn) return true;
      break;
    case "field-required":
      if (!state.field) return true;
      break;
    case "weather-required":
      if (activeWeather(state) !== move.requiresWeather) return true;
      break;
    case "sleep-only":
      if (fighter.status.condition !== "sleep") return true;
      break;
    case "target-has-item":
      if (!opponent.currentItemId) return true;
      break;
    case "ate-berry":
      if (!fighter.ateBerry) return true;
      break;
    case "not-no-retreat":
      if (hasVolatile(fighter.volatile, "noRetreat")) return true;
      break;
    case "all-other-moves-used": {
      const others = Object.keys(fighter.remainingPp).filter((id) => id !== move.id);
      if (fighter.remainingPp[move.id] === undefined || !others.every((id) => fighter.usedMoveIds?.[id])) return true;
      break;
    }
  }
  if (move.spitUpPower && (fighter.stockpileCount ?? 0) === 0) return true;
  if (move.addsStockpile && (fighter.stockpileCount ?? 0) >= 3) return true;
  if (
    move.cannotUseConsecutively &&
    fighter.consecutiveLockMoveId === move.id &&
    fighter.consecutiveLockUntilTurn === state.turnNumber + 1
  ) {
    return true;
  }
  if (move.selfFaints && !move.selfFaintsOnlyIfHit && (abilityOf(fighter)?.preventsSelfFaintMoves || abilityOf(opponent)?.preventsSelfFaintMoves)) return true;
  return false;
}

/** 등장 첫 턴에만 쓸 수 있는 1회용 기술(속이기·만나자마자) — 대면을 끝까지 이어가는 계산에서는 반복 사용할 수 없다 */
export function isOneShotMove(move: Move): boolean {
  return move.usageCondition === "first-turn-only";
}
