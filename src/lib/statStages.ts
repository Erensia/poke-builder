import { NEUTRAL_STAGES, isBattleStatKey, type BattleStatKey, type StatStages } from "../types/battleStats";
import type { Move } from "../types/move";
import type { PokemonType } from "../types/pokemon-type";
import type { WeatherKind } from "../types/weather";

export { NEUTRAL_STAGES };

function clampStage(stage: number): number {
  return Math.max(-6, Math.min(6, stage));
}

/**
 * 흉내허브용 상승 누적 — 랭크 객체에 심볼 키로 붙는다. 전개(...)에는 따라가고 Object.keys·entries·JSON에는 안 보인다.
 * Showdown은 `boost()`가 실제로 올린 몫만 센다(setBoost·랭크 통째 교환·복사는 안 센다) — 올릴 때 여기서 세고,
 * 랭크를 통째로 복사·교환하는 곳(자기암시·변신·배턴터치)은 dropGains로 떼어낸다(8.5 N4 R3 C안).
 */
const GAINS = Symbol("stageGains");
type Gains = Partial<Record<BattleStatKey, number>>;
type Tracked = StatStages & { [GAINS]?: Gains };
export const gainsOf = (stages: StatStages): Gains | undefined => (stages as Tracked)[GAINS];
export function withGains(stages: StatStages, gains: Gains | undefined): StatStages {
  const next: Tracked = { ...stages };
  if (gains) next[GAINS] = gains;
  else delete next[GAINS];
  return next;
}
export const dropGains = (stages: StatStages): StatStages => withGains(stages, undefined);
function withStage(stages: StatStages, stat: BattleStatKey, value: number): StatStages {
  const next = { ...stages, [stat]: value };
  const up = value - stages[stat];
  if (up <= 0) return next;
  const g = gainsOf(stages);
  return withGains(next, { ...g, [stat]: (g?.[stat] ?? 0) + up });
}

/** 상대 기준(delta)만큼 랭크를 올리거나 내린다. -6~+6으로 자동 클램프 */
export function applyStageDelta(stages: StatStages, stat: BattleStatKey, delta: number): StatStages {
  return withStage(stages, stat, clampStage(stages[stat] + delta));
}

/** 랭크를 절댓값으로 설정한다 (예: 배북 → 공격 +6 고정) */
export function setStage(stages: StatStages, stat: BattleStatKey, value: number): StatStages {
  return withStage(stages, stat, clampStage(value));
}

/** 하양허브: 마이너스 랭크만 0으로 되돌린다. 플러스 랭크는 그대로 둔다 */
export function clampStagesToNonNegative(stages: StatStages): StatStages {
  return withGains(Object.fromEntries(Object.entries(stages).map(([key, value]) => [key, Math.max(0, value)])) as StatStages, gainsOf(stages));
}

interface ApplyMoveStatChangesOptions {
  /** 조건부 효과(저주 등) 판정에 쓸, 기술을 사용한 쪽의 실제 타입 */
  userTypes?: PokemonType[];
  /** 확률부여 효과(아이언테일 등)를 포함할지. 기본 true(적중한다고 가정) */
  includeChanceBased?: boolean;
  /** 날씨 조건부 효과(성장의 쾌청 보너스 등) 판정에 쓸 현재 유효 날씨. 안 주면 조건부 항목은 스킵 */
  weather?: WeatherKind;
}

/**
 * move.statChanges 중 target(자신/상대)에 해당하는 항목만 골라 stages에 적용한다.
 * userIsType / userIsNotType 조건이 있으면 options.userTypes로 판정하고,
 * userTypes를 안 주면 조건부 항목은 스킵한다(안전한 기본값).
 */
export function applyMoveStatChanges(
  stages: StatStages,
  move: Move,
  target: "self" | "opponent",
  options: ApplyMoveStatChangesOptions = {},
): StatStages {
  if (!move.statChanges) return stages;
  const { userTypes, includeChanceBased = true, weather } = options;

  let next = stages;
  for (const effect of move.statChanges) {
    if (effect.target !== target) continue;
    // 명중/회피/급소율 대상 효과는 이 함수(5스탯 StatStages)가 아니라
    // applyMoveAccuracyEvasionChanges / applyMoveCritStageChanges(lib/accuracyCrit.ts)가 처리한다
    if (!isBattleStatKey(effect.stat)) continue;
    if (effect.chance !== undefined && !includeChanceBased) continue;

    if (effect.userIsType !== undefined) {
      if (!userTypes || !userTypes.includes(effect.userIsType)) continue;
    }
    if (effect.userIsNotType !== undefined) {
      if (!userTypes || userTypes.includes(effect.userIsNotType)) continue;
    }
    if (effect.requiresWeather !== undefined && effect.requiresWeather !== weather) continue;

    next =
      effect.setTo !== undefined
        ? setStage(next, effect.stat, effect.setTo)
        : applyStageDelta(next, effect.stat, effect.delta ?? 0);
  }
  return next;
}
