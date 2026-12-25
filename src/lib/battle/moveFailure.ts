import { type ActionLogEntry, type ActionBlockReason } from "@/types/battle";

/**
 * 분함의발구르기·열불내기(ver.1.9, 사용자 정의 2026-09-28): 직전 턴 자기 행동이 "실패"였으면 위력 2배. 실패로 치는 것:
 *  - "그러나 실패했다" 류(사용 조건 실패·효과 실패 — ActionLogEntry의 …Failed 표시 전부)
 *  - 빗나감(차지 무적 포함), 타입·특성 무효, 필드에 의한 무효(사이코필드 선공 차단)
 *  - 도발·사슬묶기 등으로 막힘, 상태이상(마비 몸저림·잠듦·얼음)·혼란 자해·풀죽음으로 행동 못 함
 *  - HP가 가득인데 회복기(광합성·아침햇살·달빛은 제외), 대타출동 실패, 헤롱헤롱으로 못 움직임
 *  - 아무것도 바꾸지 못한 변화기(effectFailed): 이미 걸린 상태, 랭크 한계, 특성에 막힌 하락·도발
 * 실패가 아닌 것: 방어류에 막힘, 태세에 들어간 방어류(상대가 막을 것을 안 냄), 반동으로 쉼, 대타·탈이 데미지를 흡수, 튀어오르기·축하처럼 원래 아무 일도 안 하는 기술.
 * 상대의 대타에 막힌 변화기, 앞서 나온 기술이 없는 흉내쟁이도 실패가 아니다(8.6 A10에서 Showdown에 맞춤).
 */
const FAILED_BLOCK_REASONS: ReadonlySet<ActionBlockReason> = new Set<ActionBlockReason>([
  "status",
  "flinch",
  "focusLost",
  "confusion",
  "psychicFieldPriority",
  "queenlyMajesty",
  "pranksterImmune",
  "usageCondition",
  "moveRestricted",
  "attract",
]);

export function actionFailed(action: ActionLogEntry): boolean {
  // 불사르기·전광쌍격의 타입 부족은 Showdown에서 실패로 세지 않는다(onTryMove → null)
  if (action.blockedReason === "usageCondition" && action.move.losesTypeAfterUse) return false;
  if (action.nothingToCopy) return false; // 앞서 나온 기술이 없는 흉내쟁이(Showdown NOT_FAIL)
  if (action.blockedReason) return FAILED_BLOCK_REASONS.has(action.blockedReason);
  // 방어류에 막힌 건 실패가 아니다(빗나감 판정보다 먼저)
  if (action.counterFailed) return true; // 받은 피해가 없는 반격, 사용자 HP가 상대 이상인 죽기살기는 실패한다(Showdown onTry·onTryImmunity)
  if (action.blockedByProtectMoveName) return false;
  if (action.protectIdle) return false; // 방어 태세에 들어갔으면 상대가 무엇을 냈든 성공이다(Showdown onPrepareHit)
  const move = action.move;
  if (action.perishSongStarted) return false;
  // 기술별 "그러나 실패했다" 표시(…Failed) — 효과 실패 전부
  for (const [key, value] of Object.entries(action)) {
    if (value === true && key.endsWith("Failed") && key !== "meltFailed" && key !== "teaTimeFailed") return true;
  }
  // 매직미러에 반사된 기술은 원래 사용자에게 실패다(Showdown TryHit → false)
  if (action.bouncedMoveName) return true;
  // 빗나감(명중 실패·차지 무적)
  if (!action.hit) return true;
  // 타입·특성 무효
  if (action.typeEffectiveness === 0 && move.category !== "status") return true;
  if (
    action.abilityAbsorbAbilityName ||
    action.soundproofBlockedByAbilityName ||
    action.bulletproofBlockedByAbilityName ||
    action.goodAsGoldBlockedByAbilityName ||
    action.mentalMoveBlockedByAbilityName ||
    action.powderBlockedMoveName ||
    action.powderBlockedByAbilityName ||
    action.ohkoBlockedByAbilityName ||
    action.ohkoImmune ||
    action.leechSeedBlockedByGrass ||
    action.curseSetFailed ||
    action.futureSightFailed ||
    action.statusMoveTypeImmune ||
    action.statusBlocked
  ) {
    return true;
  }
  // HP가 가득인데 자기 회복기(회복량 0)
  const selfHeal = (move.healsFraction !== undefined && move.healsTarget !== "opponent");
  if (move.category === "status" && selfHeal && !move.restSleep && !action.healedAmount) return true;
  return false;
}
