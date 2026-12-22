import { type Item } from "@/types/item";
import { type Ability } from "@/types/ability";
import { NO_STATUS_CONDITION } from "@/types/status";
import { inflictStatus, isImmuneToStatus } from "@/lib/statusConditions";
import { hasVolatile, inflictVolatile } from "@/lib/volatileConditions";
import { isStatusBlockedByField } from "@/lib/fieldEffects";
import { isGrounded } from "./grounding";
import { getMove } from "@/lib/data";
import { shouldTriggerWhiteHerb } from "@/lib/itemEffects";
import { activeWeather, clearNegativeStages, healFighter, opponentKey, sideOf, statusImmunitiesOf, type BattleFighterState, type BattleState } from "./state";
import { type FighterKey, type FlingEffectResult } from "@/types/battle";


/**
 * 내던지기로 던진 도구의 효과를 맞은 상대에게 적용한다(본가: 던진 나무열매·허브는 맞은 쪽이 먹거나 쓴 것처럼 발동).
 * 데미지를 주고 상대가 버텼을 때만 호출한다(대타에 막히면 효과 없음).
 */
export function applyFlingEffect(
  state: BattleState,
  actorKey: FighterKey,
  defender: BattleFighterState,
  defenderAbility: Ability | undefined,
  item: Item,
  attackerMovedFirst: boolean,
): FlingEffectResult | undefined {
  if (item.flingStatus) {
    const status = item.flingStatus;
    if (
      !defender.status.condition &&
      !isImmuneToStatus(status, defender.types, statusImmunitiesOf(defender, defenderAbility, activeWeather(state))) &&
      !isStatusBlockedByField(state.field, status, isGrounded(state, defender, defenderAbility)) &&
      sideOf(state, opponentKey(actorKey)).safeguardTurnsRemaining === undefined
    ) {
      defender.status = inflictStatus(defender.status, status);
      return { status };
    }
    return undefined;
  }
  if (item.flingFlinches) {
    // 풀죽음은 상대가 이번 턴 아직 행동하지 않았을 때만 의미가 있다(정신력은 면역)
    if (!attackerMovedFirst || defenderAbility?.immuneToFlinch || defender.focusPunch) return undefined;
    defender.volatile = inflictVolatile(defender.volatile, "flinch");
    return { flinched: true };
  }
  if (item.restoresLoweredStatsOnce) {
    const lowered = shouldTriggerWhiteHerb(item, defender.stages, defender.accuracyStages, false);
    clearNegativeStages(defender);
    return lowered ? { herb: { name: item.name } } : undefined;
  }
  if (item.curesMentalVolatilesOnInflict) {
    const active = { ...defender.volatile.active };
    const had = (["attract", "taunt", "torment", "encore", "disable", "healBlock"] as const).filter((v) => hasVolatile(defender.volatile, v));
    for (const v of had) delete active[v];
    defender.volatile = { active };
    return had.length > 0 ? { herb: { name: item.name } } : undefined;
  }
  if (item.name.endsWith("열매")) return { berry: eatBerryNow(defender, item) };
  return undefined;
}

/**
 * 나무열매를 조건과 무관하게 바로 먹은 효과(내던지기로 맞음·다과회 — 트랙 M5·Tier 2): 해당 상태이상·혼란을 풀고 HP 회복 열매면
 * 그만큼 회복한다(HP 조건 무시). 도구 소모는 부르는 쪽 몫.
 */
export function eatBerryNow(fighter: BattleFighterState, item: Item): NonNullable<FlingEffectResult["berry"]> {
  const berry: NonNullable<FlingEffectResult["berry"]> = { name: item.name };
  fighter.ateBerry = true; // 트림 조건(8.3 D3-fix-80) — 던진 열매를 맞은 쪽·다과회·벌레먹기의 먹은 쪽
  const condition = fighter.status.condition;
  if (condition && item.curesStatusOnInflict?.includes(condition)) {
    fighter.status = NO_STATUS_CONDITION;
    berry.curedStatus = condition;
  }
  if (item.curesConfusionOnInflict && hasVolatile(fighter.volatile, "confusion")) {
    const active = { ...fighter.volatile.active };
    delete active.confusion;
    fighter.volatile = { active };
    berry.curedConfusion = true;
  }
  if (item.restoresPpOnZero) {
    // 과사열매: PP가 0인 기술 → 없으면 줄어든 첫 기술에 +PP(최대 PP 한도, 변신 중 최대 5). Showdown leppaberry.onEat (8.3 D3-fix-78)
    const ids = Object.keys(fighter.remainingPp);
    const maxOf = (id: string) => (fighter.transformed ? Math.min(5, getMove(id)!.pp) : getMove(id)!.pp);
    const id = ids.find((m) => fighter.remainingPp[m] === 0) ?? ids.find((m) => fighter.remainingPp[m] < maxOf(m));
    if (id !== undefined) {
      const amount = Math.min(item.restoresPpOnZero, maxOf(id) - fighter.remainingPp[id]);
      fighter.remainingPp[id] += amount;
      berry.restoredPp = { moveName: getMove(id)!.name, amount };
    }
  }
  const heal = item.healsBelowHalfHpDenominator
    ? Math.floor(fighter.maxHp / item.healsBelowHalfHpDenominator)
    : (item.healsBelowHalfHpFlat ?? 0);
  // 회복봉인 중이면 열매는 먹히되 회복만 0(8.3 A3 — 던지기·다과회·벌레먹기/쪼아대기 공통)
  // 회복봉인이면 healed를 비워 두고, 풀 HP면 0을 남긴다(기존 출력 유지) — healFighter 반환값만으로는 둘을 구분할 수 없어 가드를 둔다
  if (heal > 0 && !hasVolatile(fighter.volatile, "healBlock")) berry.healed = healFighter(fighter, heal);
  return berry;
}
