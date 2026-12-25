import { computeTurnOrderSpeed, itemsSuppressedByRoom } from "./turnOrderInputs";
import { electroBallPowerFromSpeeds, gyroBallPowerFromSpeeds } from "@/lib/battlePower";
import { isGrounded } from "./grounding";
import { applyOpponentStatDrop } from "./switching";
import { eunNeun, iGa } from "@/lib/josa";
import { STAT_LABELS } from "@/lib/statLabels";
import { type ChargeHideType, type Move } from "@/types/move";
import { type Ability } from "@/types/ability";
import { type Item } from "@/types/item";
import { type BattleStatKey } from "@/types/battleStats";
import { type PokemonType } from "@/types/pokemon-type";
import { type ActionBlockReason, type ActionLogEntry, type FighterKey } from "@/types/battle";
import { NO_STATUS_CONDITION, type StatusConditionState } from "@/types/status";
import { getAbility, getItem, getMove, getPokemon } from "@/lib/data";
import { getKnockOffPowerMultiplier } from "@/lib/itemEffects";
import { computeRealStats } from "@/lib/statCalculator";
import { applyMoveStatChanges, applyStageDelta } from "@/lib/statStages";
import { getAbilityPriorityBoost, powerConditionedOffenseMultiplier, resolveEffectiveDefenderAbility } from "@/lib/abilityModifiers";
import { PARALYSIS_ACTION_FAIL_CHANCE, checkStatusActionBlock, inflictStatus, isImmuneToStatus } from "@/lib/statusConditions";
import { ATTRACT_ACTION_BLOCK_CHANCE, CONFUSION_SELF_HIT_CHANCE, consumeVolatileTurn, hasVolatile } from "@/lib/volatileConditions";
import { resolveMoveContext } from "@/lib/moveContext";
import { DAMAGE_ROLL_MIN_PERCENT, DAMAGE_ROLL_STEP_COUNT } from "@/lib/damageFormula";
import { WEIGHT_MOVE_FALLBACK_POWER, absoluteWeightPowerValue, computeDamage, shellSideArmCategory, positiveStagesPowerValue, reversalPowerFromHp, targetHpRatioPowerValue, userHpScaledPowerValue, faintedAllyPowerValue, rivalryDamageMultiplier, weightRatioPowerValue } from "@/lib/battlePower";
import { applyWeatherBall, solarPowerHalved } from "@/lib/weatherEffects";
import { applyFieldPulse, getFieldPowerMultiplier, isMagicBounceReflectable, isOpponentTargetingMove, isPriorityMoveBlockedByField, isStatusBlockedByField, opponentEffectBlockers, targetsFoePokemon } from "@/lib/fieldEffects";
import { computeBattleHitChance, isOutOfReach, toxicNeverMisses } from "./hitChance";
import { CONFUSION_SELF_HIT_MOVE, STRUGGLE_MOVE, abilityOf, healFighter, isSemiInvulnerable, isLastResortLocked, isLastToAct, moveRestrictionOf, choiceLockedMoveOf, activeWeather, consumeItem, contraryDelta, contraryMoveFor, releaseStockpileStages, hasSheerForceSecondaryEffect, fighterWeightKg, isFainted, opponentKey, sideOf, statusImmunitiesOf, type BattleFighterState, type BattleState } from "./state";

/** resolvePreHitEffects의 단계 사이에서 공유되는 값 — 한 단계 안에서만 쓰는 변수는 각 단계 함수의 지역 변수다 */
interface PreHitCtx {
  state: BattleState;
  actorKey: FighterKey;
  move: Move;
  random: () => number;
  movesSecond: boolean;
  /** 지휘로 끼운 행동이면 값이 있다(8.3 D3-fix-117). actionsRemain: 이 행동 뒤에 이번 턴 order 차례가 남아 있는가(Showdown queue.willAct) */
  instructed?: { actionsRemain: boolean };
  defenderMove: Move;
  defenderKey: FighterKey;
  attacker: BattleFighterState;
  defender: BattleFighterState;
  defenderHpAtActionStart: number;
  actorPokemonId: string;
  defenderPokemonId: string;
  releasingCharge: boolean;
  actedBeforeThisAction: boolean;
  previousMoveUsedId: string | undefined;
  /** 덮어쓰기 전의 직전 기술(거대해머 판정, 8.3 D3-fix-106) */
  prevLastMoveId?: string;
  /** 8.3 D3-fix-59: 대상 없음 판정을 행동방해 판정(BeforeMove) 뒤로 미뤘다 — 사용 조건 게이트가 켜고 checkActionBlockers가 실행한다 */
  noTargetDeferred: boolean;
  /** 8.3 D3-fix-60: PP를 이미 냈는가(payMovePp는 멱등) / 난동 이어 쓰기 여부(행동방해 판정이 상태를 바꾸기 전에 정한다) */
  ppPaid: boolean;
  firstTurnOnlyFailed: boolean;
  continuingRampage: boolean;
  attackerHasEarlyBird: boolean;
  attackerAbility: Ability | undefined;
  defenderAbility: Ability | undefined;
  attackerBerriesBlocked: boolean;
  defenderBerriesBlocked: boolean;
  attackerItemIdBeforeAction: string | null;
  defenderItemIdBeforeAction: string | null;
  leppaRestoredPpItemName: string | undefined;
  /** 배틀스위치로 이번 행동에서 폼이 바뀌었으면 바뀐 폼 — 행동 로그의 stanceChange로 간다 */
  stanceChange: { to: "shield" | "blade" } | undefined;
  recharging: boolean;
  pressureExtraPpAbilityName: string | undefined;
  blocked: (reason: ActionBlockReason, selfDamage?: number, extra?: Partial<ActionLogEntry>) => ActionLogEntry;
  selfCuredStatus: StatusConditionState["condition"] | undefined;
  chargeStatRises: { stat: BattleStatKey; delta: number }[];
  sleepTalkCalledMoveName: string | undefined;
  copycatCalledMoveName: string | undefined;
  attackerItem: Item | undefined;
  defenderItem: Item | undefined;
  blockedByGoodAsGold: boolean;
  blockedBySubstitute: boolean;
  blockedByPowderImmunity: boolean;
  /** 짓궂은마음으로 우선도가 붙은 변화기를 쓴 행동인가 — 잠꼬대·흉내쟁이가 c.move를 덮어쓰기 전의 원래 기술로 정한다(Showdown 476행 이어받기, 8.3 D3-fix-64) */
  pranksterBoosted?: boolean;
  /** 짓궂은마음 면역: 이 행동이 악 타입 상대에게 통째로 무효다(명중·피해·부가효과·자기 효과 전부 없음) */
  blockedByPrankster?: boolean;
  /** 4) 선공 차단에서 정한 실효 우선도(특성 보정 포함) — 잠꼬대·흉내쟁이가 부른 기술을 재판정할 때 부른 쪽 값을 이어받는다(8.3 D3-fix-66 E8-63) */
  callerBlockPriority?: number;
  unseenFistPiercing: boolean;
  blockedByProtect: boolean;
  blockedByProtectMoveName: string | undefined;
  soundproofBlockedByAbilityName: string | undefined;
  bulletproofBlockedByAbilityName: string | undefined;
  /** 방진이 가루 기술을 막았을 때 특성 이름(풀 타입이면 비움 — 8.3 D3-fix-68) */
  powderBlockedByAbilityName: string | undefined;
  opponentEffectsBlocked: boolean;
  bouncedByMagicMirror: boolean;
  shellSideArmCategory: "physical" | "special" | undefined;
  contextEffectiveMove: Move;
  abilityOffenseMultiplier: number;
  /** resolveMoveContext에 넘긴 위력(웨더볼·필드 배율 반영, 위력 변동 전) — 테크니션 배율을 위력 확정 뒤 바로잡는 기준(8.3 D3-fix-65) */
  contextBasePower?: number | null;
  statOffenseMultiplier: number;
  abilityDefenseMultiplier: number;
  finalDefenseMultiplier: number;
  stabMultiplier: number;
  typeEffectiveness: number;
  absorbedByDefenderAbility: boolean;
  effectiveMove: Move;
  sheerForceAbilityName: string | undefined;
  flungItemId: string | undefined;
  ohkoBlockedByAbilityName: string | undefined;
  ohkoImmune: boolean;
  fickleBeamEmpowered: boolean;
  electromorphosisEmpoweredAbilityName: string | undefined;
  ownMoveTypeBoostMultiplier: number;
  rivalryMultiplier: number;
  changedOwnTypeTo: PokemonType | undefined;
  changedOwnTypeAbilityName: string | undefined;
  gemMultiplier: number;
  ateGemItemName: string | undefined;
  hitChance: number | null;
  /** 연속기 2타째 이후의 적중 확률(트리플악셀·찍찍베기만 첫 타와 다르다, 8.3 D3-fix-8) */
  perHitChance: number | null;
  defenderHideType: ChargeHideType | undefined;
  evadedByCharge: boolean;
  dodgedByItemName?: string;
  hit: boolean;
  selfDamageOnUse: number;
  /** (8.3 D3-fix-83) 철제광선 자해로 실제로 줄어든 HP(HP 상한 적용) */
  selfDamageHpLost: number;
  abilityAbsorbedMoveType: PokemonType | undefined;
  abilityAbsorbAbilityName: string | undefined;
  abilityAbsorbHealAmount: number;
  protectContactPenaltyMoveName: string | undefined;
  brokeProtectMoveName: string | undefined;
  protectContactDamage: number;
  protectContactLines: string[] | undefined;
  protectContactInflictedStatus: StatusConditionState["condition"] | undefined;
}

/**
 * 이번 행동의 c.move 치환(송전 타입·오라휠 모양 타입·원격 접촉 제거). 잠꼬대·흉내쟁이가 c.move를 바꾼 뒤에도 다시 부른다 —
 * Showdown은 부른 기술도 useMove의 ModifyType·ModifyMove를 다시 거친다(8.3 D3-fix-98). 같은 치환을 두 번 해도 결과가 같다.
 */
function rewriteMoveForAction(c: PreHitCtx) {
  // 송전: 지난(같은 턴 먼저 움직인) 상대가 송전을 성공시켰으면 이번 공격의 타입이 전기로 강제된다.
  // 자속·상성 전부 새 타입 기준으로 계산되도록 여기서 move 자체를 갈아끼운다(변화기는 제외).
  if (c.attacker.moveTypeOverrideThisTurn && c.move.category !== "status" && c.move.type !== null) {
    c.move = { ...c.move, type: c.attacker.moveTypeOverrideThisTurn };
  }
  // 오라휠(모르페코): 꼬르륵스위치 모양에 따라 타입을 전기/악으로 바꾼다(모양 없으면 full=전기).
  if (c.move.hungerSwitchType) {
    c.move = { ...c.move, type: c.attacker.hungerMode === "hangry" ? c.move.hungerSwitchType.hangry : c.move.hungerSwitchType.full };
  }
  // 원격: 접촉 판정을 지운다. 접촉 조건은 대부분 effectiveMove(resolveMoveContext가 다시 지운다)를 보고, c.move는 부리캐논 화상이 본다.
  if (c.attackerAbility?.movesIgnoreContact && c.move.makesContact) c.move = { ...c.move, makesContact: false };
}

/** 기술 치환(rewriteMoveForAction), 틀깨기·긴장감·곡예 등 이번 행동에 쓸 특성 바인딩 준비 */
function setupAbilityBindings(c: PreHitCtx) {

  // 일찍기상(잠듦 해제 확률 스케줄에 필요)·습기(자폭기 차단, 아래 0번)는 상태이상 판정보다도
  // 먼저 필요해서, attackerAbility/defenderAbility 전체를 원래보다 앞당겨 여기서 구해둔다.
  c.attackerHasEarlyBird = c.attacker.effectiveAbilityId === "일찍기상";
  // attackerAbility/defenderAbility도 매직미러 반사 구간에서 attacker/defender와 함께 맞바뀐다(let).
  c.attackerAbility = c.attacker.effectiveAbilityId ? getAbility(c.attacker.effectiveAbilityId) : undefined;
  const rawDefenderAbility = c.defender.effectiveAbilityId ? getAbility(c.defender.effectiveAbilityId) : undefined;
  // 틀깨기: 공격측이 이 특성이면 예외 목록에 없는 한 방어측 특성 전체를 무효화한다 — 이 지점에서
  // 한 번만 치환해두면 modifiers·absorbsType·hitTrigger·blocksOpponentStatDropsForStats 등
  // defenderAbility를 참조하는 아래 코드 전부가 자동으로 반영된다. (매직미러도 이 예외 목록에서
  // 빠져 있어, 공격측이 틀깨기면 여기서 defenderAbility가 undefined가 되고 반사도 자연히 무산된다.)
  c.defenderAbility = resolveEffectiveDefenderAbility(c.attackerAbility, rawDefenderAbility);

  // 공격측 특성(원격)이 정해진 여기서 이번 행동의 기술 치환을 한다.
  rewriteMoveForAction(c);

  // 긴장감: "이 특성을 가진 쪽의 상대"가 나무열매를 못 쓴다 — 방향이 헷갈리기 쉬운데, 내(공격측)
  // 나무열매가 막히는 건 상대(방어측)가 긴장감을 가졌을 때고, 상대(방어측) 나무열매가 막히는 건
  // 내(공격측)가 긴장감을 가졌을 때다. defenderAbility는 이미 틀깨기가 반영된 값이라(긴장감은
  // 틀깨기 예외 목록에 없음), 틀깨기 소유자가 공격하면 상대의 긴장감도 자연히 무시된다.
  c.attackerBerriesBlocked = !!c.defenderAbility?.preventsOpponentBerries;
  c.defenderBerriesBlocked = !!c.attackerAbility?.preventsOpponentBerries;

  // 곡예: "도구를 잃은 순간" 발동 여부를 판정하려면 이번 행동 시작 시점의 currentItemId를
  // 미리 기억해둬야 한다(행동 도중 나무열매 소모나 매지션 강탈로 값이 바뀔 수 있어서).
  c.attackerItemIdBeforeAction = c.attacker.currentItemId;
  c.defenderItemIdBeforeAction = c.defender.currentItemId;
}

/**
 * 프레셔 추가 차감량 — 상대 편 프레셔가 이 기술을 겨냥하면 `extraPpCostWhenTargeted`, 아니면 0(8.3 D3-fix-50 E8-32).
 * 면제: `pressureExempt`(자기·자기편 진영·아군 대상 76종). 저주는 사용자 타입에 따라 대상이 바뀐다 — 비고스트면 자기 대상이라 면제(Showdown `curse.onModifyMove`,
 * 판정은 mirroredEffects 저주 분기와 같은 `types.includes("고스트")`, 변환자재보다 앞이라 ModifyMove 시점과 같다). 틀깨기는 프레셔를 무시하지 못한다(무시 목록에 없음).
 */
function pressureExtraPp(c: PreHitCtx, targetMove: Move): number {
  const cost = c.defenderAbility?.extraPpCostWhenTargeted;
  if (!cost || targetMove.pressureExempt) return 0;
  if (targetMove.setsCurse && !c.attacker.types.includes("고스트")) return 0;
  return cost;
}

/** 프레셔 추가분을 `slotMoveId`(실제로 PP를 쓰는 슬롯)에서 뺀다. 판정 대상 기술(targetMove)과 슬롯이 다를 수 있다(잠꼬대·흉내쟁이 = 호출된 기술 기준, 호출한 슬롯에서 차감). */
function payPressure(c: PreHitCtx, slotMoveId: string, targetMove: Move) {
  const extra = pressureExtraPp(c, targetMove);
  const before = c.attacker.remainingPp[slotMoveId];
  if (!extra || before === undefined) return;
  c.attacker.remainingPp[slotMoveId] = Math.max(0, before - extra);
  if (c.attacker.remainingPp[slotMoveId] !== before) c.pressureExtraPpAbilityName = c.defenderAbility!.name;
}

/** PP를 지급해야 하는 막힘 사유 — Showdown에서 PP 차감(runMove 339행) 뒤인 TryMove·TryHit 단계(8.3 D3-fix-60). 그 밖의 사유는 BeforeMove라 PP를 깎지 않는다 */
const PP_PAYING_BLOCKS: ReadonlySet<ActionBlockReason> = new Set(["usageCondition", "queenlyMajesty", "psychicFieldPriority"]);

/**
 * PP 소모(난동·반동 턴 예외)와 프레셔 — 8.3 D3-fix-60부터 행동방해 판정(BeforeMove)을 통과한 뒤에 부른다(Showdown `deductPP`는 BeforeMove 뒤).
 * 멱등이라 정상 경로(checkActionBlockers 통과 직후)와 PP_PAYING_BLOCKS 사유의 `c.blocked`가 모두 불러도 한 번만 낸다.
 */
function payMovePp(c: PreHitCtx) {
  if (c.ppPaid) return;
  c.ppPaid = true;
  const continuingRampage = c.continuingRampage;
  if (!c.releasingCharge && !continuingRampage && !c.recharging && c.attacker.remainingPp[c.move.id] !== undefined) {
    const ppBefore = c.attacker.remainingPp[c.move.id];
    c.attacker.remainingPp[c.move.id] = Math.max(0, ppBefore - 1);
    // 과사열매: 이번 사용으로 PP가 정확히 0이 됐을 때(원래 0이던 걸 또 쓴 게 아니라)만 발동한다.
    if (
      ppBefore > 0 &&
      c.attacker.remainingPp[c.move.id] === 0 &&
      !c.attacker.itemConsumed &&
      !c.attackerAbility?.disablesOwnItemEffects &&
      !itemsSuppressedByRoom(c.state) &&
      !c.defenderBerriesBlocked
    ) {
      const itemForPp = c.attacker.currentItemId ? getItem(c.attacker.currentItemId) : undefined;
      // 과사열매도 나무열매라 긴장감에 막힌다(위 조건에서 이미 확인) — restoresPpOnZero 자체가
      // 나무열매 전용 필드라 별도 태그 없이도 이 게이트 하나로 충분하다.
      if (itemForPp?.restoresPpOnZero) {
        c.attacker.remainingPp[c.move.id] = Math.min(c.move.pp, itemForPp.restoresPpOnZero);
        consumeItem(c.attacker);
        c.leppaRestoredPpItemName = itemForPp.name;
      }
    }
  }

  // 프레셔: 상대(defender)가 이 특성이면 이 기술이 상대를 겨냥할 때 PP를 1 더 깎는다(Showdown `pressureTargets` — 자기·자기편 진영·아군 대상은 0).
  // 판정은 pressureExtraPp(면제 표시·저주 규칙). 과사열매 재판정 없이 단순 차감만 한다. 호출 계열(잠꼬대·흉내쟁이)은 호출된 기술 기준이라 아래에서 따로 차감한다.
  if (!c.releasingCharge && !continuingRampage && !c.recharging) payPressure(c, c.move.id, c.move);
}

/**
 * 행동 로그 생성기(`c.blocked`)와 반동 턴·난동 이어 쓰기 판정 — 사용 조건 게이트 앞에서 한 번 준비한다. PP는 여기서 내지 않는다(8.3 D3-fix-60).
 * PP_PAYING_BLOCKS 사유는 로그를 만들기 전에 PP를 낸다(로그에 싣는 과사열매·프레셔 기록이 차감 뒤 값이어야 한다).
 */
function prepareBlocked(c: PreHitCtx) {
  // 난동(ver.1.9): 이어 쓰는 턴은 PP를 쓰지 않는다(첫 턴만). 반동 턴(ver.1.9 A1)도 움직이지 않으니 PP 없음
  c.continuingRampage = c.attacker.volatile.active.rampage?.moveId === c.move.id;
  c.recharging = hasVolatile(c.attacker.volatile, "recharge");
  c.blocked = (
    reason: ActionBlockReason,
    selfDamage = 0,
    extra?: Partial<ActionLogEntry>,
  ): ActionLogEntry => {
    if (PP_PAYING_BLOCKS.has(reason)) payMovePp(c);
    return {
    actor: c.actorKey,
    actorPokemonId: c.actorPokemonId,
    defenderPokemonId: c.defenderPokemonId,
    move: c.move,
    blockedReason: reason,
    hit: false,
    critical: false,
    damage: 0,
    damagePercent: 0,
    typeEffectiveness: 1,
    defenderRemainingHp: c.defender.currentHp,
    selfDamage,
    attackerRemainingHp: c.attacker.currentHp,
    fainted: false,
    selfFainted: isFainted(c.attacker),
    recoilDamage: 0,
    leppaRestoredPpItemName: c.leppaRestoredPpItemName,
    stanceChange: c.stanceChange,
    pressureExtraPpAbilityName: c.pressureExtraPpAbilityName,
    // 부른 기술이 막혀도 "○○의 흉내쟁이!" 줄이 남게 여기서 싣는다(8.3 D3-fix-104)
    sleepTalkCalledMoveName: c.sleepTalkCalledMoveName,
    copycatCalledMoveName: c.copycatCalledMoveName,
    ...extra,
    };
  };
}

/**
 * 배틀스위치(킬가르도): 데미지 기술이면 블레이드폼, 킹실드(revertMoveId)면 실드폼, 그 외 변화기는 유지한다.
 * Showdown 순서는 BeforeMove(행동 불가) → ModifyMove(여기) → onTry(성공 판정)이라 기술이 실패해도 바뀐다(8.3 R8).
 * 스탯 재계산은 데미지 계산보다 먼저라 이번 공격에 새 폼의 실수치가 반영된다. 이미 그 폼이면 아무것도 안 한다(이벤트도 없다).
 */
function applyStanceChange(c: PreHitCtx, move: Move) {
  const forms = c.attacker.stanceChangeForms;
  if (!forms) return;
  const nextForm: "shield" | "blade" =
    move.id === forms.revertMoveId ? "shield" : move.category !== "status" ? "blade" : (c.attacker.currentStanceForm ?? "shield");
  if (nextForm === c.attacker.currentStanceForm) return;
  const nextBaseStats = nextForm === "blade" ? forms.bladeBaseStats : forms.shieldBaseStats;
  c.attacker.realStats = computeRealStats(nextBaseStats, c.attacker.slot.points, c.attacker.slot.nature);
  c.attacker.currentStanceForm = nextForm;
  c.stanceChange = { to: nextForm };
}

/**
 * "대상 없음"(먼저 움직인 상대가 이번 턴 반동·교체 직후 설치물로 이미 쓰러짐) 판정 — 8.3 D3-fix-56(E8-51 a~e·R-i·R-g).
 * 살아 있는 대상이 필요한 기술에 더해 고스트 저주·록온·문어굳히기도 실패한다. 미래예지(쓰러진 자리에 예약)는 예외, 차지 기술의 준비 턴도 성공한다
 * (`final`이면 준비를 생략하고 곧장 발사하는 경우·호출 기술 확정 뒤라 예외 없음). 자폭류는 실패해도 사용자가 기절한다(습기 사용자 제외 — Showdown `TryMove`).
 * `needsLivingTarget`은 타입 흡수 판정(moveContext)도 써서 그대로 두고, 고스트 저주·록온·문어굳히기를 더한 `targetsFoePokemon`(짓궂은마음 면역과 공용, fix-64)을 쓴다.
 */
function noTargetApplies(c: PreHitCtx, final: boolean): boolean {
  if (!isFainted(c.defender) || c.move.delayedAttackTurns) return false;
  if (!final && c.move.chargeTurn && !c.releasingCharge) return false;
  return targetsFoePokemon(c.move, c.attacker);
}

function noTargetGate(c: PreHitCtx, final: boolean, extra?: Partial<ActionLogEntry>) {
  if (!noTargetApplies(c, final)) return undefined;
  if (c.move.selfFaints && !c.move.selfFaintsOnlyIfHit && !c.attackerAbility?.preventsSelfFaintMoves) c.attacker.currentHp = 0;
  return { value: c.blocked("usageCondition", 0, extra) };
}

/** 반동 턴·사용 조건·필드/날씨/중복 사용 제약 — 걸리면 실패로 끝난다 */
function checkUsageGates(c: PreHitCtx) {

  // 반동 턴(ver.1.9 A1): 무엇보다 먼저 — 상태이상 판정(잠듦 카운터 등)·사용 조건보다 앞서 막고 반동을 소모한다. 이전엔 상태이상
  // 판정 뒤라 마비로 못 움직이면 반동이 다음 턴까지 남았다.
  if (c.recharging) {
    c.attacker.volatile = consumeVolatileTurn(c.attacker.volatile, "recharge");
    return { value: c.blocked("recharge") };
  }

  // 0) 사용 조건이 있는 기술(코골기=잠든 상태 전용, 속이기=첫 턴 전용). 상태이상/행동방해
  // 판정보다 먼저 확인한다 — 조건 자체를 못 채우면 애초에 시도조차 안 한 것으로 취급.
  // 속이기: 이 포켓몬이 등장한 뒤 처음 행동을 개시하는 턴에만 성공한다(리드의 1턴, 교체·유턴
  // 으로 나온 뒤 첫 행동 턴 등). 배틀 전체의 턴 번호가 아니라 파이터별 등장 후 행동 여부로 본다.
  c.actedBeforeThisAction = !!c.attacker.hasActedSinceSwitchIn;
  c.firstTurnOnlyFailed = c.move.usageCondition === "first-turn-only" && c.actedBeforeThisAction;
  // resolveAction이 이 파이터에 대해 돌았다는 건 이번 턴에 자기 행동을 개시했다는 뜻 —
  // 이후 usageCondition 실패로 막히거나 마비·풀죽음으로 못 움직여도 속이기 창은 소진된 것.
  c.attacker.hasActedSinceSwitchIn = true;
  // 먼저 움직인 상대가 이번 턴 자기 반동 등으로, 또는 교체 직후 설치물로 쓰러졌으면, 살아 있는 대상이 필요한 기술은 "그러나 실패했다!"로 처리한다(7.3 B4).
  // 자기 대상·필드 기술(칼춤·스텔스록 등)은 그대로 실행된다. 세부 판정은 noTargetGate(8.3 D3-fix-56).
  // 8.3 D3-fix-59: 판정은 행동방해 판정(BeforeMove) 뒤로 미룬다(checkActionBlockers). 뒤 게이트는 Showdown에서 모두 대상 확인 뒤(TryMove·onTry)라 건너뛴다(R1).
  if (noTargetApplies(c, false)) { c.noTargetDeferred = true; return undefined; }
}

/**
 * 8.3 D3-fix-61 (E8-53) 기술 자신의 사용 조건 게이트(아이언롤러·비장의무기·기습·폴터가이스트·습기 등, Showdown TryMove·onTry) — 행동방해 판정(BeforeMove)과 PP 차감 뒤,
 * 여왕의위엄(TryMove) 뒤·사이코필드(TryHit) 앞에서 checkActionBlockers가 부른다. 막히면 PP는 이미 낸 채(PP_PAYING_BLOCKS)다.
 * 코골기·잠꼬대("잠들어 있어야 한다")도 같은 onTry라 풀죽음·혼란·마비 뒤에 실패한다(N1).
 */
function checkMoveTryGates(c: PreHitCtx) {
  // 전광쌍격(Move.losesTypeAfterUse): 그 타입이 없으면 실패 — Showdown `onTryMove`(PP 차감 뒤). 8.3 D3-fix-63
  if (c.move.losesTypeAfterUse && !c.attacker.types.includes(c.move.losesTypeAfterUse)) return { value: c.blocked("usageCondition") };
  if (c.move.usageCondition === "sleep-only" && c.attacker.status.condition !== "sleep") return { value: c.blocked("usageCondition") };
  if (c.move.failsInSingles) return { value: c.blocked("usageCondition") }; // 분노가루·날따름·순서미루기·도우미·아로마미스트(8.3 D3-fix-112)
  if (c.firstTurnOnlyFailed) return { value: c.blocked("usageCondition") };
  // 아이언롤러: 활성화된 필드가 하나도 없으면 실패한다(본가 규칙)
  if (c.move.usageCondition === "field-required" && !c.state.field) {
    return { value: c.blocked("usageCondition") };
  }
  // 오로라베일: 지정된 날씨(눈)가 아니면 실패한다
  if (c.move.usageCondition === "weather-required" && activeWeather(c.state) !== c.move.requiresWeather) {
    return { value: c.blocked("usageCondition") };
  }
  // 비장의무기: 자신의 다른 기술(remainingPp에 등록된 id들)을 전부 한 번씩 사용하기 전까지는 실패.
  // 배우지 않은 채 부른(흉내쟁이) 비장의무기도 실패(Showdown lastresort.onTry, 8.3 D3-fix-104)
  if (isLastResortLocked(c.attacker, c.move)) return { value: c.blocked("usageCondition") };
  // 소란피기(ver.1.9): 소란 중에는 잠자기가 실패한다(잠들 수 없음)
  if (c.move.restSleep && c.attacker.sleepBlockedByUproar) {
    return { value: c.blocked("usageCondition") };
  }
  // 배수의진(ver.1.9): 이미 배수의진 상태면 실패(본가 규칙)
  if (c.move.usageCondition === "not-no-retreat" && hasVolatile(c.attacker.volatile, "noRetreat")) {
    return { value: c.blocked("usageCondition") };
  }
  // 토해내기: 비축 스택이 0이면 쓸 수 없다.
  if (c.move.spitUpPower && (c.attacker.stockpileCount ?? 0) === 0) {
    return { value: c.blocked("usageCondition") };
  }
  // 비축하기: 이미 3스택이면 더 비축할 수 없다(본가 규칙 — 실패 처리).
  if (c.move.addsStockpile && (c.attacker.stockpileCount ?? 0) >= 3) {
    return { value: c.blocked("usageCondition") };
  }
  // 거대해머(8.3 D3-fix-106): 직전에 고른 기술이 이 기술이면 쓸 수 없다. 화면·AI는 고르지 못하게 막고, 여기는 그대로 넘어온 경우다.
  // 같은 턴에 앙코르가 바꿔 넣은 경우만 나간다(Showdown은 선택 시점에만 막는다).
  if (
    c.move.cannotUseConsecutively &&
    c.prevLastMoveId === c.move.id &&
    c.attacker.encoreForcedMoveId !== c.move.id &&
    !c.instructed // 지휘로 다시 쓴 거대해머는 막지 않는다(Showdown onDisableMove는 선택 시점뿐, 8.3 D3-fix-117 N3)
  ) {
    return { value: c.blocked("usageCondition") };
  }
  // 기습: 상대보다 먼저 움직이지 않으면(movesSecond) 실패, 상대가 이번 턴 고른 기술이
  // 데미지 기술(물리/특수)이 아니면(=변화기를 냈거나, 자기 자신의 usageCondition 미충족 등으로
  // 어차피 데미지를 안 낼 예정이면) 실패한다. 본가 규칙과 동일하게 defenderMove의 category만
  // 보고 판정 — 상대가 상태이상으로 실제 행동에 실패할지 여부까지는 반영하지 않는다(동시 비공개
  // 선택 방식이라 이 시뮬레이터 구조상 그 정보까지 반영하려면 판정 순서 자체를 바꿔야 함).
  if (
    c.move.usageCondition === "opponent-damaging-move-only" &&
    (c.movesSecond || (c.defenderMove.category !== "physical" && c.defenderMove.category !== "special"))
  ) {
    return { value: c.blocked("usageCondition") };
  }
  // 폴터가이스트: 상대가 도구를 지니고 있지 않으면 실패한다(매직룸·무기력 등 효과 정지와는 무관하게 "지니고 있는지"만 본다)
  if (c.move.usageCondition === "target-has-item" && !c.defender.currentItemId) {
    return { value: c.blocked("usageCondition") };
  }
  // 트림: 이 배틀에서 나무열매를 먹은 적이 있어야 한다(Showdown belch.onTry — 8.3 D3-fix-80)
  if (c.move.usageCondition === "ate-berry" && !c.attacker.ateBerry) {
    return { value: c.blocked("usageCondition") };
  }
  // 기선제압: 상대가 이번 턴 고른 기술이 선제기(우선도 > 0 데미지 기술)이고 내가 먼저 움직여야 성공한다
  if (
    c.move.usageCondition === "opponent-priority-move-only" &&
    (c.movesSecond ||
      (c.defenderMove.category !== "physical" && c.defenderMove.category !== "special") ||
      c.defenderMove.priority <= 0)
  ) {
    return { value: c.blocked("usageCondition") };
  }
  // 습기: 자신이든 상대든 이 특성이 있으면 자폭류 기술(대폭발 등) 자체를 쓸 수 없다.
  if (c.move.selfFaints && !c.move.selfFaintsOnlyIfHit && (c.attackerAbility?.preventsSelfFaintMoves || c.defenderAbility?.preventsSelfFaintMoves)) {
    return { value: c.blocked("usageCondition") };
  }
}

/** 수면·얼음·풀죽음·도발/사슬묶기/앙코르·혼란·헤롱헤롱·마비·여왕의위엄·사이코필드 순(Showdown BeforeMove → TryMove → TryHit)으로 행동이 막히는지 */
function checkActionBlockers(c: PreHitCtx) {

  // 1) 주 상태이상(잠듦/얼음)으로 행동 자체가 막히는지(마비는 혼란·헤롱헤롱 뒤 3-2). 잠듦/얼음은 이 판정 안에서
  // 자체 해제 카운터가 갱신되므로 결과를 attacker.status에 반드시 반영해야 한다.
  // 코골기처럼 "잠든 상태에서만" 쓸 수 있는 기술은 본가에서 잠듦이 행동을 막는 예외라,
  // 일반 잠듦 차단을 건너뛰고 별도로 처리한다 — 해제 판정/카운터 자체는 그대로 진행시킨다.
  const preActionStatus = c.attacker.status.condition;


  // 1-1) 불사르기·열사의대지·플레어드라이브 등 "사용 직전 사용자의 얼음 상태를 치유한다" 기술은
  // 매턴 해제 확률 판정 없이 무조건 먼저 해동된 뒤 기술이 정상적으로 나간다.
  if (c.attacker.status.condition === "freeze" && c.move.thawsUserOnUse && (!c.move.losesTypeAfterUse || c.attacker.types.includes(c.move.losesTypeAfterUse))) {
    c.attacker.status = { ...NO_STATUS_CONDITION };
    c.selfCuredStatus = "freeze";
  } else if (c.move.usageCondition === "sleep-only" && c.attacker.status.condition === "sleep") {
    const wakeCheck = checkStatusActionBlock(c.attacker.status, c.random, c.attackerHasEarlyBird);
    c.attacker.status = wakeCheck.nextState;
  } else {
    const statusCheck = checkStatusActionBlock(c.attacker.status, c.random, c.attackerHasEarlyBird);
    c.attacker.status = statusCheck.nextState;
    if (statusCheck.blocked) return { value: c.blocked("status", 0, { blockedByStatus: preActionStatus ?? undefined }) };
    // 잠듦/얼음이 이번 판정에서 자연 해제됐으면(매턴 확률 스케줄) 로그에 남긴다 — 물거품아리아 같은
    // 명시적 치료(curesStatus)와는 다른 경로라 여기서 별도로 잡아야 한다.
    if ((preActionStatus === "sleep" || preActionStatus === "freeze") && !c.attacker.status.condition) {
      c.selfCuredStatus = preActionStatus;
    }
  }

  // 2) 풀죽음: 1턴짜리 행동방해. 걸려있으면 이번 턴 소모하고 못 움직인다(반동은 위에서 먼저)
  if (hasVolatile(c.attacker.volatile, "flinch")) {
    c.attacker.volatile = consumeVolatileTurn(c.attacker.volatile, "flinch");
    // 불굴의마음(8.3 D3-fix-18): 풀죽음으로 행동이 **막히는 순간**에만 오른다(Showdown steadfast.onFlinch ← flinch.onBeforeMove, 우선도 8).
    // 이미 움직인 뒤 걸린 풀죽음·수면·얼음·재충전으로 먼저 막힌 턴에는 여기까지 오지 않아 오르지 않고, 혼란·마비보다는 먼저라 그 턴에도 오른다.
    // 랭크 변화는 새 로그 줄·필드 없이 상태 스냅샷으로만 드러난다(사용자 결정 2026-11-18).
    const boost = c.attackerAbility?.boostsStatOnFlinch;
    if (boost) c.attacker.stages = applyStageDelta(c.attacker.stages, boost.stat, contraryDelta(c.attacker, boost.delta));
    return { value: c.blocked("flinch") };
  }

  // 2-0) 도발/사슬묶기/앙코르: 이번 턴 고른 기술이 제약을 어기면 실패한다. 차지 기술 2턴째
  // (releasingCharge)는 지난 턴에 이미 확정된 선택이라 이 판정에서 제외한다. 지속 턴수는 여기서 줄이지 않는다 —
  // 8.3 D3-fix-20부터 턴 종료(finishTurn tickBlockVolatiles)에 줄어 걸린 턴·못 움직인 턴(수면·마비 등)도 센다.
  // 여러 제약이 동시에 걸려있으면 첫 번째로 걸린 이유(도발 > 사슬묶기 > 앙코르 순)만 대표로 보고한다.
  if (!c.releasingCharge) {
    let restrictionBlockedKind: "taunt" | "disable" | "encore" | "torment" | "imprison" | "gravity" | "healBlock" | "throatChop" | undefined;
    if (hasVolatile(c.attacker.volatile, "taunt")) {
      if (c.move.category === "status") restrictionBlockedKind = "taunt";
    }
    const disableEntry = c.attacker.volatile.active.disable;
    if (disableEntry) {
      if (disableEntry.moveId === c.move.id) restrictionBlockedKind ??= "disable";
    }
    const encoreEntry = c.attacker.volatile.active.encore;
    if (encoreEntry) {
      if (encoreEntry.moveId !== c.move.id) restrictionBlockedKind ??= "encore";
    }
    // 트집(트랙 M2): 직전에 쓴 기술을 다시 못 쓴다(다음 턴부터). 봉인(트랙 M2): 봉인을 쓴 상대가 배운 기술은 못 쓴다.
    // 둘 다 물러나기 전까지 이어져 턴 소모가 없다.
    // 트집은 턴 시작에 이미 걸려 있었을 때만 막는다(8.3 D3-fix-62, Showdown torment는 onDisableMove뿐). runTurn 밖 호출로 값이 없으면(undefined) 기존대로 막는다.
    if (hasVolatile(c.attacker.volatile, "torment") && c.attacker.tormentedAtTurnStart !== false && c.attacker.lastMoveId === c.move.id && !c.instructed) restrictionBlockedKind ??= "torment"; // 지휘로 다시 쓴 기술은 막지 않는다(8.3 D3-fix-117 N3)
    if (hasVolatile(c.defender.volatile, "imprison") && c.defender.remainingPp[c.move.id] !== undefined) {
      restrictionBlockedKind ??= "imprison";
    }
    restrictionBlockedKind ??= moveRestrictionOf(c.attacker, c.move, c.state);
    // 발버둥은 이 제약들을 전부 무시하고 나간다(본가 규칙): 앙코르로 변화기가 강제됐는데 도발로
    // 그 변화기를 못 쓰는 등, 고를 수 있는 기술이 하나도 없을 때의 폴백. 지속 턴수는 위에서 이미
    // 소모시켰으므로 앙코르·도발·사슬묶기 카운트다운은 정상 진행된다(백로그 §7-5).
    if (restrictionBlockedKind && c.move.id !== STRUGGLE_MOVE.id) {
      return { value: c.blocked("moveRestricted", 0, { moveRestrictionKind: restrictionBlockedKind }) };
    }
  }

  // 3) 혼란: 매 행동 판정마다 지속 턴수를 소모하고, 1/3 확률로 자멸(물리 40위력 자가타격)한다.
  // 자멸하면 이번 턴은 그걸로 끝 — 원래 쓰려던 기술은 실행되지 않는다.
  if (hasVolatile(c.attacker.volatile, "confusion")) {
    c.attacker.volatile = consumeVolatileTurn(c.attacker.volatile, "confusion");
    if (c.random() < CONFUSION_SELF_HIT_CHANCE) {
      // 8.3 D3-fix-16: Showdown getConfusionDamage — 공격·방어 모두 자기 랭크를 반영하고 난수는 85~100% 정수 16단계(본 피해 경로와 같은 굴림식).
      // 특성·도구·화상·자속은 넘기지 않는다(Showdown calculateStat은 ModifyAtk/Def·천진을 부르지 않는다).
      const selfHit = computeDamage(c.attacker.realStats, c.attacker.realStats, c.attacker.types, CONFUSION_SELF_HIT_MOVE, {
        attackerStages: c.attacker.stages,
        defenderStages: c.attacker.stages,
        randomRoll: (DAMAGE_ROLL_MIN_PERCENT + Math.floor(c.random() * DAMAGE_ROLL_STEP_COUNT)) / 100,
      });
      const selfDamage = selfHit?.damage ?? 0;
      c.attacker.currentHp = Math.max(0, c.attacker.currentHp - selfDamage);
      return { value: c.blocked("confusion", selfDamage) };
    }
  }

  // 3-1) 헤롱헤롱(매혹): ingrain/leechSeed와 같은 "배틀 끝까지 유지"형이라 턴수를 소모하지 않는다
  // (consumeVolatileTurn 호출 없음). 건 쪽이 교체·기절하면 풀린다(performSwitch·아래 가드). 걸려있는 동안 매
  // 행동 판정마다 50% 확률로 그 턴 행동을 통째로 못 한다.
  if (hasVolatile(c.attacker.volatile, "attract")) {
    // 8.3 D3-fix-19: 건 쪽이 이 턴 안에 이미 기절했으면(반동기·생명의구슬·반사 등) Showdown은 기절 즉시 isActive=false → 행동 종료 Update에서 헤롱헤롱을 푼다.
    // 굴림(난수) 없이 풀고 이 행동을 이어 간다. 교체로 떠난 경우는 performSwitch가 푼다.
    if (isFainted(c.defender)) {
      const { attract: _released, ...rest } = c.attacker.volatile.active;
      c.attacker.volatile = { active: rest };
    } else if (c.random() < ATTRACT_ACTION_BLOCK_CHANCE) {
      return { value: c.blocked("attract") };
    }
  }

  // 3-2) 마비: 12.5% 확률로 그 턴 행동을 못 한다. Showdown BeforeMove 우선도 1이라 혼란(3)·헤롱헤롱(2) 뒤 맨 마지막이다(8.3 D3-fix-17 — 이전엔 수면·얼음과 같은
  // 맨 앞). 속보 등은 스피드만 면제하고 행동 불능 확률에는 영향이 없다.
  if (c.attacker.status.condition === "paralysis" && c.random() < PARALYSIS_ACTION_FAIL_CHANCE) {
    return { value: c.blocked("status", 0, { blockedByStatus: "paralysis" }) };
  }
  // 힘껏펀치: BeforeMove 이벤트가 다 끝난 뒤의 beforeMoveCallback(Showdown) — 쓰기 전에 몸에 피해를 받았으면 기술이 나가지 않는다
  if (c.attacker.focusPunch === "lost") return { value: c.blocked("focusLost") };

  // 구애 + 흉내쟁이 → 충전(8.3 D3-fix-104): 잠금은 흉내쟁이라 2턴째의 저장된 기술은 실패한다(Showdown choicelock.onBeforeMove, PP 없음)
  if (c.releasingCharge) {
    const locked = choiceLockedMoveOf(c.attacker, c.state);
    if (locked && locked !== c.move.id && getMove(locked)?.callsLastMoveInBattle) return { value: c.blocked("usageCondition") };
  }

  // 3-3) 대상 없음(8.3 D3-fix-59, E8-51 f): Showdown은 BeforeMove 통과 뒤 lastMove·구애 고정을 기록하고 [notarget]으로 실패한다. 여왕의위엄·사이코필드(4)는 대상 확인 앞이 아니라
  // 쓰러진 대상 때문에 발동하지 않으므로 그 앞에서 끝낸다. blocked()가 호출 시점의 폼 변화(stanceChange)를 싣는다.
  if (c.noTargetDeferred) {
    recordChosenMove(c);
    recordMoveUse(c, c.move);
    applyStanceChange(c, c.move);
    return noTargetGate(c, false);
  }

  // PP(deductPP)와 폼 변화(ModifyMove)는 Showdown에서 TryMove 앞이다 — 여왕의위엄·사이코필드·게이트로 막힌 턴에도 PP가 나가고 킬가르도 폼이 바뀐다(8.3 D3-fix-60·61 N2).
  payMovePp(c);
  recordChosenMove(c);
  applyStanceChange(c, c.move);
  // 4) 여왕의위엄·테일아머 → 사이코필드: 우선도 +1 이상인 기술이 "상대를 겨냥"하면 그 기술 자체가 실패한다.
  // Showdown은 BeforeMove가 전부 끝난 뒤 TryMove(여왕의위엄) → TryHit(사이코필드) 순서라 혼란·헤롱헤롱·마비 뒤, 여왕의위엄이 사이코필드보다 먼저다(8.3 D3-fix-17).
  // 짓궂은마음으로 변화기 우선도가 올라간 경우도 반영해야 해서 원본 우선도가 아니라 특성
  // 보정을 더한 실제 우선도로 판정한다 — 단, 순풍·리플렉터·빛의장막처럼 상대를 겨냥하지 않는
  // 변화기는 우선도가 올라가 있어도 막히지 않는다(isOpponentTargetingMove가 그 축을 가른다).
  const effectivePriorityForBlock =
    c.move.priority + getAbilityPriorityBoost(c.move, c.attackerAbility, c.attacker.currentHp === c.attacker.maxHp);
  c.callerBlockPriority = effectivePriorityForBlock;
  // 준비 턴은 선공 차단보다 앞에서 끝난다(Showdown 기술 TryMove → onFoeTryMove, 8.3 D3-fix-104) — 질풍날개 공중날기는 2턴째에 막힌다
  const preparing = !!c.move.chargeTurn && !c.releasingCharge && !skipsChargeTurn(c);
  // 여왕의위엄·테일아머: 방어측이 이 특성이면 상대의 우선도 +1↑ 공격 기술이 자신을 겨냥할 때 실패한다.
  // 사이코필드 차단과 같은 축(isOpponentTargetingMove) — 순풍·방어 같은 자기/필드 기술은 제외.
  if (
    !preparing &&
    c.defenderAbility?.blocksOpponentPriorityMoves &&
    effectivePriorityForBlock >= 1 &&
    isOpponentTargetingMove(c.move)
  ) {
    return { value: c.blocked("queenlyMajesty") };
  }
  {
    const g = checkMoveTryGates(c);
    if (g) return g;
  }

  if (!preparing && isPriorityMoveBlockedByField(c.state.field, effectivePriorityForBlock, c.move, isGrounded(c.state, c.defender, c.defenderAbility))) {
    applyProtean(c, c.move); // 사이코필드(TryHit)는 PrepareHit 뒤다
    return { value: c.blocked("psychicFieldPriority", 0, { changedOwnTypeTo: c.changedOwnTypeTo, changedOwnTypeAbilityName: c.changedOwnTypeAbilityName }) };
  }
}

/** 호출 경로 전용 선공 차단 판정(여왕의위엄·테일아머 → 사이코필드) — 부른 기술(c.move)·부른 쪽 우선도 기준. 부른 기술의 게이트(checkMoveTryGates)는 handleChargeAndCopyMoves가 따로 부른다(8.3 D3-fix-104·109) */
function priorityBlockReason(c: PreHitCtx, priority: number): "queenlyMajesty" | "psychicFieldPriority" | null {
  if (c.defenderAbility?.blocksOpponentPriorityMoves && priority >= 1 && isOpponentTargetingMove(c.move)) return "queenlyMajesty";
  if (isPriorityMoveBlockedByField(c.state.field, priority, c.move, isGrounded(c.state, c.defender, c.defenderAbility))) return "psychicFieldPriority";
  return null;
}

/** 날씨(·메가솔라)로 준비 턴을 건너뛰는지 */
function skipsChargeTurn(c: PreHitCtx): boolean {
  return (
    c.move.chargeSkipWeather !== undefined &&
    (activeWeather(c.state) === c.move.chargeSkipWeather ||
      (c.move.chargeSkipWeather === "쾌청" && !!c.attackerAbility?.treatsOwnWeatherAsSun))
  );
}

/** 차지 1턴째. 직접 쓴 기술은 맨 앞에서, 흉내쟁이가 부른 기술은 사용 제한·대상 확인 뒤에 부른다(8.3 D3-fix-104) */
function startCharge(c: PreHitCtx) {

  // 4) 차지 기술 1턴째(공중날기 등): 준비만 하고 이번 턴엔 데미지를 주지 않는다. 맑음 날씨의
  // 솔라빔처럼 chargeSkipWeather가 현재 날씨와 일치하면 준비 없이 곧장 2턴째처럼 실행한다.
  // releasingCharge면 이미 2턴째(위에서 move를 저장된 기술로 바꿔치기했음)라 여기 안 들어온다.
  // 로그용: 차지 1턴째 상승분. 비 오는 일렉트로빔처럼 준비 없이 바로 발사하면 resolveAction이 결과의 selfStatRises에 합친다
  c.chargeStatRises = [];
  if (c.move.chargeTurn && !c.releasingCharge) {
    // 메테오빔·일렉트로빔: 능력치 상승은 "이 기술을 쓴 턴"(=1턴째, 준비 선언 시점) 기준이라
    // chargeSkipWeather로 준비 턴 자체가 생략되는 경우(비 오는 일렉트로빔)에도 여기서 적용한다.
    // move.statChanges(2턴째 공격 판정에서 쓰는 필드)와 겹치지 않게 별도 필드로 받는다.
    if (c.move.chargeStatChanges) {
      const stagesBefore = c.attacker.stages;
      c.attacker.stages = applyMoveStatChanges(
        c.attacker.stages,
        contraryMoveFor({ ...c.move, statChanges: c.move.chargeStatChanges }, c.attacker),
        "self",
        { userTypes: c.attacker.types },
      );
      for (const sc of c.move.chargeStatChanges) {
        const stat = sc.stat as BattleStatKey;
        const delta = c.attacker.stages[stat] - stagesBefore[stat];
        if (delta > 0) c.chargeStatRises.push({ stat, delta });
      }
    }
    // 메가솔라: 쾌청 조건 차지 스킵기(솔라빔)를 날씨와 무관하게 준비 턴 없이 발동시킨다.
    if (skipsChargeTurn(c)) {
      // 준비 없이 곧장 발사하는 경우 — 능력치 상승(위)을 적용한 뒤 대상 없음을 판정한다(Showdown: 일렉트로빔 비는 특공 +1 후 실패)
      const r = noTargetGate(c, true, { selfStatRises: c.chargeStatRises.length ? c.chargeStatRises : undefined });
      if (r) return r;
    } else {
      c.attacker.chargingMoveId = c.move.id;
      applyProtean(c, c.move); // 준비 턴에 발동한다(Showdown twoturnmove의 PrepareHit)
      return { value: {
        changedOwnTypeTo: c.changedOwnTypeTo,
        changedOwnTypeAbilityName: c.changedOwnTypeAbilityName,
        actor: c.actorKey,
        actorPokemonId: c.actorPokemonId,
        defenderPokemonId: c.defenderPokemonId,
        move: c.move,
        hit: true,
        critical: false,
        damage: 0,
        damagePercent: 0,
        typeEffectiveness: 1,
        defenderRemainingHp: c.defender.currentHp,
        selfDamage: 0,
        attackerRemainingHp: c.attacker.currentHp,
        fainted: false,
        selfFainted: false,
        recoilDamage: 0,
        charging: true,
        selfStatRises: c.chargeStatRises.length ? c.chargeStatRises : undefined,
        leppaRestoredPpItemName: c.leppaRestoredPpItemName,
        stanceChange: c.stanceChange,
        copycatCalledMoveName: c.copycatCalledMoveName, // 준비 턴에도 "○○의 흉내쟁이!" 줄을 그린다
      } };
    }
  }
}

/** 잠꼬대로 나갈 수 있는 기술(Showdown sleeptalk: nosleeptalk·charge만 뺀다. 사용 조건 기술은 후보이고 부른 뒤 실패, 8.3 D3-fix-109) */
export function sleepTalkCandidates(fighter: BattleFighterState, sleepTalk: Move): Move[] {
  return Object.keys(fighter.remainingPp)
    .map((id) => getMove(id))
    .filter((m): m is Move => !!m && m.id !== sleepTalk.id && !m.chargeTurn && !m.excludedFromSleepTalk);
}

/** 차지 1턴째·잠꼬대·흉내쟁이·서투름 도구 무효 */
function handleChargeAndCopyMoves(c: PreHitCtx) {
  const direct = startCharge(c);
  if (direct) return direct;

  // 잠꼬대: 여기까지 왔다는 건 잠든 채로 이 기술을 실제로 선택했다는 뜻(usageCondition 게이트를
  // 이미 통과) — 이 시점부터는 잠꼬대 자신 대신 자신이 배운 다른 기술 중 하나를 무작위로 대신
  // 발동시킨다. PP는 잠꼬대 자신만 이미 위에서 소모했고, 대신 나가는 기술의 PP는 건드리지 않는다
  // (본가와 동일). 이 아래로는 move가 그 대신 나간 기술을 가리키므로, 특성 배율/자속/타입상성/
  // 우선도 등 이후의 모든 판정이 자동으로 그 기술 기준으로 이뤄진다.

  // 짓궂은마음 표식은 호출 기술로 덮어쓰기 전에 저장한다 — 잠꼬대(변화기)가 부른 공격기도 표식을 이어받는다(Showdown 476행).
  c.pranksterBoosted = !!c.attackerAbility?.statusMovePriorityBoost && c.move.category === "status";
  if (c.move.callsRandomLearnedMove) {
    const candidates = sleepTalkCandidates(c.attacker, c.move);
    if (candidates.length === 0) {
      // 배운 기술이 잠꼬대 하나뿐이거나 전부 제외 대상이면 대신 낼 기술이 없어 실패한다.
      return { value: c.blocked("usageCondition") };
    }
    const chosen = candidates[Math.floor(c.random() * candidates.length)];
    c.sleepTalkCalledMoveName = chosen.name;
    payPressure(c, c.move.id, chosen); // 프레셔는 호출된 기술의 대상으로 판정하고 잠꼬대 슬롯에서 뺀다(8.3 D3-fix-50)
    c.move = chosen;
  }

  // 흉내쟁이(트랙 M2): 배틀에서 직전에 나온 기술(누가 썼든 — 이번 턴 상대가 먼저 썼으면 그 기술)을
  // 대신 쓴다. 나온 기술이 없거나 따라 쓸 수 없는 기술이면 실패. 잠꼬대처럼 PP는 흉내쟁이 것만 쓴다.
  // 부른 기술의 충전·사용 조건은 아래에서 그 기술 기준으로 판정한다(8.3 D3-fix-104).

  if (c.move.callsLastMoveInBattle) {
    const copied = c.previousMoveUsedId ? getMove(c.previousMoveUsedId) : undefined;
    if (!copied || !isCopyableMove(copied)) return { value: c.blocked("usageCondition", 0, { nothingToCopy: !copied || undefined }) };
    c.copycatCalledMoveName = copied.name;
    payPressure(c, c.move.id, copied); // 프레셔는 호출된 기술의 대상으로 판정하고 흉내쟁이 슬롯에서 뺀다(8.3 D3-fix-50)
    c.move = copied;
  }

  rewriteMoveForAction(c);

  // 잠꼬대·흉내쟁이가 부른 기술은 위 게이트를 거치지 않았으므로 쓰러진 대상에 대해 한 번 더 판정한다(8.3 D3-fix-56 R-i). 부른 기술 이름은 로그에 남긴다.
  if (c.sleepTalkCalledMoveName || c.copycatCalledMoveName) {
    c.state.lastMoveUsedId = c.move.id; // 막히거나 준비만 해도 직전 기술은 부른 기술이다(8.3 D3-fix-104)
    // Showdown useMoveInner: ModifyMove(회복봉인·지옥찌르기·중력의 cant)가 [notarget]보다 먼저다(8.3 D3-fix-99)
    const moveRestrictionKind = moveRestrictionOf(c.attacker, c.move, c.state);
    if (moveRestrictionKind) return { value: c.blocked("moveRestricted", 0, { moveRestrictionKind }) };
    const r = noTargetGate(c, true);
    if (r) return r;
    // 부른 기술은 부른 쪽 우선도(짓궂은마음 +1 포함)를 이어받는다 — Showdown useMoveInner 474행. 순서는 [notarget] → 여왕의위엄 → 사이코필드(8.3 D3-fix-66 E8-63)
    if (c.copycatCalledMoveName) {
      const charged = startCharge(c); // Showdown: 준비가 여왕의위엄·테일아머·사이코필드보다 앞
      if (charged) return charged;
    }
    const reason = priorityBlockReason(c, c.callerBlockPriority ?? 0);
    const blockedByPriority = () => ({ value: c.blocked(reason!) });
    if (reason === "queenlyMajesty") return blockedByPriority();
    c.firstTurnOnlyFailed = c.move.usageCondition === "first-turn-only" && c.actedBeforeThisAction;
    const gate = checkMoveTryGates(c);
    if (gate) return gate;
    if (reason) return blockedByPriority();
  }

  // 부른(잠꼬대·흉내쟁이) 미래예지도 예약이라 호출 판정 뒤에 둔다(8.3 D3-fix-104).
  // 6.3 B2 미래예지: 데미지 없이 상대 편에 공격을 예약한다(이미 예약돼 있으면 실패). 2턴 뒤 턴 종료에 finishTurn이 때린다.
  if (c.move.delayedAttackTurns) {
    const side = sideOf(c.state, c.defenderKey);
    recordMoveUse(c, c.move); // 예약 턴도 메트로놈 연속 기록에 남는다(Showdown TryMove, 8.6 A2)
    const failed = !!side.futureSight;
    if (!failed) {
      side.futureSight = { turnsRemaining: c.move.delayedAttackTurns + 1, move: c.move, sourceIndex: sideOf(c.state, c.actorKey).activeIndex };
    }
    return { value: {
      actor: c.actorKey,
      actorPokemonId: c.actorPokemonId,
      defenderPokemonId: c.defenderPokemonId,
      move: c.move,
      hit: true,
      critical: false,
      damage: 0,
      damagePercent: 0,
      typeEffectiveness: 1,
      defenderRemainingHp: c.defender.currentHp,
      selfDamage: 0,
      attackerRemainingHp: c.attacker.currentHp,
      fainted: false,
      selfFainted: false,
      recoilDamage: 0,
      futureSightSet: failed ? undefined : true,
      futureSightFailed: failed || undefined,
      leppaRestoredPpItemName: c.leppaRestoredPpItemName,
      stanceChange: c.stanceChange,
      sleepTalkCalledMoveName: c.sleepTalkCalledMoveName,
      copycatCalledMoveName: c.copycatCalledMoveName,
    } };
  }

  bindItems(c);
}

/**
 * 서투름: 자기 자신의 도구 전투 효과가 무효화된다 — 실제로 지녔는지와 무관하게 이 시점부터는
 * 아예 안 지닌 것처럼 취급한다(메가스톤에 의한 폼 변화는 pokemonForm.ts의 별도 축이라 영향 없음).
 * attackerItem/defenderItem도 매직미러 반사 구간에서 함께 맞바뀐다(let).
 * 8.3 D3-fix-59: 대상 없음 보류 경로도 구애 고정을 기록하려면 도구가 먼저 정해져 있어야 해서 따로 뽑았다(같은 값을 다시 계산할 뿐이다).
 */
function bindItems(c: PreHitCtx) {
  c.attackerItem = c.attackerAbility?.disablesOwnItemEffects || itemsSuppressedByRoom(c.state)
    ? undefined
    : c.attacker.currentItemId
      ? getItem(c.attacker.currentItemId)
      : undefined;
  c.defenderItem = c.defenderAbility?.disablesOwnItemEffects || itemsSuppressedByRoom(c.state)
    ? undefined
    : c.defender.currentItemId
      ? getItem(c.defender.currentItemId)
      : undefined;
}

/** 황금몸·대타·가루 면역·방어류·방음·방탄·매직미러 — 방어측이 기술을 막거나 되돌리는지 */
function checkDefenderImmunities(c: PreHitCtx) {

  // 황금몸: 상대(공격측)가 변화기(카테고리 status)를 쓸 때, 그 기술이 "자신(=defender)을 직접
  // 겨냥하는" 효과(상태이상 부여·행동방해·랭크/명중회피/급소 하락)만 전부 무산시킨다. 필드
  // 전역 효과(날씨·필드·트릭룸)나 공격측 자신을 향한 효과(자기 스탯 상승, 자기 스크린 설치)는
  // "이 포켓몬을 겨냥한" 게 아니라서 그대로 적용된다 — 아래 각 opponent 방향 적용 지점에서만
  // 이 플래그로 건너뛴다.
  // 황금몸·대타·가루 면역·방음·방탄 판정은 opponentEffectBlockers 한 곳이다 — 매직미러 반사 구간(mirroredEffects)이 원래 사용자에게 같은 규칙을 다시 적용한다(8.3 D3-fix-45).
  const blockers = opponentEffectBlockers(c.move, c.attackerAbility, c.defender, c.defenderAbility);
  c.blockedByGoodAsGold = !!blockers.goldBodyAbilityName;

  // 대타출동: 방어측이 대타를 세운 상태면, 소리 계열(돌림노래 등 classification "소리") 기술을
  // 제외한 모든 기술의 "opponent 방향" 부가효과(상태이상·랭크/명중회피/급소 하락·행동방해)가
  // 카테고리 무관(데미지기든 변화기든)으로 전부 무산된다 — 황금몸과 달리 status 기술로 한정하지
  // 않는다. 데미지 자체는 무산이 아니라 대타 HP로 흡수(아래 resolveHit 계열에서 별도 처리).
  // 틈새포착·굳건한신념: 공격측이 이 특성이면 대타출동도 소리 계열과 마찬가지로 무시하고 본체에 직접 적중한다.
  c.blockedBySubstitute = blockers.substitute;

  // 가루/포자 기술(수면가루·저리가루·독가루·목화포자·분노가루)은 풀타입 포켓몬에게 통하지 않는다
  // (본가 규칙 — 타입 면역과 같은 축). 방진 특성·방진고글 도구도 막지만 포챔스 로스터엔 없어 생략.
  c.blockedByPowderImmunity = blockers.powder;
  c.powderBlockedByAbilityName = blockers.powderAbilityName;

  // 방어/판별/킹실드(protectEffect: "block"): 이번 턴 상대의 공격을 카테고리 무관으로 완전히
  // 무효화한다 — 대타와 달리 데미지를 어디로도 흡수하지 않고 그냥 0으로 만든다(아래 canDealDamage).
  // 버티기(protectEffect: "endure")는 막는 게 아니라 applyEndurance에서 별도로 처리하므로 여기
  // 포함하지 않는다.
  // 고스트다이브: "방어를 무시" = 방어류(protectEffect) 차단 자체를 뚫는다는 뜻(사용자 확인) — 실제
  // 방어 실수치와는 무관해서 여기서 판정 자체를 건너뛴다(틈새포착이 스크린/대타를 뚫는 것과 같은 결).
  // 패스트가드(protectEffect: "blockPriority"): "block"과 같지만 상대 기술의 priority가 0보다
  // 클 때만 막는다 — 일반 기술은 그냥 통과.
  // 킹실드는 상대 변화기를 막지 않는다(passesStatusMoves, Showdown `blockStatus=false` — 8.3 D3-fix-47 R1). 방어·판별·니들가드·토치카는 변화기도 막는다.
  const activeProtectBlocks =
    !(c.move.category === "status" && c.defender.activeProtect?.passesStatusMoves) &&
    (c.defender.activeProtect?.effect === "block" ||
      (c.defender.activeProtect?.effect === "blockPriority" && c.move.priority > 0));
  // 보이지않는주먹·관통드릴: 접촉기가 방어류를 뚫고 명중한다(데미지는 resolveHit에서 ×0.25 — 4096 반올림·최소 1, 방어류의
  // 접촉 성공 부가효과는 applyProtectReactions에서 그대로 발동). 뚫는 경우엔 blockedByProtect를 false로 둬서 기술이 정상 진행된다.
  c.unseenFistPiercing = !!(
    c.attackerAbility?.contactBypassesProtectAtQuarterDamage &&
    (c.move.makesContact ?? false) &&
    !c.move.bypassesProtect &&
    activeProtectBlocks
  );
  c.blockedByProtect = !c.move.bypassesProtect && !c.unseenFistPiercing && activeProtectBlocks;
  // "방어로 막혔다!" 문구는 실제로 상대를 겨냥한 기술이 막혔을 때만 — 칼춤·나쁜음모처럼 자기
  // 대상 랭크업/자기 회복기는 방어와 무관하게 그대로 발동하므로 "막혔다"가 아니다(Phase 6.5 §6-2 ⑦).
  c.blockedByProtectMoveName = c.blockedByProtect && isOpponentTargetingMove(c.move) ? c.defender.activeProtect?.moveName : undefined;
  // 방음: 방어측이 이 특성이면 소리 기술(classification "소리")이 데미지기·변화기 모두 완전히
  // 무효화된다. resolveMoveContext도 같은 판정으로 typeEffectiveness를 0으로 만든다.
  const blockedBySoundproof = !!blockers.soundproofAbilityName;
  // 방탄: 방어측이 이 특성이면 구슬·폭탄 기술(tags "구슬"/"폭탄")이 데미지기·변화기 모두 완전히
  // 무효화된다. 방음과 같은 처리 — resolveMoveContext도 같은 판정으로 typeEffectiveness를 0으로 만든다.
  const blockedByBulletproof = !!blockers.bulletproofAbilityName;
  c.soundproofBlockedByAbilityName = blockers.soundproofAbilityName;
  c.bulletproofBlockedByAbilityName = blockers.bulletproofAbilityName;
  // 대타는 매직미러 반사보다 뒤 단계다(Showdown `spreadMoveHit` 0단계 — 방어류 3 → 매직미러 1 → 황금몸·방음 0 → 가루 면역 → 대타, 8.3 D3-fix-45 E8-14).
  // 그래서 반사 성립 여부는 대타를 뺀 차단으로만 본다.
  const blockedAtTryHit = c.blockedByGoodAsGold || c.blockedByProtect || blockedBySoundproof || blockedByBulletproof;
  const blockedOtherThanSubstitute = blockedAtTryHit || c.blockedByPowderImmunity;
  c.opponentEffectsBlocked = blockedOtherThanSubstitute || c.blockedBySubstitute;

  // 매직미러: 방어측이 이 특성을 지녔고(틀깨기면 위에서 defenderAbility가 이미 undefined), 이번
  // 기술이 방어측을 겨냥하는 status 변화기이며 반사 제외(notReflectable — 고스트 저주·추억의선물·
  // 멸망의노래·흔들흔들댄스)가 아니면, 이 기술을 시전자에게 되돌린다. setsHazard(스텔스록)는
  // isMagicBounceReflectable(Showdown reflectable과 같은 집합 — 설치기·강제 교체·뒤집어엎기 포함, 8.3 fix-44)이 따로 포함한다. 되돌린 기술은 빗나가지 않고(아래 hit
  // 강제), "방어측 방향 효과" 블록 진입 직전에 공격/방어 바인딩을 통째로 맞바꿔 원래 시전자에게
  // 효과가 그대로 꽂히게 한다.
  // 가루 면역(TryImmunity)은 매직미러(TryHit)보다 뒤라 반사를 막지 않는다(8.3 D3-fix-112 S15). 되돌아간 쪽의 가루 면역은 반사 구간이 다시 판정한다.
  c.bouncedByMagicMirror = !blockedAtTryHit &&
    !!c.defenderAbility?.reflectsOpponentStatusMoves &&
    !isSemiInvulnerable(c.defender) && // 숨어 있으면 되돌리지 않는다(설치기 포함, 8.6 A3)
    isMagicBounceReflectable(c.move);
  // 반사되면 반사한 쪽의 대타는 이 기술을 받지 않는다. 받는 쪽(원래 사용자)의 대타·면역은 반사 구간(mirroredEffects)이 다시 판정한다.
  if (c.bouncedByMagicMirror) {
    c.blockedBySubstitute = false;
    c.blockedByPowderImmunity = false; // 반사한 쪽(풀)의 가루 면역은 쓰이지 않는다 — 표시는 반사 구간의 bounceUserBlock.powder만(8.3 D3-fix-112 S15)
    c.powderBlockedByAbilityName = undefined;
    c.opponentEffectsBlocked = false;
  }
  // 짓궂은마음 면역(8.3 D3-fix-64, E8-56): Showdown hit step은 TryHit(방어류·황금몸·가루·방음·방탄·매직미러) → 타입 면역 → 짓궂은마음 → 명중 → 대타다.
  // 그래서 위 차단과 반사가 성립했으면 뺀다(반사된 기술은 표식이 꺼지고, 악·매직미러 상대는 반사가 먼저). 대타는 뒤 단계라 넣지 않는다.
  // 타입 면역·흡수가 먼저인 경우는 상성이 확정된 resolveDynamicMoveType 끝에서 되돌린다. 차단은 rollHit 앞(resolvePreHitEffects)에서 기술 전체 실패로 처리한다.
  c.blockedByPrankster = !!c.pranksterBoosted && !blockedOtherThanSubstitute && !c.bouncedByMagicMirror &&
    targetsFoePokemon(c.move, c.attacker) && c.defender.types.includes("악");
}

/** 레이징불·셸암즈·웨더볼·필드 조건부 타입/위력, 변화한 타입 반영 */
function resolveDynamicMoveType(c: PreHitCtx) {

  // 레이징불: 이 기술을 쓰는 켄타로스의 종(팔데아 3품종)에 따라 실제 타입이 바뀐다. 웨더볼/
  // fieldPulse보다 먼저 반영해야 이후 resolveMoveContext의 상성·자속 계산이 전부 새 타입으로 돈다.
  const speciesTypedType = c.move.typeByUserSpecies?.[c.attacker.slot.pokemonId];
  const speciesTypedMove: Move = speciesTypedType ? { ...c.move, type: speciesTypedType } : c.move;

  // 셸암즈(dynamicCategoryByHigherDamage) — 가라르야도란 전용기. 물리(공격 vs 상대 방어)와
  // 특수(특공 vs 상대 특방)로 각각 데미지를 계산해 큰 쪽 판정으로 공격한다. 물리면 접촉기,
  // 특수면 비접촉기. 두 값이 같으면 무작위. 도구·특성·날씨 배율은 여기 비교에 넣지 않고(사용자
  // 확정 — "물리/특수 여부를 먼저 판단한 뒤 적용"), 순수 실능·랭크만으로 비교한다.

  let categoryResolvedMove: Move = speciesTypedMove;
  if (speciesTypedMove.dynamicCategoryByHigherDamage) {
    const picked = shellSideArmCategory(c.attacker.realStats, c.defender.realStats, c.attacker.types, speciesTypedMove, { attackerStages: c.attacker.stages, defenderStages: c.defender.stages });
    c.shellSideArmCategory = picked === "tie" ? (c.random() < 0.5 ? "physical" : "special") : picked;
    categoryResolvedMove = {
      ...speciesTypedMove,
      category: c.shellSideArmCategory,
      makesContact: c.shellSideArmCategory === "physical",
    };
  }

  // 웨더볼(날씨판 대지의파동): 날씨로 타입·위력이 바뀐다. 웨더볼과 fieldPulse를 동시에 갖는
  // 기술은 없어 순차 적용해도 안전하다. 메가솔라 보유자는 날씨와 무관하게 쾌청으로 취급한다.
  const weatherForOwnMoves = c.attackerAbility?.treatsOwnWeatherAsSun ? "쾌청" : activeWeather(c.state);
  const weatherBall = applyWeatherBall(categoryResolvedMove, weatherForOwnMoves);
  const moveAfterWeatherBall: Move = { ...categoryResolvedMove, type: weatherBall.type, power: weatherBall.power };

  // 필드 조건부 타입/위력 변경(대지의파동=fieldPulse, 미스트버스트·와이드포스·라이징볼트=
  // powerMultiplierInField)을 특성 배율 계산보다 먼저 반영한다 — 타입이 바뀐 상태여야
  // resolveMoveContext 안의 상성 계산(getEffectiveness)에도 바뀐 타입이 들어간다. 둘 중
  // 한 기술이 두 속성을 동시에 갖는 경우는 없어서(대지의파동만 fieldPulse, 나머지 셋만
  // powerMultiplierInField) 순서·중복 곱셈 걱정 없이 그냥 합쳐도 안전하다.
  // 필드 효과라 접지 조건(ver.1.8): 대지의파동·미스트버스트·와이드포스는 사용자, 라이징볼트는 상대가 땅에 있을 때만
  const attackerGrounded = isGrounded(c.state, c.attacker, c.attackerAbility);
  const fieldPulse = applyFieldPulse(moveAfterWeatherBall, c.state.field, attackerGrounded);
  const fieldPowerMultiplier = getFieldPowerMultiplier(
    moveAfterWeatherBall,
    c.state.field,
    attackerGrounded,
    isGrounded(c.state, c.defender, c.defenderAbility),
  );
  // 애널라이즈(대상보다 늦게 행동)·잠복(이번 턴 교체해 들어온 대상) — ver.1.9 A5
  const analyticMultiplier = c.movesSecond ? (c.attackerAbility?.powerMultiplierWhenMovingLast ?? 1) : 1;
  const stakeoutMultiplier = c.defender.enteredThisTurn ? (c.attackerAbility?.powerMultiplierVsSwitchedIn ?? 1) : 1;
  const fieldAdjustedMove: Move = {
    ...moveAfterWeatherBall,
    type: fieldPulse.type,
    power:
      fieldPulse.power === null ? null : Math.round(fieldPulse.power * fieldPowerMultiplier),
  };

  // evaluateSlotMatchup(1턴 스냅샷 판정)과 같은 로직을 공유 — 특성 배율/타입 변경/자속/상대 상성
  // 8.3 fix-77: 전기구슬(공격 스탯 ×2)은 여기서 곱한다. 던지기가 도구를 소모하는 곳보다 앞이라 던지는 그 타격에도 ×2가 걸린다
  // (Showdown fling은 던지는 타격의 피해 계산 때 아직 도구를 지니고 있다). 이 호출 순서를 바꾸지 말 것.
  const _d0 = resolveMoveContext(c.attackerAbility, fieldAdjustedMove, c.defender.types, c.defenderAbility, {
    weather: activeWeather(c.state),
    defenderItem: c.defenderItem,
    defenderGrounded: isGrounded(c.state, c.defender, c.defenderAbility),
    attackerHpFraction: c.attacker.currentHp / c.attacker.maxHp,
    attackerStatus: c.attacker.status.condition,
    defenderHpIsFull: c.defender.currentHp === c.defender.maxHp,
    defenderHasStatusCondition: c.defender.status.condition !== null,
    field: c.state.field,
    attackerItem: c.attackerItem,
    attackerSpeciesId: c.attacker.slot.pokemonId,
    attackerSlowStartOver: c.attacker.slowStartTurnsLeft === 0,
  });
  c.contextEffectiveMove = _d0.effectiveMove;
  c.attacker.lastMoveUsedType = _d0.effectiveMove.type;
  // 애널라이즈는 위력이 아니라 특성 배율 — 뒤의 가변 위력 계산이 덮지 않고, 위력 체인에서 한 번만 반올림한다(8.3 D3-fix-100)
  c.abilityOffenseMultiplier = _d0.abilityOffenseMultiplier * stakeoutMultiplier * analyticMultiplier;
  c.contextBasePower = fieldAdjustedMove.power;
  c.statOffenseMultiplier = _d0.statOffenseMultiplier * stakeoutMultiplier;
  c.abilityDefenseMultiplier = _d0.abilityDefenseMultiplier;
  c.finalDefenseMultiplier = _d0.finalDefenseMultiplier;
  c.stabMultiplier = _d0.stabMultiplier;
  c.typeEffectiveness = _d0.typeEffectiveness;
  // 흡수는 방어에 막히면 일어나지 않고(Showdown Protect `onTryHit` 우선도 3 > 특성 0), 일어나면 기술 전체가 끝난다 — 씨앗 등 상대 방향 효과도 막힌다(8.3 D3-fix-47 E8-22).
  c.absorbedByDefenderAbility = _d0.absorbedByDefenderAbility && !c.blockedByProtect;
  if (c.absorbedByDefenderAbility) c.opponentEffectsBlocked = true;
  // 8.3 B8: 타입 면역을 존중하는 변화기(전기자석파)는 상성 무효이면 효과가 막힌다(변화기는 보통 면역을 무시). opponentEffectsBlocked는 상성 배율 확정 전에 계산돼 여기서 보탠다.
  // 반사되는 기술은 반사한 쪽의 상성을 보지 않는다(Showdown: 매직미러 TryHit가 상성 면역보다 먼저) — 원래 사용자 기준 판정은 반사 구간이 한다(8.3 D3-fix-95)
  if (c.move.respectsTypeImmunity && c.typeEffectiveness === 0 && !c.bouncedByMagicMirror) c.opponentEffectsBlocked = true;
  // 짓궂은마음 면역(fix-64): 타입 면역(땅 타입에 전기자석파 등)·흡수 특성이 먼저다 — 그때는 짓궂은마음 면역으로 치지 않는다.
  if (c.absorbedByDefenderAbility || (c.typeEffectiveness === 0 && (c.move.respectsTypeImmunity || c.move.category !== "status"))) c.blockedByPrankster = false;
}

/** 우격다짐·기사회생·분화·자이로볼·내던지기·성묘·집단구타·일격기 등 가변 위력 */
function resolveVariablePower(c: PreHitCtx) {

  // 우격다짐: 데미지 기술에 "상대에게 해로운"(상태이상/행동방해/랭크다운) 또는 "자신에게 이로운"
  // (자기 랭크업) 부가 효과가 있으면 그 효과를 전부 없애는 대신 위력에 배수를 곱한다. 반동
  // (recoilFraction)·자기 디메리트(자기 랭크다운·행동불능 예약 등)는 "부가 효과"가 아니라서
  // 손대지 않는다 — 플레어드라이브가 반동은 그대로 받으면서 화상만 사라지고 위력이 오르는 것과
  // 같은 축(사용자 확인). 급소율(highCritRatio)도 버프/디버프가 아니라 대상이 아니다.
  c.effectiveMove = c.contextEffectiveMove;

  if (c.attackerAbility?.tradesSecondaryEffectForPower && hasSheerForceSecondaryEffect(c.effectiveMove)) {
    c.effectiveMove = {
      ...c.effectiveMove,
      inflictsStatus: undefined,
      // target: "self"인 항목(반동성 자기 예약 등)은 그대로 두고, 상대를 향한 것만 제거한다.
      inflictsVolatile: c.effectiveMove.inflictsVolatile?.filter((v) => v.target !== "opponent"),
      // 상대 랭크다운(target: opponent)과 자기 랭크업(target: self, delta > 0)만 제거 — 자기
      // 랭크다운(디메리트)은 "부가 효과"가 아니라서 그대로 유지된다.
      statChanges: c.effectiveMove.statChanges?.filter(
        (s) => !(s.target === "opponent" || (s.target === "self" && (s.delta ?? 0) > 0)),
      ),
      // 상대 치료 중 물거품아리아(화상)만 추가효과다. 열탕·열사의대지의 해동은 추가효과가 아니라 남는다(SD thawsTarget)
      curesStatus: c.effectiveMove.curesStatus?.target === "opponent" && c.effectiveMove.curesStatus.status !== "freeze" ? undefined : c.effectiveMove.curesStatus,
      inflictsRandomStatus: undefined,
      burnsTargetIfStatRoseThisTurn: undefined,
      reducesTargetLastMovePp: undefined,
      setsHazard: undefined,
      hazardClear: undefined, // 고속스핀·킬러스핀은 정리도 하지 않는다(Showdown !move.hasSheerForce)
    };
    c.abilityOffenseMultiplier *= c.attackerAbility.tradesSecondaryEffectForPower; // 위력이 아니라 특성 배율(Showdown onBasePower, 8.3 D3-fix-100)
    c.sheerForceAbilityName = c.attackerAbility.name;
  } else if (c.attackerAbility?.tradesSecondaryEffectForPower && c.effectiveMove.sheerForce === "powerOnly") {
    c.abilityOffenseMultiplier *= c.attackerAbility.tradesSecondaryEffectForPower;
  }

  // 기사회생(Reversal)·바둥바둥(Flail, F-2): power가 null인 채로 오고, 사용자의 현재 HP 비율에 따라 위력이 정해진다.
  if (c.effectiveMove.reversalPower) {
    c.effectiveMove = { ...c.effectiveMove, power: reversalPowerFromHp(c.attacker.currentHp, c.attacker.maxHp) };
  }
  // 분화·해수스파우팅(ver.1.9): 위력 = max(1, ⌊최대 위력 × 현재 HP ÷ 최대 HP⌋)
  if (c.effectiveMove.userHpScaledPower) {
    c.effectiveMove = { ...c.effectiveMove, power: userHpScaledPowerValue(c.effectiveMove.userHpScaledPower, c.attacker.currentHp / c.attacker.maxHp) };
  }
  // 자이로볼(§3-1a): 상대가 느릴수록 강하다. 자신·상대의 실효 스피드로 위력을 정한다.
  if (c.effectiveMove.gyroBallPower) {
    c.effectiveMove = {
      ...c.effectiveMove,
      // 위력 입력은 기술이 맞는 시점의 스피드(Showdown basePowerCallback의 getStat('spe')) — 턴 시작 순서용 저장값을 쓰지 않고 지금 state로 다시 계산한다(8.3 D3-fix-12)
      power: gyroBallPowerFromSpeeds(computeTurnOrderSpeed(c.state, c.attacker), computeTurnOrderSpeed(c.state, c.defender)),
    };
  }
  // 내던지기(트랙 M5): 지닌 도구(서투름·매직룸이면 없음)를 던진다 — 위력은 도구의 flingPower, 도구는 이 시점에 소모.
  // 던질 도구가 없으면 실패. 던진 도구의 효과(상태이상·열매 등)는 resolveAction이 맞은 뒤에 적용한다.

  if (c.effectiveMove.flingsHeldItem) {
    const thrown = c.attackerItem;
    if (!thrown?.flingPower) return { value: c.blocked("usageCondition") };
    c.flungItemId = thrown.id;
    c.effectiveMove = { ...c.effectiveMove, power: thrown.flingPower };
    consumeItem(c.attacker, true, false); // 던진 쪽은 먹은 것이 아니다(8.3 D3-fix-80)
    c.attackerItem = undefined;
  }

  // 성묘(트랙 L): 쓰러진 같은 편 수만큼 위력이 오른다(사용 시점, 자신 제외)
  if (c.effectiveMove.powerPerFaintedAlly && c.effectiveMove.power !== null) {
    const fainted = sideOf(c.state, c.actorKey).party.filter((f) => f !== c.attacker && isFainted(f)).length;
    c.effectiveMove = { ...c.effectiveMove, power: faintedAllyPowerValue(c.effectiveMove.power, c.effectiveMove.powerPerFaintedAlly, fainted) };
  }

  // 집단구타(트랙 M6): 파티원마다 1타(위력 5 + 종족값 공격/10)
  if (c.effectiveMove.beatUpPower) {
    const party = sideOf(c.state, c.actorKey).party;
    const hitters = party.filter((f) => f === c.attacker || (!isFainted(f) && !f.status.condition));
    const powers = hitters.map((f) => 5 + Math.floor((getPokemon(f.slot.pokemonId)?.baseStats.atk ?? 0) / 10));
    c.effectiveMove = { ...c.effectiveMove, power: powers[0], multiHitPowers: powers, minHits: powers.length, maxHits: powers.length };
  }

  // 트랙 M5: 일렉트릭볼(스피드 비율)·하드프레스(상대 남은 HP) 위력, 분노의앞니(상대 HP 절반)·목숨걸기(내 HP) 고정 데미지
  if (c.effectiveMove.electroBallPower) {
    c.effectiveMove = { ...c.effectiveMove, power: electroBallPowerFromSpeeds(computeTurnOrderSpeed(c.state, c.attacker), computeTurnOrderSpeed(c.state, c.defender)) };
  }
  if (c.effectiveMove.targetHpRatioPower) {
    c.effectiveMove = {
      ...c.effectiveMove,
      power: targetHpRatioPowerValue(c.effectiveMove.targetHpRatioPower, c.defender.currentHp, c.defender.maxHp),
    };
  }
  if (c.effectiveMove.halvesTargetHp) {
    c.effectiveMove = { ...c.effectiveMove, fixedDamage: Math.max(1, Math.floor(c.defender.currentHp / 2)) };
  }
  if (c.effectiveMove.damageEqualsUserHp) {
    c.effectiveMove = { ...c.effectiveMove, fixedDamage: c.attacker.currentHp };
  }
  // 일격기(트랙 M5): 상대 현재 HP만큼. 옹골참·면역 타입(절대영도 → 얼음)이면 아무 일도 없다.

  c.ohkoImmune = false;
  if (c.effectiveMove.oneHitKo) {
    if (c.defenderAbility?.immuneToOhko) {
      c.ohkoBlockedByAbilityName = c.defenderAbility.name;
    } else if (c.effectiveMove.oneHitKo.immuneType && c.defender.types.includes(c.effectiveMove.oneHitKo.immuneType)) {
      c.ohkoImmune = true;
    } else {
      c.effectiveMove = { ...c.effectiveMove, fixedDamage: c.defender.currentHp };
    }
  }
}

/** 기어오르기·토해내기·몸무게 위력·눈사태/보복·솔라빔·투쟁심 등 조건부 위력과 배율 */
function applyConditionalPower(c: PreHitCtx) {
  // 기어오르기·어시스트파워(§3-1a): 자신의 양수 랭크 합계로 위력이 오른다.
  if (c.effectiveMove.powerFromPositiveStages) {
    const { base, perStage } = c.effectiveMove.powerFromPositiveStages;
    c.effectiveMove = { ...c.effectiveMove, power: positiveStagesPowerValue(c.attacker.stages, base, perStage) };
  }
  // 토해내기(§3 증분 B-3): 위력 = 비축 스택 × 100. 스택·랭크 소비는 아래 usedMoveIds 기록 지점에서.
  if (c.effectiveMove.spitUpPower) {
    c.effectiveMove = { ...c.effectiveMove, power: (c.attacker.stockpileCount ?? 0) * 100 };
  }
  // 헤비봄버·히트스탬프 / 풀묶기·안다리걸기(§3-6): 몸무게 기반 위력. 실제로 메가진화한 상태일
  // 때만(§4) 그 폼의 몸무게를 쓴다 — 스톤만 들고 선언 전이면 기본 폼 몸무게. weightKg 미입력이면 폴백.
  const weightOf = (fighter: BattleFighterState): number | undefined => {
    const baseKg = fighterWeightKg(fighter);
    if (baseKg === undefined) return undefined;
    // 헤비메탈(2)·라이트메탈(0.5): 자신의 몸무게에 배율을 곱한다.
    const mult = abilityOf(fighter)?.weightMultiplier ?? 1;
    return baseKg * mult;
  };
  if (c.effectiveMove.weightRatioPower) {
    const userKg = weightOf(c.attacker);
    const targetKg = weightOf(c.defender);
    c.effectiveMove = {
      ...c.effectiveMove,
      power:
        userKg !== undefined && targetKg !== undefined
          ? weightRatioPowerValue(userKg, targetKg)
          : WEIGHT_MOVE_FALLBACK_POWER,
    };
  }
  if (c.effectiveMove.targetAbsoluteWeightPower) {
    const targetKg = weightOf(c.defender);
    c.effectiveMove = {
      ...c.effectiveMove,
      power: targetKg !== undefined ? absoluteWeightPowerValue(targetKg) : WEIGHT_MOVE_FALLBACK_POWER,
    };
  }
  // 눈사태·보복·애크러뱃(§3 증분 C): 조건 충족 시 위력 2배.
  // 분함의발구르기·열불내기("user-move-failed-last-turn", ver.1.9): 직전 턴 자기 행동이 실패였으면(lastTurnMoveFailed).
  // 분풀이("user-stat-lowered-this-turn", ver.1.9): 턴 시작 랭크(statStagesAtTurnStart)보다 떨어진 능력이 있으면.
  // 승부굳히기("target-damaged-this-turn", ver.1.9): 대상 HP가 이번 턴 시작(hpAtTurnStart)보다 줄었으면.
  if (c.effectiveMove.conditionalDoublePower && c.effectiveMove.power !== null) {
    const condition = c.effectiveMove.conditionalDoublePower;
    const met =
      condition === "took-damage-this-turn"
        ? (c.attacker.damageTakenThisTurn?.physical ?? 0) + (c.attacker.damageTakenThisTurn?.special ?? 0) > 0
        : condition === "moves-after-target"
          ? c.movesSecond
          : condition === "user-has-no-item"
            ? !c.attacker.currentItemId
            : condition === "user-status-burn-poison-paralysis"
              ? c.attacker.status.condition === "burn" ||
                c.attacker.status.condition === "poison" ||
                c.attacker.status.condition === "badly-poisoned" ||
                c.attacker.status.condition === "paralysis"
              : condition === "target-status-poisoned"
                ? c.defender.status.condition === "poison" || c.defender.status.condition === "badly-poisoned"
                : condition === "target-has-status"
                  ? !!c.defender.status.condition
                  : condition === "user-move-failed-last-turn"
                    ? !!c.attacker.lastTurnMoveFailed
                    : condition === "user-stat-lowered-this-turn"
                      ? statLoweredThisTurn(c.attacker)
                      : condition === "target-damaged-this-turn"
                        ? c.defender.hpAtTurnStart !== undefined && c.defender.currentHp < c.defender.hpAtTurnStart
                        : false;
    if (met) c.effectiveMove = { ...c.effectiveMove, power: c.effectiveMove.power * 2 };
  }

  // 탁쳐서떨구기: 떨어뜨릴 수 있는 도구를 지닌 상대에게는 위력 배율(1.5). 8.3 fix-72: 점착은 제거만 막고 배율은 유지(Showdown onBasePower는
  // 도구 자체의 onTakeItem만 본다) — 그래서 방어자 특성을 넘기지 않는다. 제 종 메가스톤 제외는 getKnockOffPowerMultiplier가 isOwnMegaStone으로 본다(8.3 D3-fix-110).
  if (c.effectiveMove.power !== null) {
    const ko = getKnockOffPowerMultiplier(c.effectiveMove, c.defender.currentItemId ? getItem(c.defender.currentItemId) : undefined, false, c.defender.slot.pokemonId);
    if (ko !== 1) c.effectiveMove = { ...c.effectiveMove, powerChainMultiplier: ko };
  }
  // 돌림노래(8.3 A2, Showdown round): 같은 턴에 앞서 쓰인 돌림노래가 있으면 2배(60→120, 누적 없음). 연속 턴 사용은 세지 않는다.
  // 마커는 포켓몬이 아니라 배틀 상태 — 앞선 포켓몬이 레드카드로 교체돼도 뒤에 대기 중인 행동은 2배다. 호출 기술(잠꼬대·흉내쟁이)로 나온 쪽은
  // 이번 턴 "선택한 행동"이 돌림노래가 아니라 2배가 아니고, 앞쪽이 호출로 썼어도 기록은 남는다. 판정(echoed)을 읽은 뒤 기록한다.
  if (c.effectiveMove.doublesPowerAfterEchoThisTurn && c.effectiveMove.power !== null) {
    const called = !!(c.sleepTalkCalledMoveName || c.copycatCalledMoveName);
    const echoed = c.state.echoTurn === c.state.turnNumber;
    c.state.echoTurn = c.state.turnNumber;
    if (echoed && !called) c.effectiveMove = { ...c.effectiveMove, power: c.effectiveMove.power * 2 };
  }

  // 테크니션(8.3 D3-fix-65, E8-58): Showdown은 basePowerCallback(위력 변동)이 끝난 위력으로 판정하고 기술별 onBasePower(솔라빔 반감 등)는 뒤다.
  // 특성 배율은 위력 변동 전에 정해졌으므로 여기(돌림노래 뒤·솔라빔 반감 앞)에서 위력 조건 배율만 비율로 바로잡는다.
  {
    const before = powerConditionedOffenseMultiplier(c.attackerAbility, c.contextBasePower ?? null);
    const after = powerConditionedOffenseMultiplier(c.attackerAbility, c.effectiveMove.power);
    if (before !== after) c.abilityOffenseMultiplier *= after / before;
  }
  // 솔라빔·솔라블레이드: 비·모래바람·눈에서만 위력 절반(날씨 없음·쾌청은 정상). 메가솔라 보유자는 어느 날씨든 정상(8.3 D3-fix-22).
  if (c.effectiveMove.power !== null && solarPowerHalved(c.effectiveMove, activeWeather(c.state), c.attackerAbility?.treatsOwnWeatherAsSun)) {
    c.effectiveMove = { ...c.effectiveMove, powerChainMultiplier: 0.5 };
  }


  // 분노의주먹(Rage Fist): 위력 = min(350, 50 + 50 × 이번 배틀에서 기술로 데미지를 받은 횟수).
  if (c.effectiveMove.rageFistPower && c.effectiveMove.power !== null) {
    c.effectiveMove = {
      ...c.effectiveMove,
      power: Math.min(350, 50 + 50 * (c.attacker.timesHitByMoves ?? 0)),
    };
  }

  // 변덕레이저(Fickle Beam): randomDoublePower% 확률로 위력 2배 + "전력을 다하기 시작했다!" 안내.
  c.fickleBeamEmpowered = false;
  if (
    c.effectiveMove.randomDoublePower !== undefined &&
    c.effectiveMove.power !== null &&
    c.random() * 100 < c.effectiveMove.randomDoublePower
  ) {
    c.effectiveMove = { ...c.effectiveMove, power: c.effectiveMove.power * 2 };
    c.fickleBeamEmpowered = true;
  }

  // G의힘(트랙 M4): 중력 중이면 위력 ×1.5
  if (c.effectiveMove.powerMultiplierInGravity && c.state.gravityTurnsRemaining !== undefined && c.effectiveMove.power !== null) {
    c.effectiveMove = { ...c.effectiveMove, power: Math.floor(c.effectiveMove.power * c.effectiveMove.powerMultiplierInGravity) };
  }

  // 전기로바꾸기(Electromorphosis): 충전 상태에서 쓰는 전기타입 기술은 위력 2배(1회 소모).

  if (c.attacker.electroChargedForElectric && c.effectiveMove.type === "전기" && c.effectiveMove.id !== "충전") {
    if (c.effectiveMove.power !== null) {
      c.effectiveMove = { ...c.effectiveMove, power: c.effectiveMove.power * 2 };
      c.electromorphosisEmpoweredAbilityName = c.attackerAbility?.chargesOnDamageTaken ? c.attackerAbility.name : undefined;
    }
    c.attacker.electroChargedForElectric = false;
  }

  // 타오르는불꽃 발동 이후로 자신(=현재 공격자)이 쓰는 그 타입 기술의 위력이 올라있으면 반영.
  // 절대 타입이 null인 기술(발버둥 등)은 boosts 조회 자체를 건너뛴다.
  c.ownMoveTypeBoostMultiplier = (c.effectiveMove.type ? c.attacker.ownMoveTypeBoosts[c.effectiveMove.type] : undefined) ?? 1;

  // 투쟁심: 상대와 성별이 같으면 ×1.25, 다르면 ×0.75, 어느 한쪽이라도 성별 불명이면 ×1.0.
  c.rivalryMultiplier = rivalryDamageMultiplier(c.attackerAbility, c.attacker.gender, c.defender.gender);
}

/** 사용 확정 시점의 기록: 메트로놈·구애류 잠금·비축·배틀스위치·변환자재·젬·대검돌격 */
/**
 * 8.3 D3-fix-59: "이 기술을 쓴 것으로 기록" — Showdown은 moveUsed(lastMove)·PP 차감(비장의무기)·ModifyMove(구애 고정)·TryMove(메트로놈 도구 카운터)를 모두
 * [notarget] 앞에서 처리하므로 대상 없음 실패 경로(checkActionBlockers)와 정상 경로(recordUsageEffects)가 같이 쓴다. 비축·변환자재·젬 등 PrepareHit 이후 효과는 넣지 않는다.
 */
function recordMoveUse(c: PreHitCtx, move: Move) {

  // 메트로놈(연속 같은 기술 위력 증가)용 스트릭 갱신 — 여기까지 왔다는 건 앞의 모든 행동방해
  // 판정(상태이상/풀죽음/반동/혼란/차지 등)을 통과해서 실제로 이 기술을 쓴다는 뜻이다. 다른 기술을 쓰거나 직전 행동이
  // 성공이 아니면(streakBroken: 빗나감·방어·무효·행동불능 등) 끊기고, 2턴 기술의 공격 턴은 직전 결과와 상관없이 이어진다(8.6 A2).
  const same = c.attacker.streakMoveId === move.id;
  const releasing = c.releasingCharge;
  c.attacker.lastMoveStreak = same && (releasing || !c.attacker.streakBroken) ? (c.attacker.lastMoveStreak ?? 1) + 1 : releasing ? 2 : 1;
  c.attacker.streakMoveId = move.id;
  if (move.id !== STRUGGLE_MOVE.id) c.state.lastMoveUsedId = move.id;

  if (move.id === "작아지기") c.attacker.minimized = true;
}

/**
 * 8.3 D3-fix-101: 직전 기술(lastMoveId)·구애 고정은 "고른 기술" — Showdown moveUsed(PP 차감 직후)·ModifyMove(TryMove 앞).
 * 그래서 행동방해(BeforeMove)를 통과하면 바로 적는다. 뒤의 여왕의위엄·기습 실패·모으기 1턴째·잠꼬대/흉내쟁이 실패에도 남는다.
 */
function recordChosenMove(c: PreHitCtx) {
  bindItems(c); // 구애 고정은 지금 지닌 도구(서투름·매직룸 반영)로 판정한다. 발버둥은 잠그지 않는다
  c.prevLastMoveId = c.attacker.lastMoveId;
  c.attacker.lastMoveId = c.move.id;
  c.attacker.lastMoveUsedType = c.move.type; // 텍스처2 — 타입이 확정되기 전에 끝나는 기술(미래예지 예약·준비 턴)용 기본값
  (c.attacker.usedMoveIds ??= {})[c.move.id] = true;
  // 배틀의 직전 기술도 BeforeMove를 통과하면 남는다(Showdown clearActiveMove — 막힘·준비 턴·미래예지 포함, 8.3 D3-fix-104)
  c.previousMoveUsedId = c.state.lastMoveUsedId;
  c.state.lastMoveUsedId = c.move.id;
  if (c.attackerItem?.locksFirstMoveUsed && !c.attacker.choiceLockedMoveId && c.move.id !== STRUGGLE_MOVE.id) {
    c.attacker.choiceLockedMoveId = c.move.id;
  }
}

/** 변환자재·리베로(Showdown onPrepareHit): 지금 타입이 그 타입 하나뿐이면 바뀌는 것이 없어 1회를 쓰지 않는다. 바뀌면 추가 타입(숲의저주·핼러윈)도 지운다(setType) */
function applyProtean(c: PreHitCtx, move: Move) {
  const type = move.type;
  if (!c.attackerAbility?.changesUserTypeToMoveType || !type || c.attacker.proteanActivatedSinceSwitchIn) return;
  if (c.attacker.types.length === 1 && c.attacker.types[0] === type) return;
  c.attacker.types = [type];
  c.attacker.addedType = undefined;
  c.attacker.proteanActivatedSinceSwitchIn = true;
  c.changedOwnTypeTo = type;
  c.changedOwnTypeAbilityName = c.attackerAbility.name;
}

/** Showdown에서 PrepareHit 이벤트보다 앞(기술의 onTry·onPrepareHit)에서 실패하는데 엔진은 뒤에서 판정하는 기술 — 변환자재·리베로가 발동하지 않는다 */
function failsBeforePrepareHit(c: PreHitCtx): boolean {
  const m = c.effectiveMove;
  if (m.restSleep && (c.attacker.status.condition === "sleep" || c.attacker.currentHp >= c.attacker.maxHp)) return true;
  if (m.counters && !c.attacker.damageTakenThisTurn?.[m.counters]) return true;
  return !!m.protectEffect && m.protectEffect !== "destinyBond" && isLastToAct(c);
}

function recordUsageEffects(c: PreHitCtx) {
  recordMoveUse(c, c.effectiveMove);

  // 비축하기: 스택 +1 (3스택 초과는 위 usageCondition 게이트에서 이미 실패). 방어·특방 랭크업은
  // 데이터의 statChanges로 처리된다.
  if (c.effectiveMove.addsStockpile) {
    c.attacker.stockpileCount = Math.min(3, (c.attacker.stockpileCount ?? 0) + 1);
    // 실제로 바뀐 능력만 센다 — 바뀐 크기(단순 ±2)가 아니라 횟수. 자기 대상 랭크업은 막는 효과가 없어 상한만 보면 된다(8.3 D3-fix-113)
    const up = contraryDelta(c.attacker, 1) > 0;
    const moved = (v: number) => (up ? v < 6 : v > -6) ? 1 : 0;
    const prev = c.attacker.stockpileStages ?? { def: 0, spd: 0 };
    c.attacker.stockpileStages = { def: prev.def + moved(c.attacker.stages.def), spd: prev.spd + moved(c.attacker.stages.spd) };
  }
  // 토해내기: 사용 즉시 비축 스택을 0으로 되돌리고, 비축하기로 올렸던 방어·특방 랭크도 그만큼 내린다.
  // (위에서 이미 스택 수로 위력을 확정한 뒤라 여기서 소비해도 안전.)
  if (c.effectiveMove.spitUpPower) {
    c.attacker.stockpileCount = 0;
    releaseStockpileStages(c.attacker);
  }

  // 변환자재/리베로: 명중 여부와 무관하게 타입이 바뀔 때만 1회를 쓴다(applyProtean). 준비 턴·사이코필드는 각 경로에서 부른다
  if (!failsBeforePrepareHit(c)) applyProtean(c, c.effectiveMove);

  // 대검돌격(Move.glaiveRush): 실제로 이 기술을 쓰면(명중·빗나감 무관) "다음 자기 행동 전까지"
  // 피격 필중·피해 2배 상태가 된다. 위 resolveAction 최상단에서 이 공격자가 다시 행동을
  // 개시할 때 해제된다.
  if (c.effectiveMove.glaiveRush) c.attacker.glaiveRushVulnerable = true;

  // 노말주얼 등 타입 젬(Item.oneTimeGemMultiplier)의 배율. 소모 판정은 명중 굴림 뒤(실제 타격할 때)에 한다.
  // 다단히트 타마다 재판정하면 안 되므로 한 번만 정해 gemMultiplier에 담고, resolveHit이 매 타 곱한다.
  c.gemMultiplier = 1;
}

function consumeTypeGem(c: PreHitCtx) {
  if (
    c.effectiveMove.type &&
    c.attackerItem?.oneTimeGemMultiplier?.type === c.effectiveMove.type &&
    !c.attacker.itemConsumed
  ) {
    c.gemMultiplier = c.attackerItem.oneTimeGemMultiplier.multiplier;
    c.ateGemItemName = c.attackerItem.name;
    consumeItem(c.attacker);
  }
}

/**
 * 명중 굴림(난수 1번). 빗나갔는데 방어측의 명중 감소 도구(반짝가루)가 없었으면 맞았을 값이면 도구 이름을 남긴다(8.5 B6).
 * 도구를 뺀 확률은 같은 함수를 다시 불러 구한다 — ÷0.9는 정수 절삭 때문에 어긋난다.
 */
function rollAccuracy(c: PreHitCtx, hitChance: number, input: Parameters<typeof computeBattleHitChance>[0]): boolean {
  const roll = c.random();
  if (roll < hitChance) return true;
  if (c.defenderItem?.opponentAccuracyMultiplier) {
    const without = computeBattleHitChance({ ...input, defenderItem: undefined });
    if (without === null || roll < without) c.dodgedByItemName = c.defenderItem.name;
  }
  return false;
}
/** 명중 굴림과 빗나감 처리(록온·철제광선·무릎차기) */
function rollHit(c: PreHitCtx) {

  // 명중 확률(배율·회피율 예외·필중 조건)은 배틀 AI와 공유하는 computeBattleHitChance에서 계산한다.
  const hitChanceInput = {
    state: c.state,
    attacker: c.attacker,
    defender: c.defender,
    move: c.effectiveMove,
    hustleCategory: c.move.category,
    attackerAbility: c.attackerAbility,
    defenderAbility: c.defenderAbility,
    attackerItem: c.attackerItem ?? (c.flungItemId ? getItem(c.flungItemId) : undefined), // 던진 도구도 명중 배율은 받는다(8.3 D3-fix-111)
    defenderItem: c.defenderItem,
    attackerMovesSecond: c.movesSecond,
  };
  c.hitChance = computeBattleHitChance(hitChanceInput);
  c.perHitChance = c.effectiveMove.multiHitPowers ? computeBattleHitChance({ ...hitChanceInput, perHit: true }) : c.hitChance;

  // 상대가 차지 기술 준비 턴(공중날기 등)으로 무적인 동안엔, bypassesHiding에 이 무적 종류가
  // 포함된 기술이 아닌 이상 조건 없이 빗나간다 — 명중률 굴림 자체를 건너뛴다.
  // 단, 상대를 겨냥하지 않는 기술(칼춤·방어·광합성 등 자기 대상)은 애초에 "빗나갈" 대상이 아니라서
  // 무적과 무관하게 정상 발동한다(§1 E-1 버그 수정).
  c.defenderHideType = c.defender.chargingMoveId ? getMove(c.defender.chargingMoveId)?.chargeHideType : undefined;
  // 자폭·대폭발·미스트버스트는 쓰는 순간 사용자가 쓰러져 사용자의 노가드가 꺼진다(Showdown useMoveInner의 faint → 무적 판정 순서)
  const userAbility = c.effectiveMove.selfFaints && !c.effectiveMove.selfFaintsOnlyIfHit ? undefined : c.attackerAbility;
  c.evadedByCharge = isOutOfReach(c.attacker, userAbility, c.defender, c.defenderAbility) &&
    !(c.effectiveMove.bypassesHiding ?? []).includes(c.defenderHideType!) &&
    !toxicNeverMisses(c.attacker, c.effectiveMove) &&
    targetsFoePokemon(c.effectiveMove, c.attacker);

  // 대검돌격: 방어측이 이 상태면(직전에 대검돌격을 쓴 뒤 아직 다음 행동 전) 그를 겨냥한
  // 기술의 명중 굴림을 건너뛴다(반드시 명중). 무적(evadedByCharge)은 그대로 존중한다.
  const glaiveRushGuaranteesHit = c.defender.glaiveRushVulnerable && isOpponentTargetingMove(c.effectiveMove);
  // 매직미러로 되돌릴 기술은 명중 굴림을 건너뛴다(반사는 빗나가지 않는다).
  // 흡수는 명중 판정보다 먼저다(Showdown TryHit 단계 → accuracy 단계) — 빗나갈 기술도 흡수된다(8.3 D3-fix-47 시험 18).
  // 8.3 D3-fix-112(S14): Showdown 순서는 숨음(Invulnerability) → TryHit(방어류·황금몸·방음·방탄·옹골참 일격기) → 타입 면역 → TryImmunity(가루·일격기 타입) → 명중.
  // 명중보다 앞 단계에서 막히면 굴림을 생략한다. 숨은 상대는 그보다도 앞이라 반사·흡수·차단보다 먼저 빗나간다.
  const blockedBeforeAccuracy = c.blockedByProtect || c.blockedByPowderImmunity || c.blockedByGoodAsGold ||
    !!c.soundproofBlockedByAbilityName || !!c.bulletproofBlockedByAbilityName ||
    !!c.ohkoBlockedByAbilityName || c.ohkoImmune ||
    (c.typeEffectiveness === 0 && (c.move.respectsTypeImmunity || c.move.category !== "status"));
  c.hit = c.evadedByCharge
    ? false
    : c.bouncedByMagicMirror || c.absorbedByDefenderAbility || blockedBeforeAccuracy
      ? true
      : c.hitChance === null
        ? true
        : glaiveRushGuaranteesHit
          ? true
          : rollAccuracy(c, c.hitChance, hitChanceInput);
  // 페인트·고스트다이브(8.3 D3-fix-103): 명중·무효 아님·흡수 아님이면 방어류를 해제하고 연속 카운터를 지운다(Showdown hitStepBreakProtect). 버티기는 남는다.
  const guard = c.defender.activeProtect;
  if (c.hit && c.effectiveMove.breaksProtect && c.typeEffectiveness > 0 && !c.absorbedByDefenderAbility &&
    (guard?.effect === "block" || guard?.effect === "blockPriority")) {
    c.brokeProtectMoveName = guard.moveName;
    c.defender.activeProtect = undefined;
    c.defender.protectStreak = 0;
  }
  // 철제광선: "사용하는 순간" 명중·빗나감과 무관하게 사용자가 최대 HP의 절반을 잃는다(E-3).
  c.selfDamageOnUse = 0;
  c.selfDamageHpLost = 0;
  // 매직가드(ver.1.9 A5): 철제광선의 HP 손실도 막는다(본가)
  if (c.effectiveMove.selfDamageFractionOnUse !== undefined && !c.attackerAbility?.negatesIndirectDamage) {
    c.selfDamageOnUse = Math.round(c.attacker.maxHp * c.effectiveMove.selfDamageFractionOnUse);
    c.selfDamageHpLost = Math.min(c.attacker.currentHp, c.selfDamageOnUse);
    c.attacker.currentHp = Math.max(0, c.attacker.currentHp - c.selfDamageOnUse);
  }

  if (!c.hit) {
    // 자폭류(대폭발 등)는 빗나가도 사용자가 반드시 기절한다 (본가 규칙). 데미지가 아예 없는
    // 경로라 승자 판정에 영향을 줄 순서 문제도 없다 — 그냥 여기서 바로 처리해도 된다.
    if (c.effectiveMove.selfFaints && !c.effectiveMove.selfFaintsOnlyIfHit) {
      c.attacker.currentHp = 0;
    }
    // 무릎차기: 빗나가면 사용자가 최대 HP 절반을 잃는다(E-2). "의욕이 넘쳐 땅에 부딪혔다!"
    let crashDamage = 0;
    // 매직가드(ver.1.9 A5): 무릎차기류 빗나감 손실도 막는다(본가)
    if (c.effectiveMove.crashFraction !== undefined && !c.attackerAbility?.negatesIndirectDamage) {
      crashDamage = Math.floor(c.attacker.maxHp * c.effectiveMove.crashFraction);
      c.attacker.currentHp = Math.max(0, c.attacker.currentHp - crashDamage);
    }
    return { value: {
      actor: c.actorKey,
      actorPokemonId: c.actorPokemonId,
      defenderPokemonId: c.defenderPokemonId,
      move: c.move,
      hit: c.hit,
      critical: false,
      damage: 0,
      damagePercent: 0,
      typeEffectiveness: c.typeEffectiveness,
      defenderRemainingHp: c.defender.currentHp,
      selfDamage: 0,
      attackerRemainingHp: c.attacker.currentHp,
      fainted: false,
      selfFainted: isFainted(c.attacker),
      recoilDamage: 0,
      evadedByCharge: c.evadedByCharge,
      dodgedByItemName: c.dodgedByItemName,
      crashDamage: crashDamage || undefined,
      selfDamageOnUse: c.selfDamageOnUse || undefined,
      leppaRestoredPpItemName: c.leppaRestoredPpItemName,
      stanceChange: c.stanceChange,
      // 변환자재/리베로는 명중 굴림 전에 이미 발동했다 — 빗나가도 타입은 바뀌고 로그 문구도 나와야 한다.
      changedOwnTypeTo: c.changedOwnTypeTo,
      changedOwnTypeAbilityName: c.changedOwnTypeAbilityName,
      // 대검돌격 약점은 명중 굴림 전에 확정된다(빗나가도 적용). 전광쌍격 타입 소실은 피해 직후 resolveMainHit에서 정한다(8.3 D3-fix-63).
      glaiveRushArmed: c.effectiveMove.glaiveRush || undefined,
    } };
  }
}

/** 타오르는불꽃·피뢰침 등 명중 시점의 특성 반응 */
function applyHitReactions(c: PreHitCtx) {

  // 타오르는불꽃/피뢰침: 명중한 시점에 카테고리 무관(상태이상 기술도 포함)으로 발동한다 — 위에서
  // 이미 typeEffectiveness를 0으로 덮어써놨으니 데미지 계산 쪽은 자연히 0이 되고, 여기서는
  // 그 즉시 랭크 변화 + (있다면) 자기 타입 기술 위력 상승 플래그만 별도로 적용하면 된다.


  c.abilityAbsorbHealAmount = 0;
  if (c.absorbedByDefenderAbility && c.defenderAbility?.absorbsType) {
    const absorb = c.defenderAbility.absorbsType;
    c.abilityAbsorbedMoveType = absorb.type;
    c.abilityAbsorbAbilityName = c.defenderAbility.name;
    if (absorb.selfStatChanges) {
      for (const change of absorb.selfStatChanges) {
        c.defender.stages = applyStageDelta(c.defender.stages, change.stat, contraryDelta(c.defender, change.delta));
      }
    }
    if (absorb.boostsOwnMoveTypeMultiplier) {
      c.defender.ownMoveTypeBoosts = { ...c.defender.ownMoveTypeBoosts, [absorb.type]: absorb.boostsOwnMoveTypeMultiplier };
    }
    // 저수: 랭크업 대신 무효화한 그 즉시 최대 HP 비율만큼 회복한다. 회복봉인 중이면 무효화만 하고 회복은 없다(8.3 A3).
    if (absorb.healsFraction) c.abilityAbsorbHealAmount = healFighter(c.defender, Math.floor(c.defender.maxHp * absorb.healsFraction));
  }
}

/** 킹실드·니들가드·토치카 — 접촉기를 막아냈을 때의 반응 */
function applyProtectReactions(c: PreHitCtx) {

  // 킹실드/니들가드: 접촉기를 막아냈을 때만 공격측에게 반동을 건다 — 킹실드는 랭크변화(공격 -1),
  // 니들가드는 최대 HP 1/8 데미지. 막지 못했거나(blockedByProtect === false) 접촉기가 아니면 없다.

  c.protectContactDamage = 0;

  // 보이지않는주먹·관통드릴로 뚫고 들어간 경우(unseenFistPiercing)도 방어류의 접촉 성공 부가효과는 발동한다 — Showdown은 반응이 없지만
  // 공식 정보를 따른 사용자 결정(2026-11-13, 8.3 B9). 연속기는 행동당 1회(이 함수는 타수 루프 밖).
  if ((c.blockedByProtect || c.unseenFistPiercing) && c.defender.activeProtect && (c.effectiveMove.makesContact ?? false)) {
    const ap = c.defender.activeProtect;
    if (ap.contactPenalty) {
      const name = getPokemon(c.actorPokemonId)?.name ?? "포켓몬";
      const label = STAT_LABELS[ap.contactPenalty.stat];
      c.protectContactLines = [];
      applyOpponentStatDrop(c.attacker, c.defender, ap.contactPenalty.stat, -ap.contactPenalty.delta, c.protectContactLines, {
        droppedText: `${name}${eunNeun(name)} 접촉한 반동으로 ${label}${iGa(label)} 떨어졌다!`,
      });
    }
    // 니들가드 접촉 데미지 — 공격측이 매직가드면 무효(까칠한피부·록키헬멧과 같은 축).
    if (ap.contactDamageFraction && !c.attackerAbility?.negatesIndirectDamage) {
      const amount = Math.floor(c.attacker.maxHp * ap.contactDamageFraction);
      c.attacker.currentHp = Math.max(0, c.attacker.currentHp - amount);
      c.protectContactDamage = amount;
      c.protectContactPenaltyMoveName = ap.moveName;
    }
    // 토치카: 접촉기를 막으면 공격자를 독 상태로 만든다(타입/특성 면역·필드 존중).
    if (
      ap.contactStatus &&
      !isImmuneToStatus(ap.contactStatus, c.attacker.types, statusImmunitiesOf(c.attacker, c.attackerAbility, activeWeather(c.state))) &&
      !isStatusBlockedByField(c.state.field, ap.contactStatus, isGrounded(c.state, c.attacker, c.attackerAbility)) &&
      sideOf(c.state, c.actorKey).safeguardTurnsRemaining === undefined
    ) {
      const before = c.attacker.status.condition;
      c.attacker.status = inflictStatus(c.attacker.status, ap.contactStatus);
      if (c.attacker.status.condition !== before) {
        c.protectContactInflictedStatus = c.attacker.status.condition;
        c.protectContactPenaltyMoveName = ap.moveName;
      }
    }
  }
}

/** 결과를 모아 돌려준다 */
function collectResult(c: PreHitCtx) {
  return {
    move: c.move, chargeStatRises: c.chargeStatRises, defenderKey: c.defenderKey, attacker: c.attacker, defender: c.defender, defenderHpAtActionStart: c.defenderHpAtActionStart, actorPokemonId: c.actorPokemonId, defenderPokemonId: c.defenderPokemonId, attackerAbility: c.attackerAbility, defenderAbility: c.defenderAbility, attackerBerriesBlocked: c.attackerBerriesBlocked, defenderBerriesBlocked: c.defenderBerriesBlocked, attackerItemIdBeforeAction: c.attackerItemIdBeforeAction, defenderItemIdBeforeAction: c.defenderItemIdBeforeAction, leppaRestoredPpItemName: c.leppaRestoredPpItemName, stanceChange: c.stanceChange, pressureExtraPpAbilityName: c.pressureExtraPpAbilityName, selfCuredStatus: c.selfCuredStatus, sleepTalkCalledMoveName: c.sleepTalkCalledMoveName, copycatCalledMoveName: c.copycatCalledMoveName, ohkoBlockedByAbilityName: c.ohkoBlockedByAbilityName, ohkoImmune: c.ohkoImmune, flungItemId: c.flungItemId, attackerItem: c.attackerItem, defenderItem: c.defenderItem, blockedByGoodAsGold: c.blockedByGoodAsGold, blockedBySubstitute: c.blockedBySubstitute, blockedByPowderImmunity: c.blockedByPowderImmunity, unseenFistPiercing: c.unseenFistPiercing, blockedByProtect: c.blockedByProtect, blockedByProtectMoveName: c.blockedByProtectMoveName, soundproofBlockedByAbilityName: c.soundproofBlockedByAbilityName, powderBlockedByAbilityName: c.powderBlockedByAbilityName, bulletproofBlockedByAbilityName: c.bulletproofBlockedByAbilityName, opponentEffectsBlocked: c.opponentEffectsBlocked, bouncedByMagicMirror: c.bouncedByMagicMirror, shellSideArmCategory: c.shellSideArmCategory, abilityOffenseMultiplier: c.abilityOffenseMultiplier, statOffenseMultiplier: c.statOffenseMultiplier, abilityDefenseMultiplier: c.abilityDefenseMultiplier, finalDefenseMultiplier: c.finalDefenseMultiplier, stabMultiplier: c.stabMultiplier, typeEffectiveness: c.typeEffectiveness, effectiveMove: c.effectiveMove, sheerForceAbilityName: c.sheerForceAbilityName, fickleBeamEmpowered: c.fickleBeamEmpowered, electromorphosisEmpoweredAbilityName: c.electromorphosisEmpoweredAbilityName, ownMoveTypeBoostMultiplier: c.ownMoveTypeBoostMultiplier, rivalryMultiplier: c.rivalryMultiplier, changedOwnTypeTo: c.changedOwnTypeTo, changedOwnTypeAbilityName: c.changedOwnTypeAbilityName, gemMultiplier: c.gemMultiplier, ateGemItemName: c.ateGemItemName, hitChance: c.hitChance, perHitChance: c.perHitChance, defenderHideType: c.defenderHideType, evadedByCharge: c.evadedByCharge, hit: c.hit, selfDamageOnUse: c.selfDamageOnUse, selfDamageHpLost: c.selfDamageHpLost, abilityAbsorbedMoveType: c.abilityAbsorbedMoveType, abilityAbsorbAbilityName: c.abilityAbsorbAbilityName, abilityAbsorbHealAmount: c.abilityAbsorbHealAmount, protectContactPenaltyMoveName: c.protectContactPenaltyMoveName, brokeProtectMoveName: c.brokeProtectMoveName, protectContactDamage: c.protectContactDamage, protectContactLines: c.protectContactLines, protectContactInflictedStatus: c.protectContactInflictedStatus,
  };
}

/** movesSecond: 이번 턴 상대보다 늦게 움직이는가. 객체면 지휘로 끼운 행동(8.3 D3-fix-117)이다 — 늘 나중이고, actionsRemain은 이 행동 뒤에 order 차례가 남았는가(Showdown queue.willAct) */
export function resolvePreHitEffects(
  state: BattleState,
  actorKey: FighterKey,
  move: Move,
  random: () => number,
  movesSecond: boolean | { actionsRemain: boolean },
  defenderMove: Move,
) {
  const c = {} as PreHitCtx;
  c.actorKey = actorKey;
  c.state = state;
  c.move = move;
  c.movesSecond = movesSecond !== false;
  c.instructed = typeof movesSecond === "object" ? movesSecond : undefined;
  c.defenderMove = defenderMove;
  c.random = random;

  c.defenderKey = opponentKey(c.actorKey);
  // 매직미러 반사 구간에서만 이 바인딩들을 통째로 맞바꾼다(let). 그 외에는 사실상 const처럼 쓰인다.
  c.attacker = c.state[c.actorKey];
  c.defender = c.state[c.defenderKey];
  // 위기회피(Emergency Exit): 이번 행동이 방어측 HP를 절반 초과→절반 이하로 넘겼는지 판정하려면
  // 행동 시작 시점의 방어측 HP가 필요하다(매직미러 스왑 전 값 — EE는 원래 방어측 것).
  c.defenderHpAtActionStart = c.defender.currentHp;
  // 로그 이름용 — 행동/피격 시점의 활성 종 id(일루전 위장 반영). 아래 모든 return에 싣는다.
  c.actorPokemonId = c.attacker.illusionAs ?? c.attacker.slot.pokemonId;
  c.defenderPokemonId = c.defender.illusionAs ?? c.defender.slot.pokemonId;

  // 길동무: "다음 자신의 턴이 오면(행동불능인 턴 포함) 예약이 사라진다"는 본가 규칙 — 이 공격자의
  // 이번 턴 처리가 막 시작된 시점에 지난 턴 걸어둔 예약을 무조건 지운다. 이번 턴 다시 길동무를
  // 걸면(아래 protectEffect 판정 성공 시) 새로 켠다.
  c.attacker.destinyBondArmed = false;

  // 대검돌격: "다음 자기 행동 개시 전까지" 유지되는 피격 약점이라, 이 공격자가 다시 행동을
  // 개시하는 이 시점에 지운다(길동무와 같은 패턴). 같은 턴에 다시 대검돌격을 쓰면 아래에서
  // 새로 켜진다. 행동이 마비·풀죽음으로 막혀도 resolveAction엔 들어오므로 정상적으로 소진된다.
  c.attacker.glaiveRushVulnerable = undefined;

  // 차지 기술 2턴째: 준비 턴에 저장해둔 기술을 이번 턴 실제로 고른 기술과 무관하게 강제로
  // 재실행한다(본가 규칙 — UI에서도 이 경우 선택을 요구하지 않는다). PP는 준비 턴에 이미
  // 소모했으니 여기선 다시 깎지 않는다.
  c.noTargetDeferred = false;
  c.releasingCharge = c.attacker.chargingMoveId !== undefined;
  if (c.releasingCharge) {
    const storedMove = getMove(c.attacker.chargingMoveId!);
    if (storedMove) c.move = storedMove;
    c.attacker.chargingMoveId = undefined;
  }
  setupAbilityBindings(c);
  c.ppPaid = false;
  c.firstTurnOnlyFailed = false;
  prepareBlocked(c);
  // 충전 소모(Showdown charge.onMoveAborted·onAfterMove): 행동이 막히거나 기술이 실패해도 고른 기술이 전기면 소모 — 충전 자신은 제외
  const abortCharge = <T,>(v: T): T => {
    if (c.attacker.electroChargedForElectric && c.move.type === "전기" && c.move.id !== "충전") c.attacker.electroChargedForElectric = false;
    return v;
  };
  {
    const r = checkUsageGates(c);
    if (r) return abortCharge(r.value);
  }
  {
    const r = checkActionBlockers(c);
    if (r) return abortCharge(r.value);
  }
  payMovePp(c);
  applyStanceChange(c, c.move);
  {
    const r = handleChargeAndCopyMoves(c);
    if (r) return abortCharge(r.value);
  }
  applyStanceChange(c, c.move); // 호출 기술(잠꼬대·흉내쟁이)은 위 단계에서 c.move로 바뀌어 있다 — 정해진 뒤 한 번 더(같은 폼이면 무동작)
  checkDefenderImmunities(c);
  resolveDynamicMoveType(c);
  {
    const r = resolveVariablePower(c);
    if (r) return abortCharge(r.value);
  }
  applyConditionalPower(c);
  recordUsageEffects(c);
  // 짓궂은마음 면역: 기술 전체가 무효 — 명중 굴림·피해·부가효과·자기 효과(추억의선물 기절·록온·저주 HP)·강제 교체·설치물 제거까지 일어나지 않는다. PP는 이미 냈고 실패로 친다.
  if (c.blockedByPrankster) return c.blocked("pranksterImmune");
  {
    const r = rollHit(c);
    if (r) return r.value;
  }
  // 주얼은 실제로 타격할 때만 쓴다(Showdown onSourceTryPrimaryHit — 빗나감·방어·무효·실패면 남는다). 죽기살기는 HP 조건까지 본다(피해는 배율을 받지 않는다)
  const gemMove = c.effectiveMove;
  if (
    gemMove.category !== "status" &&
    (gemMove.power !== null || gemMove.fixedDamage !== undefined || (gemMove.setsTargetHpToUserHp && c.attacker.currentHp < c.defender.currentHp)) &&
    !c.blockedByProtect && c.typeEffectiveness !== 0 && !c.absorbedByDefenderAbility && !c.ohkoImmune && !c.ohkoBlockedByAbilityName
  ) consumeTypeGem(c);
  applyHitReactions(c);
  applyProtectReactions(c);
  return collectResult(c);
}

/** 흉내쟁이(트랙 M2)가 따라 쓸 수 있는 기술인지 — AI(흉내쟁이 평가)도 같은 판정을 쓴다 */
export function isCopyableMove(move: Move): boolean {
  return !move.excludedFromCopycat && !move.callsLastMoveInBattle;
}

/** 분풀이(ver.1.9): 이번 턴 시작 때보다 떨어진 능력 랭크가 있는지(턴 중 등장이면 기록이 없어 false) */
function statLoweredThisTurn(fighter: BattleFighterState): boolean {
  const before = fighter.statStagesAtTurnStart;
  if (!before) return false;
  return (Object.keys(before) as (keyof typeof before)[]).some((stat) => fighter.stages[stat] < before[stat]);
}
