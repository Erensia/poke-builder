import { type Ability } from "@/types/ability";
import { abilityOf, type BattleFighterState, type BattleState } from "./state";
import { effectiveHeldItem } from "./turnOrderInputs";
import { hasVolatile } from "@/lib/volatileConditions";

/**
 * 트랙 M4: 이 포켓몬이 지금 "땅에 있는지"(본가 접지 판정). 땅 기술 면역·설치물·필드 효과(위력 보정·회복·상태이상 면역·
 * 우선도 차단)가 모두 이 판정을 쓴다.
 *  - 땅에 붙잡힘: 중력 중 · 뿌리박기 · 떨어뜨리기에 맞음 · 검은철구(Showdown isGrounded 순서 — 8.3 D3-fix-66)
 *  - 공중: 비행 타입 · 부유(땅 면역 특성) · 풍선 · 전자부유
 */
export function isGrounded(
  state: BattleState,
  fighter: BattleFighterState,
  /**
   * 틀깨기류로 특성이 무시될 때처럼 해석된 특성을 따로 넘길 때 — 생략하면 지금 특성. **undefined를 명시하면 "특성 없음"**
   * (ver.2.0 버그 수정: 기본값 매개변수라 틀깨기가 부유를 무시해 넘긴 undefined가 원래 특성으로 되돌아가 땅 기술이 안 맞았다)
   */
  ...resolvedAbility: [ability?: Ability | undefined]
): boolean {
  const ability = resolvedAbility.length > 0 ? resolvedAbility[0] : abilityOf(fighter);
  const item = effectiveHeldItem(fighter, state);
  if (state.gravityTurnsRemaining !== undefined || hasVolatile(fighter.volatile, "ingrain") || fighter.smackedDown || item?.groundsHolder) return true;
  if (fighter.types.includes("비행")) return false;
  if (ability?.grantsImmunityToTypes?.includes("땅")) return false;
  if (item?.grantsGroundImmunity) return false;
  if ((fighter.magnetRiseTurnsRemaining ?? 0) > 0) return false;
  return true;
}
