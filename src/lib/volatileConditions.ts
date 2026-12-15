import {
  type VolatileCondition,
  type VolatileConditionState,
} from "../types/status";

/** 혼란 지속 턴수: 1~4턴 랜덤 (사용자 확인) */
export function rollConfusionDuration(random: () => number = Math.random): number {
  return 1 + Math.floor(random() * 4);
}

/** 혼란: 매 행동 판정마다 이 확률로 자멸(물리 40위력 자가타격). Showdown `randomChance(33, 100)`(8.3 D3-fix-16 — 이전 1/3) */
export const CONFUSION_SELF_HIT_CHANCE = 0.33;

/** 혼란 자멸 데미지 계산에 쓰는 위력. 타입 상성·자속 없이 물리 공식 그대로 자기 자신에게 적용한다 */
export const CONFUSION_SELF_HIT_POWER = 40;

/** 헤롱헤롱(매혹): 걸려있는 동안 매 행동 판정마다 이 확률로 그 턴 행동을 통째로 못 한다(본가 고정 50%) */
export const ATTRACT_ACTION_BLOCK_CHANCE = 0.5;

/**
 * 졸음(하품)·희망사항 지속 턴수: 고정 2. 건 시점의 턴 종료에서 2→1로 한 번 소모되고(아직 무산),
 * 그 다음 턴 종료에서 1→0이 되는 시점에 실제로 잠듦/회복을 시도한다 — "맞은/쓴 다음 턴 종료" 규칙.
 */
const DROWSY_DURATION = 2;
const WISH_DURATION = 2;

/**
 * 도발·앙코르·사슬묶기 기본 지속 턴수. 셋 다 **턴 종료마다 1씩** 줄어(걸린 턴·못 움직인 턴도 센다) 0에서 해제된다(8.3 D3-fix-20, Showdown residual 15·16·17).
 * 기본값은 "대상이 아직 안 움직인 상태에서 걸었을 때"의 값이고, 대상이 이미 움직였으면 부여 때 `durationAdjust` +1을 더한다
 * (Showdown: 도발 3·앙코르 3은 이미 움직이면 +1, 사슬묶기는 기본 5에서 아직 안 움직이면 −1 — 엔진은 "아직 안 움직임"인 4를 기본으로 두고 이미 움직이면 5).
 */
const TAUNT_DURATION = 3;
const DISABLE_DURATION = 4;
const ENCORE_DURATION = 3;

/**
 * 뿌리박기·아쿠아링·씨뿌리기·헤롱헤롱은 턴 카운터로 소모되지 않는다(consumeVolatileTurn을 아예
 * 호출하지 않음) — 이 값 자체는 hasVolatile 판정이 유효한 엔트리를 요구해서 넣는 큰 수일 뿐이다.
 * 해제 경로는 (a) 배틀 종료, (b) 교체로 물러남(Phase 8 §8 — performSwitch가 volatile을 통째로
 * 비운다. 소금절이만 예외) 둘 뿐이다.
 */
const PERSISTENT_UNTIL_BATTLE_END = 999;

/** 풀죽음/반동은 고정 1턴만 지속 (사용자 확인) */
function defaultDuration(volatile: VolatileCondition, random: () => number): number {
  if (volatile === "confusion") return rollConfusionDuration(random);
  if (volatile === "drowsy") return DROWSY_DURATION;
  if (volatile === "wish") return WISH_DURATION;
  if (
    volatile === "ingrain" ||
    volatile === "aquaRing" ||
    volatile === "leechSeed" ||
    volatile === "curse" ||
    volatile === "attract" ||
    volatile === "saltCure" ||
    volatile === "octolock" ||
    volatile === "jawLock" ||
    volatile === "torment" ||
    volatile === "imprison" ||
    volatile === "meanLook" ||
    volatile === "lockOn" ||
    volatile === "noRetreat"
  ) {
    return PERSISTENT_UNTIL_BATTLE_END;
  }
  if (volatile === "healBlock" || volatile === "throatChop") return 2;
  if (volatile === "taunt") return TAUNT_DURATION;
  if (volatile === "disable") return DISABLE_DURATION;
  if (volatile === "encore") return ENCORE_DURATION;
  if (volatile === "bound") return 5 + Math.floor(random() * 2); // 5~6(Showdown random(5, 7)) — 지속 N이면 피해·가둠 N−1번, N번째 턴 종료에 피해 없이 해제(8.3 D3-fix-21)
  if (volatile === "syrupCoat") return 3; // 시럽봄: 3턴 동안 매 턴 스피드 -1
  return 1;
}

/**
 * 새 행동방해 효과를 건다. 이미 같은 효과가 걸려 있으면 지속 턴수를 새로 굴려 덮어쓴다.
 * moveId는 사슬묶기(막힌 기술)·앙코르(강제된 기술)에서만 쓰인다 — 그 외 volatile은 무시된다.
 */
export function inflictVolatile(
  state: VolatileConditionState,
  volatile: VolatileCondition,
  random: () => number = Math.random,
  moveId?: string,
  /** 부여 시점 보정(도발·앙코르·사슬묶기의 "대상이 이미 움직였나", 8.3 D3-fix-20) — 기본 지속에 더한다 */
  durationAdjust = 0,
): VolatileConditionState {
  return {
    active: { ...state.active, [volatile]: { turnsRemaining: defaultDuration(volatile, random) + durationAdjust, moveId } },
  };
}

export function hasVolatile(state: VolatileConditionState, volatile: VolatileCondition): boolean {
  return state.active[volatile] !== undefined;
}

/**
 * 판정에 썼으니 남은 턴수를 1 줄인다. 0 이하가 되면 그 효과를 제거한다.
 * moveId(사슬묶기/앙코르)는 턴수와 무관한 값이라 갱신 시에도 그대로 들고 다닌다.
 */
export function consumeVolatileTurn(
  state: VolatileConditionState,
  volatile: VolatileCondition,
): VolatileConditionState {
  const entry = state.active[volatile];
  if (!entry) return state;

  const active = { ...state.active };
  if (entry.turnsRemaining <= 1) {
    delete active[volatile];
  } else {
    active[volatile] = { turnsRemaining: entry.turnsRemaining - 1, moveId: entry.moveId };
  }
  return { active };
}

/** Showdown `trapped` 상태: 블록·검은눈빛·그림자꿰매기(meanLook)·물고버티기·배수의진이 함께 쓴다. 이미 있으면 새로 걸리지 않는다 */
export function hasTrappedVolatile(state: VolatileConditionState): boolean {
  return hasVolatile(state, "meanLook") || hasVolatile(state, "jawLock") || hasVolatile(state, "noRetreat");
}
