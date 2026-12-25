import { type FighterKey } from "@/types/battle";
import { type Move } from "@/types/move";
import { NO_STATUS_CONDITION } from "@/types/status";
import { type PokemonType } from "@/types/pokemon-type";
import { NEUTRAL_ACCURACY_STAGES, NEUTRAL_STAGES, type StatStages } from "@/types/battleStats";
import { applyMoveStatChanges, applyStageDelta } from "@/lib/statStages";
import { hasVolatile, inflictVolatile } from "@/lib/volatileConditions";
import { applyMoveAccuracyEvasionChanges } from "@/lib/accuracyCrit";
import { resolveEffectiveDefenderAbility } from "@/lib/abilityModifiers";
import { inflictRestSleep } from "@/lib/statusConditions";
import { moveHealAmount, swallowHealAmount, weatherHealAmount } from "@/lib/weatherEffects";
import {
  abilityOf,
  activeWeather,
  abilityStageDelta,
  abilityStageMove,
  cloneSide,
  isFainted,
  opponentKey,
  sideOf,
  statDropBlockStatsOf,
  type BattleFighterState,
  type BattleSide,
  type BattleState,
  WEATHER_DURATION,
} from "../state";
import { applyMegaEvolution, isTrappedFromSwitching } from "../switching";
import { calcEntryHazardDamage } from "../entryCost";
import { effectiveHeldItem } from "../turnOrderInputs";
import { computeBattleHitChance } from "../hitChance";
import { isCopyableMove } from "../preHitEffects";
import { isGrounded } from "../grounding";
import { getMove } from "@/lib/data";
import { isOpponentTargetingMove } from "@/lib/fieldEffects";
import { isRecharging } from "../lockedAction";
import {
  acupressureOptions,
  applyAcupressure,
  applyEffectMove,
  blendTurns,
  effectDuration,
  effectKindOf,
  effectMoveFails,
  restFails,
  hazardCarry,
  hazardsAfter,
  sleepTalkCandidates,
  isBatonPass,
  type EffectMoveKind,
} from "./statusMoveEffects";
import { isOneShotMove, isSelectionBlocked, isUsageBlocked } from "./usageConditions";
import {
  hasPriorityThreat,
  opponentActionMix,
  protectGroupOf,
  protectSuccessChance,
  simulateProtectTurn,
  type ProtectGroup,
} from "./protectMoves";
import { estimateMoveHits, type MoveHitEstimate } from "./moveDamage";
import { firstProbability } from "./speed";
import { createPartyModel, type PartyDuel, type PartyEffect, type PartyModel } from "./partyEval";
import {
  allowedByVolatiles,
  evaluateOpponentThreat,
  opponentStatusDrag,
  targetAttackOnlyWeight,
  usableMoves,
  type OpponentThreat,
} from "./opponentMoveModel";
import { blockedTurns, isEndOfTurnAware, turnsToKo, withAccumulationSteps, withSelfHpChange } from "./turnRates";
import type { HitsEstimate } from "./types";

export type { SpeedOrder } from "./speed";
import type { SpeedOrder } from "./speed";

/**
 * 데미지 없는 변화기 옵션의 종류(extension §2-2, decision-layer §4-1).
 * effect = 상태이상 부여·상대 랭크다운·벽·설치기 — "효과를 적용한 state로 대면을 다시 평가"해서 점수를 매긴다.
 */
type SupportKind = "heal" | "setup" | "effect" | "protect" | "other";

/** 방어류 시뮬레이션 한 갈래(상대 행동 1개): 그 턴이 끝난 뒤 양쪽 HP 비율과, 둘 다 살아 있으면 이어지는 대면 */
interface ProtectOutcome {
  weight: number;
  myAfter: number;
  oppAfter: number;
  race?: RaceInputs;
  /** 파티 단위 평가(§4-5 ②): 그 한 턴을 돌린 뒤 state의 대면표 — 이어지는 대면·쓰러진 뒤·길동무 동반 기절 계산용 */
  partyModel?: PartyModel;
}

/** 방어류 평가(decision-layer §4-4) */
interface ProtectEvaluation {
  group: ProtectGroup;
  /** 연속 사용 성공 확률 (1/3)^연속 횟수 */
  successChance: number;
  outcomes: ProtectOutcome[];
  /** 실패했을 때(연속 사용) = 아무것도 안 하고 맞는 대면 */
  base: RaceInputs;
  /** 묶음별 판정으로 쓸 이유가 없음(패스트가드: 막을 선공기 없음, 버티기: 이번 턴 쓰러질 일 없음) */
  pointless?: boolean;
}

/** 현재 대면을 끝까지 이어갈 때의 c(처치 턴)·d(피처치 턴)·p(선공 확률) — 내 최선 공격기 기준 */
export interface RaceInputs {
  killTurns: number;
  survivalTurns: number;
  firstProbability: number;
}

/** effect 변화기의 평가값(decision-layer §4-1) */
interface EffectEvaluation {
  /** 효과가 걸린 뒤의 대면(지속 턴으로 자른 값) */
  hit: RaceInputs;
  /** 빗나갔을 때 = 지금 그대로의 대면 */
  base: RaceInputs;
  /** 효과가 걸릴 확률(명중률) */
  hitChance: number;
  /** 대면이 끝난 뒤에도 남는 이득(설치기·벽) — HP 비율 단위, 결정 레이어가 w_carry를 곱한다 */
  carry: number;
  /** 이 기술을 쓰느라 내가 치르는 HP 비율(소울비트류 costsHpFraction) */
  selfCost?: number;
  /** 효과 종류(랭크업기는 없음) — phase3Aware 등 종류별 토글용 */
  kind?: EffectMoveKind;
  /**
   * 파티 단위 평가(§4-5 ②): 효과를 적용한 state의 대면표 + 효과가 남는 턴 수(상태이상·랭크 변화·설치기는
   * Infinity). 명중 갈래의 이어지는 대면이 이걸로 계산된다.
   */
  party?: PartyEffect;
  /** 파티 모드에서 carry 대신 쓰는 이월 항 — 벽·설치기는 이어지는 대면이 직접 세므로 0, 끈적끈적네트만 고정 근사 */
  partyCarry?: number;
  /** 아픔나누기(트랙 M1): 효과가 걸린 뒤 두 포켓몬의 HP 비율(첫 대면이 여기서 시작) */
  hpAfter?: { my: number; opp: number };
  /** 울부짖기·날려버리기(AI-A2): 상대 대기 포켓몬마다 끌려 나온 뒤의 대면 */
  phaze?: PhazeEvaluation;
  /** 경혈찌르기(트랙 M2): 무작위로 오를 능력마다의 대면(가중치 합 1) — 있으면 hit·party 대신 이걸 평균낸다 */
  branches?: { weight: number; hit: RaceInputs; party: PartyEffect }[];
  /** 추억의선물(AI-A2): 자신 기절 + 상대 랭크다운 뒤 state(성공)·먼저 쓰러진 state(실패)의 대면표 */
  sacrifice?: { success: number; afterModel: PartyModel; failModel: PartyModel };
  /**
   * 회생의기도·멸망의노래(Tier 2-B): 이번 턴 HP 비율 변화 합(hpDelta) + 늘어난 내 포켓몬 수(extraCount)와 그 뒤 state의
   * 대면표 — 대면을 이어가지 않고 바뀐 파티 판세로 평가한다.
   */
  partyShift?: { hpDelta: number; extraCount: number; afterModel: PartyModel };
}

/**
 * 울부짖기·날려버리기(AI-A2): 우선도 −6이라 상대가 먼저 한 번 때리고(hitLoss), 상대 예비 중 무작위 하나가 끌려 나와
 * 설치물 등장 비용(entry)을 치른다. 원래 상대의 랭크 변화는 사라진다(물러남). branches = 예비마다 그 뒤의 대면.
 */
interface PhazeEvaluation {
  hitLoss: number;
  branches: {
    race: RaceInputs;
    /** 끌려 나온 뒤 내 HP 비율(한 대 맞은 뒤) / 끌려 나온 상대 HP 비율(등장 비용 뒤) */
    my: number;
    opp: number;
    entry: number;
    /** 등장 비용으로 쓰러졌는지 */
    fainted: boolean;
    model: PartyModel;
  }[];
}

/**
 * 랭크업기 → 다음 턴 배턴터치(decision-layer §4-2). hitLoss = 랭크업 후 상대 공격 한 번에 잃는 HP 비율,
 * candidates = 올린 랭크를 이어받은 교대 후보, firstProbability = 다음 턴 배턴터치 시 내가 먼저 움직일 확률.
 */
interface BatonFollowUp {
  candidates: AiOption[];
  hitLoss: number;
  firstProbability: number;
}

/** 공통 평가 엔진 출력(common-engine §5 v1.1 + extension 반영). 6개 옵션이 모두 이 구조다. */
export interface AiOption {
  optionType: "move" | "switch";
  /** 기술 id 또는 교체할 파티 인덱스 */
  move?: Move;
  toIndex?: number;
  /** 이 기술을 쓸 때 메가진화를 같이 선언하는지 */
  mega?: boolean;
  typeMatchup: { offensive: number; defensive: number };
  speedOrder: SpeedOrder;
  /** 선공 확률(0~1). speed_adjustment = firstProbability − 0.5 로 쓴다 — 선제공격손톱까지 반영 */
  firstProbability: number;
  hitsToKill: HitsEstimate;
  hitsToBeKilled: HitsEstimate;
  entryCost: number;
  maxHp: number;
  /** 대면 시작 시점 내 HP / 최대 HP (교체는 진입 비용 차감 후) — trade 채점용 */
  hpFraction: number;
  /** 상대 현재 HP / 최대 HP — trade 채점용 */
  opponentHpFraction: number;
  riskFlag: boolean;
  /** 이 기술(교체면 그 포켓몬의 최선 기술)의 명중률 — 하드 오버라이드 필중 게이트용 */
  accuracy: number;
  /**
   * 맞히면 상대를 가두는 공격기(그림자꿰매기, ver.1.9 6-3): 상대가 교체 봉쇄에 걸린 state의 대면표. attachParty가 이 기술의
   * 이어지는 대면을 이것으로 계산한다(가치는 상대 교체 모델링에서만 생긴다).
   */
  trapPartyModel?: PartyModel;
  /**
   * 이번 턴 공격하지 않는 행동(변화기·교체)일 때, 상대가 기습류를 골라 이번 턴 상대 행동이 헛수고가 될 확률(ver.1.9 6-1).
   * 결정 레이어가 이번 턴 행동 손실(lost = 1)을 이 확률만큼 lost = 0(양쪽 다 한 턴 날림)과 섞는다.
   */
  opponentIdleChance?: number;
  /**
   * 이번 턴 행동 손실(lost)에 더하는 값(ver.1.9 한계점 A1): 상대가 반동 턴이면 −1(상대가 이번 턴 못 움직임), 상대가 공중날기 등으로
   * 숨어 있는데 내가 먼저 치는 공격이면 + 선공 확률(빗나감).
   */
  lostShift?: number;
  /** 교체 교착 억제(ver.3.3 E1): 교착 상태에서 교체 선택지의 점수 감산(index.ts가 설정) */
  switchPenalty?: number;
  /**
   * 교체 읽기(ver.2.0 1-B): 상대가 확률 q로 교체한다고 볼 때, 들어올 포켓몬(확률 weight)을 상대로 같은 기술을 쓴 평가(그 턴 상대는
   * 교체로 행동을 씀). 결정 레이어가 (1 − q) × 이 옵션 점수 + Σ weight × 대안 점수(lost −1)로 섞는다. 공격기에만 붙는다.
   */
  switchRead?: { q: number; alternatives: { weight: number; option: AiOption }[] };
  /**
   * 데미지 없는 변화기일 때만. before/after = 회복이면 hits_to_be_killed(회복 전/후), 랭크업이면
   * 내 최선 공격의 hits_to_kill(랭크업 전/후). bestKillTurns = 이 턴 공격 안 하면 쓰게 될 내 최선 공격의 처치 턴 수.
   */
  support?: {
    kind: SupportKind;
    before: number;
    after: number;
    bestKillTurns: number;
    healedHpFraction?: number;
    /** 회복기: 회복량 − 회복에 쓴 턴 동안 맞는 양(HP 비율). 0 이하면 회복 루프 — statusAware일 때 고르지 않는다 */
    healNetGain?: number;
    effect?: EffectEvaluation;
    /** 방어류: 엔진 한 턴 시뮬레이션 결과(§4-4) */
    protect?: ProtectEvaluation;
    /** 랭크업기: 올린 뒤 다음 턴 배턴터치로 넘기는 선택지(배턴터치 보유 + 교대 가능할 때만) */
    batonFollowUp?: BatonFollowUp;
    /** 랭크업기: 이미 +6·HP 부족 등으로 실패 — statusAware일 때 고르지 않는다 */
    setupFailed?: boolean;
    /** v1에서 "그 외 변화기"로 막혀 있던 기술(효과 변화기·날씨 회복기·잠자기·배턴터치) — statusAware: false면 다시 막는다 */
    extended?: boolean;
  };
  /**
   * 유턴·볼트체인지·퀵턴처럼 맞히면 교체되는 기술(selfSwitchAfterDamage)이고 교대할 포켓몬이 있을 때만.
   * hitRate = 한 번 맞혔을 때 깎는 상대 현재 HP 비율(0~1), activeHitLoss = 지금 포켓몬이 상대 공격을 한 번
   * 맞을 때 잃는 HP 비율(최대 HP 대비), candidates = 그 데미지를 받은 상대 기준으로 다시 평가한 교체 후보들.
   * 배턴터치도 같은 구조(hitRate 0, 후보는 내 랭크를 이어받은 상태로 평가, hitChance 1).
   * 꼬리자르기·썰렁개그(Tier 2-C, tier2)도 같은 구조 — selfCost = 교체 전에 치르는 HP 비율(꼬리자르기 1/2).
   */
  pivot?: { hitRate: number; activeHitLoss: number; candidates: AiOption[]; hitChance?: number; selfCost?: number; tier2?: boolean };
  /** 흉내쟁이(트랙 M2): 따라 쓸 기술 갈래(가중치 합 1). option이 없으면 따라 쓸 수 없어 실패하는 갈래 */
  copycat?: { branches: { weight: number; option?: AiOption }[] };
  /** 파티 단위 평가(§4-5): 이 옵션의 첫 대면이 누구끼리인지 + 대면표. 결정 레이어가 이어지는 대면을 계산한다 */
  party?: PartyDuel;
}

export interface EvaluateOptions {
  /** 이번 턴 고를 수 있는 기술 id(구애 고정 등 UI 판정 반영). 생략하면 PP·도발·사슬묶기·앵콜만으로 거른다 */
  legalMoveIds?: string[];
}

function cloneBattleState(state: BattleState): BattleState {
  const sideA = cloneSide(state.sideA);
  const sideB = cloneSide(state.sideB);
  return {
    ...state,
    a: sideA.party[sideA.activeIndex],
    b: sideB.party[sideB.activeIndex],
    sideA,
    sideB,
    entryAnnouncements: [],
  };
}

export function canMegaEvolve(state: BattleState, key: FighterKey): boolean {
  const fighter = state[key];
  return !sideOf(state, key).megaUsed && !fighter.hasMegaEvolved && !!fighter.megaStone && !isFainted(fighter);
}

/**
 * 사람이 고를 수 있는 기술과 같은 기준(PP > 0, 도발 중 변화기·사슬묶기·앵콜 제외) + 이번 턴 사용 조건 때문에
 * 반드시 실패하는 기술 제외(첫 턴 전용·필드/날씨 필요·비장의무기 등, usageConditions.ts).
 */
export function selectableMoves(
  state: BattleState,
  fighter: BattleFighterState,
  opponent: BattleFighterState,
  legalMoveIds?: string[],
): Move[] {
  // 난동(ver.1.9): 이어 쓰는 중이면 엔진이 그 기술을 강제로 쓴다(PP도 안 씀) — 선택지는 그것 하나
  const rampage = fighter.volatile.active.rampage?.moveId ? getMove(fighter.volatile.active.rampage.moveId) : undefined;
  if (rampage) return [rampage];
  const moves = usableMoves(fighter).filter((m) => !isUsageBlocked(state, fighter, m, opponent));
  return offeredMoves(fighter, opponent, moves, legalMoveIds);
}

function offeredMoves(fighter: BattleFighterState, opponent: BattleFighterState, moves: Move[], legalMoveIds?: string[]): Move[] {
  if (legalMoveIds) return moves.filter((m) => legalMoveIds.includes(m.id));
  return allowedByVolatiles(fighter, moves, opponent);
}

/** 고를 수는 있는 기술(실패할 것 포함) — selectableMoves가 비고 교체도 없을 때 발버둥 대신 낸다(8.3 D3-fix-106 S-a) */
export function choosableMoves(state: BattleState, fighter: BattleFighterState, opponent: BattleFighterState, legalMoveIds?: string[]): Move[] {
  return offeredMoves(fighter, opponent, usableMoves(fighter).filter((m) => !isSelectionBlocked(state, fighter, m)), legalMoveIds);
}

interface AttackPick {
  move: Move;
  estimate: MoveHitEstimate;
}

interface BestAttackInput {
  state: BattleState;
  attacker: BattleFighterState;
  defender: BattleFighterState;
  defenderSide: BattleSide;
  moves: Move[];
  attackerMovesSecond: boolean;
  stagesOverride?: StatStages;
  defenderHp?: number;
}

/** attacker가 가진 공격기 중 defender를 가장 빨리 쓰러뜨리는 것 */
function bestAttack(input: BestAttackInput): AttackPick | undefined {
  const { state, attacker, defender, defenderSide, moves, attackerMovesSecond, stagesOverride, defenderHp } = input;
  const actor = stagesOverride ? { ...attacker, stages: stagesOverride } : attacker;
  let best: AttackPick | undefined;
  for (const move of moves) {
    const estimate = estimateMoveHits({ state, attacker: actor, defender, defenderSide, attackerMovesSecond, defenderHp }, move);
    if (!estimate || !Number.isFinite(estimate.expected)) continue;
    if (!best || estimate.expected < best.estimate.expected) best = { move, estimate };
  }
  return best;
}

function turnsFor(
  state: BattleState,
  estimate: MoveHitEstimate | undefined,
  attacker: BattleFighterState,
  defender: BattleFighterState,
  defenderHp?: number,
): HitsEstimate {
  if (!estimate || !Number.isFinite(estimate.expected)) {
    return { expected: Infinity, worstCase: { count: 3, certainty: "random", probability: 0 } };
  }
  // 위협 환산 c 쪽(ver.1.8 한계점 정리 ③): 상대 회복기·벽·나에게 거는 상태이상·랭크다운이 내 공격 효율을 깎는다
  const hp = defenderHp ?? defender.currentHp;
  const attackerSide = state.sideA.party.includes(attacker) ? state.sideA : state.sideB;
  const drag = opponentStatusDrag(state, defender, attacker, attackerSide, estimate.expected);
  const rate = (1 / estimate.expected) * drag.rateMult - (hp > 0 ? (drag.heal * defender.maxHp) / hp : 0);
  if (rate <= 0) return { expected: Infinity, worstCase: estimate.worstCase };
  return {
    expected: turnsToKo(rate, attacker, defender, defenderHp, estimate.damageFraction * drag.rateMult, state),
    worstCase: estimate.worstCase,
  };
}

/** 기대 턴 수에 fighter 자신의 공격 HP 변화(반동·흡수 등, ver.1.9 한계점 A2)를 섞는다 */
function selfAdjusted(turns: HitsEstimate, selfRate: number | undefined, fighter: BattleFighterState, hp?: number): HitsEstimate {
  return selfRate ? { ...turns, expected: withSelfHpChange(turns.expected, selfRate, fighter, hp) } : turns;
}

/** key 편에서 index 슬롯으로 교체하는 옵션. opponentHp를 주면 상대가 그 HP라고 가정한다(유턴류 평가용). */
function evaluateSwitchCandidate(state: BattleState, key: FighterKey, index: number, opponentHp?: number): AiOption {
  const mySide = sideOf(state, key);
  const oppKey = opponentKey(key);
  const oppSide = sideOf(state, oppKey);
  const candidate = mySide.party[index];
  const opponent = state[oppKey];
  const oppHp = opponentHp ?? opponent.currentHp;
  const entryCost = Math.min(
    candidate.currentHp,
    calcEntryHazardDamage(candidate.maxHp, candidate.types, abilityOf(candidate), mySide.hazards, isGrounded(state, candidate)),
  );
  const hpAfterEntry = candidate.currentHp - entryCost;
  const pick = bestAttack({
    state,
    attacker: candidate,
    defender: opponent,
    defenderSide: oppSide,
    // 교체 후 대면을 끝까지 이어가는 계산이라 1회용(첫 턴 전용) 기술은 뺀다.
    moves: usableMoves(candidate).filter((m) => !isOneShotMove(m) && !isUsageBlocked(state, candidate, m, opponent)),
    attackerMovesSecond: false,
    defenderHp: oppHp,
  });
  const threatProbe = evaluateOpponentThreat({ state, opponent, target: candidate, targetSide: mySide, opponentMovesSecond: false, targetHp: hpAfterEntry });
  const speed = pick
    ? firstProbability(state, candidate, pick.move, opponent, threatProbe.bestMove)
    : { probability: 0, order: "second" as const };
  const threat =
    hpAfterEntry <= 0
      ? { ...threatProbe, hitsToBeKilled: { expected: 0, worstCase: { count: 1, certainty: "guaranteed" as const, probability: 1 } } }
      : evaluateOpponentThreat({ state, opponent, target: candidate, targetSide: mySide, opponentMovesSecond: speed.probability >= 0.5, targetHp: hpAfterEntry });
  return {
    optionType: "switch",
    toIndex: index,
    typeMatchup: { offensive: pick?.estimate.typeEffectiveness ?? 0, defensive: threat.defensiveMatchup },
    speedOrder: speed.order,
    firstProbability: speed.probability,
    // 자기 공격의 HP 변화(ver.1.9 A2): 상대 반동은 내 처치 턴을, 내 반동·흡수는 내가 버티는 턴을 바꾼다
    hitsToKill: selfAdjusted(turnsFor(state, pick?.estimate, candidate, opponent, oppHp), threat.selfHpRate, opponent, oppHp),
    hitsToBeKilled: selfAdjusted(threat.hitsToBeKilled, pick?.estimate.selfHpRate, candidate, Math.max(0, hpAfterEntry)),
    entryCost,
    maxHp: candidate.maxHp,
    hpFraction: Math.max(0, hpAfterEntry) / candidate.maxHp,
    opponentHpFraction: oppHp / opponent.maxHp,
    riskFlag: threat.riskFlag,
    accuracy: pick?.estimate.accuracy ?? 0,
  };
}

/**
 * 배턴터치 교대 후보: from이 넘겨줄 것(랭크·명중/회피 랭크·급소 랭크 — 엔진 performSwitch의 baton 인계)을
 * 입힌 상태로 평가한다.
 */
function batonCandidates(state: BattleState, key: FighterKey, bench: number[], from: BattleFighterState): AiOption[] {
  const passed = cloneBattleState(state);
  const side = sideOf(passed, key);
  return bench.map((index) => {
    const candidate = side.party[index];
    candidate.stages = { ...from.stages };
    candidate.accuracyStages = { ...from.accuracyStages };
    candidate.critStage = from.critStage;
    return evaluateSwitchCandidate(passed, key, index);
  });
}

interface SetupContext {
  state: BattleState;
  key: FighterKey;
  move: Move;
  raceMoves: Move[];
  /** 배턴터치로 넘길 수 있으면 교대 후보 슬롯, 아니면 빈 배열 */
  batonBench: number[];
}

let trapModelAware = true;

/**
 * fn 실행 동안만 교체 봉쇄 판단(ver.1.9 6-3 — 그림자꿰매기 가두기 가치·배수의진 자기 봉쇄 비용)을 켜고 끈다. 비교용 토글
 * (테스트 대조용 — 운영 경로는 항상 켬).
 */
export function withTrapModel<T>(enabled: boolean, fn: () => T): T {
  const previous = trapModelAware;
  trapModelAware = enabled;
  try {
    return fn();
  } finally {
    trapModelAware = previous;
  }
}

/**
 * 랭크업기 "적용 후 재평가"(decision-layer §4-2): 복제한 state에 자기 랭크 변화(심술꾸러기·명중/회피 포함)와
 * HP 비용을 적용하고 대면의 c·d·p를 모두 다시 계산한다 — 스피드 랭크업은 선공(p), 방어 랭크업은 버티는 턴(d)으로
 * 값이 생긴다. 배턴터치를 가졌으면 "올린 뒤 다음 턴 넘기기"도 함께 계산한다. 아무 변화가 없으면(+6 등) failed.
 */
function evaluateSetupMove(ctx: SetupContext): { effect?: EffectEvaluation; batonFollowUp?: BatonFollowUp; failed?: boolean } {
  const { state, key, move, raceMoves } = ctx;
  const clone = cloneBattleState(state);
  const self = clone[key];
  const selfMove = abilityStageMove(move, self);
  let selfCost = 0;
  if (move.costsHpFraction !== undefined) {
    const cost = Math.floor(self.maxHp * move.costsHpFraction);
    if (self.currentHp <= cost) return { failed: true };
    self.currentHp -= cost;
    selfCost = cost / self.maxHp;
  }
  const beforeStages = self.stages;
  const beforeAccuracy = self.accuracyStages;
  self.stages = applyMoveStatChanges(self.stages, selfMove, "self", { userTypes: self.types, weather: activeWeather(clone) });
  // 배수의진(ver.1.9 6-3): 자기 교체 봉쇄(noRetreat)도 적용 — 이어지는 대면에서 내 자발적 교체가 막히는 비용이 대면표에 생긴다
  if (trapModelAware) {
    for (const v of move.inflictsVolatile ?? []) {
      if (v.target === "self" && v.volatile === "noRetreat") self.volatile = inflictVolatile(self.volatile, v.volatile);
    }
  }
  self.accuracyStages = applyMoveAccuracyEvasionChanges(self.accuracyStages, selfMove, "self", { userTypes: self.types });
  const changed =
    (Object.keys(beforeStages) as (keyof typeof beforeStages)[]).some((s) => self.stages[s] !== beforeStages[s]) ||
    (Object.keys(beforeAccuracy) as (keyof typeof beforeAccuracy)[]).some((s) => self.accuracyStages[s] !== beforeAccuracy[s]);
  if (!changed) return { failed: true };

  const base = currentRace(state, key, raceMoves);
  const hit = currentRace(clone, key, raceMoves);
  const effect: EffectEvaluation = {
    hit,
    base,
    hitChance: 1,
    carry: 0,
    selfCost,
    // 올린 랭크는 물러나기 전까지 남는다 — 이어지는 대면도 랭크업한 state의 대면표로
    party: { model: createPartyModel(clone, key), turns: Infinity },
  };
  if (ctx.batonBench.length === 0) return { effect };

  const myAfter = self.currentHp / self.maxHp;
  const hitLoss = hit.survivalTurns > 0 && Number.isFinite(hit.survivalTurns) ? Math.min(myAfter, myAfter / hit.survivalTurns) : 0;
  return {
    effect,
    batonFollowUp: { candidates: batonCandidates(clone, key, ctx.batonBench, self), hitLoss, firstProbability: hit.firstProbability },
  };
}

interface ProtectContext {
  /** 메가진화 전 원래 state — 시뮬레이션은 mega 플래그로 엔진이 직접 메가진화시킨다 */
  state: BattleState;
  /** 평가 기준 state(메가진화 반영) — 실패 시 대면 계산용 */
  moveState: BattleState;
  key: FighterKey;
  move: Move;
  mega: boolean | undefined;
  raceMoves: Move[];
  threat: OpponentThreat;
}

/**
 * 방어류 "엔진 한 턴 시뮬레이션 + 재평가"(decision-layer §4-4): 상대 행동 후보(사용 확률 모델)마다 실제 runTurn을
 * 한 번 돌려, 턴 종료 효과·접촉 페널티·버티기·길동무까지 엔진이 처리한 결과 state에서 대면을 다시 계산한다.
 */
function evaluateProtectMove(ctx: ProtectContext): ProtectEvaluation {
  const { state, key, move } = ctx;
  const group = protectGroupOf(move)!;
  const oppKey = opponentKey(key);
  const base = currentRace(ctx.moveState, key, ctx.raceMoves);
  const successChance = protectSuccessChance(state[key], group);
  const mix = opponentActionMix(ctx.threat.moveWeights);
  if (mix.length === 0 || (group === "priorityGuard" && !hasPriorityThreat(mix))) {
    return { group, successChance, outcomes: [], base, pointless: true };
  }
  const myIndex = sideOf(state, key).activeIndex;
  const oppIndex = sideOf(state, oppKey).activeIndex;
  let endured = false;
  const outcomes = mix.map(({ move: opponentMove, weight }): ProtectOutcome => {
    const after = simulateProtectTurn(state, key, move, opponentMove, ctx.mega);
    const me = sideOf(after, key).party[myIndex];
    const opponent = sideOf(after, oppKey).party[oppIndex];
    if (me.currentHp === 1 && state[key].currentHp > 1) endured = true;
    const myAfter = me.currentHp / me.maxHp;
    const oppAfter = opponent.currentHp / opponent.maxHp;
    // 양쪽 다 살아 있고 그대로 대면 중일 때만 이어지는 대면을 계산한다(강제 교체 등으로 바뀌었으면 HP 변화만 센다)
    const sameMatchup = sideOf(after, key).activeIndex === myIndex && sideOf(after, oppKey).activeIndex === oppIndex;
    const race = myAfter > 0 && oppAfter > 0 && sameMatchup ? currentRace(after, key, ctx.raceMoves) : undefined;
    return { weight, myAfter, oppAfter, race, partyModel: createPartyModel(after, key) };
  });
  // 버티기: 어느 상대 행동에서도 HP 1로 버틸 일이 없으면(이번 턴 안 쓰러짐) 쓸 이유가 없다
  const pointless = group === "endure" && !endured;
  return { group, successChance, outcomes, base, pointless };
}

/** 지금 교대로 내보낼 수 있는 슬롯(활성 아님 + 안 쓰러짐) */
function benchIndices(side: BattleSide): number[] {
  return side.party.map((_, i) => i).filter((i) => i !== side.activeIndex && !isFainted(side.party[i]));
}

function proteanTypes(me: BattleFighterState, move: Move): PokemonType[] | undefined {
  const ability = abilityOf(me);
  if (!ability?.changesUserTypeToMoveType || me.proteanActivatedSinceSwitchIn || !move.type) return undefined;
  return [move.type];
}

function classifySupport(move: Move, me: BattleFighterState): SupportKind {
  if (effectKindOf(move, me) === "curse") return "effect";
  if (move.healsFraction && move.healsTarget !== "opponent") return "heal";
  if (move.healsWeatherDependent || move.restSleep || isWish(move) || move.healsByStockpile) return "heal";
  // 배북처럼 랭크를 +n이 아니라 특정 값으로 "설정"(setTo)하는 것도 랭크업기다.
  if (move.statChanges?.some((s) => s.target === "self" && ((s.delta ?? 0) > 0 || (s.setTo ?? 0) > 0))) return "setup";
  if (effectKindOf(move)) return "effect";
  return "other";
}

/** 희망사항: 다음 턴 종료에 그 자리의 포켓몬이 시전자 최대 HP 절반을 회복 */
function isWish(move: Move): boolean {
  return !!move.inflictsVolatile?.some((v) => v.volatile === "wish");
}

/**
 * 회복 순이득: 회복한 HP − 회복에 쓴 턴(잠자기면 잠든 턴 포함) 동안 맞는 HP. 0 이하면 회복을 반복해도 제자리라
 * "회복 후 계속 공격한다"는 점수식의 가정이 다음 턴의 자신에 의해 깨진다(회복 루프) — decision-layer §4-1.
 * 맞는 양은 상대가 최선 공격기만 쓴다고 보는 보수적 값(사용 확률 모델은 변화기에 가중치를 나눠 피해를 낮게 본다).
 */
function healNetGain(current: number, healed: number, bestHitFraction: number, idleTurns: number): number {
  return healed - current - idleTurns * bestHitFraction;
}

/** st의 현재 대면(key 편 활성 vs 상대 활성)을 내 최선 공격기로 끝까지 이어갈 때의 c·d·p */
function currentRace(st: BattleState, key: FighterKey, moves: Move[]): RaceInputs {
  const oppKey = opponentKey(key);
  const me = st[key];
  const opponent = st[oppKey];
  const mySide = sideOf(st, key);
  const probe = evaluateOpponentThreat({ state: st, opponent, target: me, targetSide: mySide, opponentMovesSecond: false });
  const best = bestAttack({ state: st, attacker: me, defender: opponent, defenderSide: sideOf(st, oppKey), moves, attackerMovesSecond: false });
  const speed = best ? firstProbability(st, me, best.move, opponent, probe.bestMove) : { probability: 0 };
  const threat = evaluateOpponentThreat({ state: st, opponent, target: me, targetSide: mySide, opponentMovesSecond: speed.probability >= 0.5 });
  return {
    killTurns: withSelfHpChange(turnsFor(st, best?.estimate, me, opponent).expected, threat.selfHpRate, opponent),
    survivalTurns: withSelfHpChange(threat.hitsToBeKilled.expected, best?.estimate.selfHpRate, me),
    firstProbability: speed.probability,
  };
}

interface EffectContext {
  state: BattleState;
  key: FighterKey;
  move: Move;
  /** 대면을 이어갈 때 쓰는 내 기술(1회용 기술 제외) */
  myMoves: Move[];
  /** 이 변화기 자체의 선공 확률 — 벽이 이번 턴 상대 공격부터 막는지 */
  moveFirstProbability: number;
  /** 벽 이월 항용: 교체 후보들을 지금 상대 기준으로 평가한 값(필요할 때만 계산) */
  benchOptions: () => AiOption[];
}

/**
 * decision-layer §4-1 "적용 후 재평가": state를 복제해 변화기의 지속 효과만 적용하고, 같은 평가 함수로 대면을
 * 다시 계산한다. 실패하거나 아무 효과가 없으면 undefined(= 고르지 않음).
 */
function evaluateEffectMove(ctx: EffectContext): EffectEvaluation | undefined {
  const { state, key, move, myMoves } = ctx;
  const kind = effectKindOf(move, state[key]);
  if (!kind || effectMoveFails(state, key, move)) return undefined;
  const base = currentRace(state, key, myMoves);
  if (kind === "phaze") return evaluatePhaze(ctx, base);
  if (kind === "acupressure") return evaluateAcupressure(ctx, base);
  if (kind === "healingWish") return evaluateHealingWish(ctx, base);
  if (kind === "revive") return evaluateRevive(ctx, base);
  if (kind === "perishSong") return evaluatePerishSong(ctx, base);
  const clone = cloneBattleState(state);
  if (!applyEffectMove(clone, key, move)) return undefined;
  if (kind === "torment") return evaluateTorment(ctx, base, clone);
  if (kind === "memento") {
    // 먼저 맞아 쓰러지면(후공인데 이번 턴에 쓰러지는 대면) 랭크다운 없이 기절만
    const success = ctx.moveFirstProbability + (1 - ctx.moveFirstProbability) * (base.survivalTurns > 1 ? 1 : 0);
    const failed = cloneBattleState(state);
    failed[key].currentHp = 0;
    return {
      hit: base,
      base,
      hitChance: 1,
      carry: 0,
      kind,
      sacrifice: { success, afterModel: createPartyModel(clone, key), failModel: createPartyModel(failed, key) },
    };
  }

  const me = state[key];
  const opponent = state[opponentKey(key)];
  const hitChance =
    computeBattleHitChance({
      state,
      attacker: me,
      defender: opponent,
      move,
      attackerAbility: abilityOf(me),
      defenderAbility: resolveEffectiveDefenderAbility(abilityOf(me), abilityOf(opponent)),
      attackerItem: effectiveHeldItem(me),
      defenderItem: effectiveHeldItem(opponent),
      attackerMovesSecond: ctx.moveFirstProbability < 0.5,
    }) ?? 1;

  if (kind === "hazard") {
    // 파티 모드: 설치를 적용한 state로 상대 등장 비용·독압정 독을 계산하고, 끈적끈적네트(스피드 −1)만 고정 근사로 남긴다.
    const oppSide = sideOf(clone, opponentKey(key));
    oppSide.hazards = hazardsAfter(oppSide.hazards, move) ?? oppSide.hazards;
    return {
      hit: base,
      base,
      hitChance,
      carry: hazardCarry(state, key, move),
      kind,
      party: { model: createPartyModel(clone, key), turns: Infinity },
      // 끈적끈적네트도 대면표가 등장 시 스피드 −1을 반영한다(ver.1.8) — 이월 항 0
      partyCarry: 0,
    };
  }
  // 변신(Tier 2): 상대 기술을 복사하므로 변신 뒤 기술로 대면을 잇는다
  let after = currentRace(clone, key, kind === "transform" ? usableMoves(clone[key]) : myMoves);
  // 하품: 상대는 이번 턴·다음 턴에 행동한 뒤 잠든다 — 그 두 번 안에 나를 쓰러뜨리는 대면이면 잠듦은 의미 없다.
  if (kind === "yawn" && base.survivalTurns <= 2) after = { ...after, survivalTurns: base.survivalTurns };
  const duration = effectDuration(state, key, move);
  const partyModel = createPartyModel(clone, key);
  if (duration === undefined) {
    // 대타출동: 최대 HP 1/4을 쓰고 대면은 깎인 HP에서 시작(selfCost — 랭크업기의 HP 비용과 같은 처리)
    const selfCost = kind === "substitute" ? Math.floor(me.maxHp / 4) / me.maxHp : kind === "curse" ? Math.floor(me.maxHp / 2) / me.maxHp : undefined;
    // 아픔나누기: 두 포켓몬 HP가 바뀐 채로 대면을 시작한다
    const oppAfterFighter = clone[opponentKey(key)];
    const hpAfter =
      kind === "painSplit"
        ? { my: clone[key].currentHp / clone[key].maxHp, opp: oppAfterFighter.currentHp / oppAfterFighter.maxHp }
        : undefined;
    // 교체 봉쇄(로드맵 3)는 이어지는 대면에서만 가치가 생기므로 partyEffects와 무관하게 쓴다
    const always = kind === "trap" || kind === "octolock" || kind === "fairyLock" || undefined;
    return { hit: after, base, hitChance, carry: 0, kind, party: { model: partyModel, turns: Infinity, always }, partyCarry: 0, selfCost, hpAfter };
  }

  // 지속 턴이 있는 효과(벽·날씨·필드·트릭룸·도발·앙코르·사슬묶기): 이번 턴(내가 먼저 움직이면 이번 턴 상대
  // 행동부터) + 남은 턴 동안만 효과가 있다 — c·d는 그 구간만 효과 적용 속도, p는 그 구간 비율만큼 섞는다.
  // 파티 모드에서는 대면이 끝난 뒤 남은 턴도 이어지는 대면이 효과 대면표로 센다(벽 이월 항 불필요).
  const covered = duration - 1 + ctx.moveFirstProbability;
  const hit = blendRace(after, base, covered);
  const party: PartyEffect = { model: partyModel, turns: covered };
  if (kind !== "screen") return { hit, base, hitChance, carry: 0, kind, party, partyCarry: 0 };
  const survivalTurns = hit.survivalTurns;
  // 대면이 끝난 뒤 남는 벽 턴: 이기는 대면이면 지금 포켓몬이, 지는 대면이면 다음 포켓몬이 덜 맞는다.
  const opponentHits = base.killTurns + 1 - hit.firstProbability;
  const winning = opponentHits < survivalTurns;
  const leftover = Math.max(0, covered - (winning ? Math.max(0, opponentHits) : survivalTurns));
  const savedRatio =
    Number.isFinite(base.survivalTurns) && after.survivalTurns > 0 ? Math.max(0, 1 - base.survivalTurns / after.survivalTurns) : 0;
  const perHitLoss = (fraction: number, turns: number) => (turns > 0 && Number.isFinite(turns) ? Math.min(fraction, fraction / turns) : 0);
  const pool = winning
    ? [perHitLoss(me.currentHp / me.maxHp, base.survivalTurns)]
    : ctx.benchOptions().map((o) => perHitLoss(o.hpFraction, o.hitsToBeKilled.expected));
  const averageLoss = pool.length > 0 ? pool.reduce((a, b) => a + b, 0) / pool.length : 0;
  return { hit, base, hitChance, carry: leftover > 0 ? leftover * savedRatio * averageLoss : 0, kind, party, partyCarry: 0 };
}

/** 효과가 covered 턴 동안만 유지될 때의 대면 값(decision-layer §4-1 3단계를 c·d·p 전부로 일반화) */
/**
 * 잠꼬대 처치 턴: 남은 잠듦 턴 b 동안은 무작위 기술의 평균 피해율(변화기 0)로, 그 뒤는 깬 상태의 최선 처치 턴으로.
 * awakeKillTurns는 잠듦 턴을 포함한 기존 계산(turnsToKo가 앞에 b를 더함). 나갈 기술이 없으면 undefined(실패).
 */
function sleepTalkKillTurns(
  state: BattleState,
  key: FighterKey,
  move: Move,
  awakeKillTurns: number,
  attackerMovesSecond: boolean,
): { killTurns: number; bestTypeEffectiveness: number } | undefined {
  const me = state[key];
  const oppKey = opponentKey(key);
  const candidates = sleepTalkCandidates(me, move);
  if (candidates.length === 0) return undefined;
  let bestTypeEffectiveness = 0;
  const rates = candidates.map((m) => {
    if (m.category === "status" || isUsageBlocked(state, me, m, state[oppKey])) return 0; // 사용 조건 실패는 턴 낭비(8.3 D3-fix-109)
    const estimate = estimateMoveHits({ state, attacker: me, defender: state[oppKey], defenderSide: sideOf(state, oppKey), attackerMovesSecond }, m);
    if (!estimate || !Number.isFinite(estimate.rawHits) || estimate.rawHits <= 0) return 0;
    bestTypeEffectiveness = Math.max(bestTypeEffectiveness, estimate.typeEffectiveness);
    return 1 / estimate.rawHits;
  });
  const rate = rates.reduce((a, b) => a + b, 0) / rates.length;
  const asleep = blockedTurns(me);
  if (rate > 0 && asleep * rate >= 1) return { killTurns: Math.max(1, 1 / rate), bestTypeEffectiveness };
  const afterWaking = Number.isFinite(awakeKillTurns) ? Math.max(0, awakeKillTurns - asleep) : Infinity;
  return { killTurns: asleep + afterWaking * (1 - asleep * rate), bestTypeEffectiveness };
}

/**
 * 울부짖기·날려버리기(AI-A2): 상대 예비마다 "상대가 먼저 한 번 때린 뒤, 그 예비가 설치물을 밟고 나와 원래 상대는
 * 랭크 변화를 잃고 물러난" state를 만들어 대면을 다시 계산한다(무작위라 결정 레이어가 평균낸다). 이번 턴 안에 내가
 * 쓰러지는 대면이면(우선도 −6이라 상대가 먼저 움직임) 쓸 수 없다.
 */
function evaluatePhaze(ctx: EffectContext, base: RaceInputs): EffectEvaluation | undefined {
  const { state, key, myMoves } = ctx;
  const oppKey = opponentKey(key);
  const me = state[key];
  if (base.survivalTurns <= 1) return undefined;
  const hitLossHp = Number.isFinite(base.survivalTurns) ? Math.floor(me.currentHp / base.survivalTurns) : 0;
  const reserves = benchIndices(sideOf(state, oppKey));
  const branches: PhazeEvaluation["branches"] = reserves.map((j) => {
    const clone = cloneBattleState(state);
    const side = sideOf(clone, oppKey);
    const outgoing = side.party[side.activeIndex];
    outgoing.stages = { ...NEUTRAL_STAGES };
    outgoing.accuracyStages = { ...NEUTRAL_ACCURACY_STAGES };
    side.activeIndex = j;
    const incoming = side.party[j];
    clone[oppKey] = incoming;
    const entryHp = Math.min(incoming.currentHp, calcEntryHazardDamage(incoming.maxHp, incoming.types, abilityOf(incoming), side.hazards, isGrounded(clone, incoming)));
    incoming.currentHp -= entryHp;
    clone[key].currentHp = Math.max(1, clone[key].currentHp - hitLossHp);
    const fainted = incoming.currentHp <= 0;
    return {
      race: fainted ? base : currentRace(clone, key, myMoves),
      my: clone[key].currentHp / clone[key].maxHp,
      opp: incoming.currentHp / incoming.maxHp,
      entry: entryHp / incoming.maxHp,
      fainted,
      model: createPartyModel(clone, key),
    };
  });
  return {
    hit: base,
    base,
    hitChance: 1,
    carry: 0,
    kind: "phaze",
    phaze: { hitLoss: hitLossHp / me.maxHp, branches },
  };
}

/**
 * 경혈찌르기(트랙 M2): 올릴 수 있는 능력마다 +2를 적용한 대면을 다시 계산한다 — 무작위(균등)라 결정 레이어가 평균낸다.
 * 올린 랭크는 물러나기 전까지 남는다(랭크업기와 같은 처리).
 */
function evaluateAcupressure(ctx: EffectContext, base: RaceInputs): EffectEvaluation | undefined {
  const { state, key, move, myMoves } = ctx;
  const stats = acupressureOptions(state[key]);
  if (stats.length === 0) return undefined;
  const branches = stats.map((stat) => {
    const clone = cloneBattleState(state);
    applyAcupressure(clone[key], stat, abilityStageDelta(clone[key], move.raisesRandomStat!));
    return { weight: 1 / stats.length, hit: currentRace(clone, key, myMoves), party: { model: createPartyModel(clone, key), turns: Infinity } };
  });
  return { hit: branches[0].hit, base, hitChance: 1, carry: 0, kind: "acupressure", branches };
}

/**
 * 치유소원(트랙 M6): 자신은 기절하고 다음에 나오는 포켓몬이 HP·상태이상을 전부 회복 — 추억의선물과 같은 희생 평가.
 * 나올 포켓몬은 회복 이득이 가장 큰 대기 포켓몬으로 본다. 후공인데 이번 턴에 쓰러지면 소원 없이 기절만.
 */
function evaluateHealingWish(ctx: EffectContext, base: RaceInputs): EffectEvaluation | undefined {
  const { state, key } = ctx;
  const bench = benchIndices(sideOf(state, key));
  if (bench.length === 0) return undefined;
  const gain = (f: BattleFighterState) => 1 - f.currentHp / f.maxHp + (f.status.condition ? 0.25 : 0);
  const after = cloneBattleState(state);
  after[key].currentHp = 0;
  const side = sideOf(after, key);
  const target = bench.reduce((best, i) => (gain(side.party[i]) > gain(side.party[best]) ? i : best), bench[0]);
  side.party[target].currentHp = side.party[target].maxHp;
  side.party[target].status = { ...NO_STATUS_CONDITION };
  const failed = cloneBattleState(state);
  failed[key].currentHp = 0;
  const success = ctx.moveFirstProbability + (1 - ctx.moveFirstProbability) * (base.survivalTurns > 1 ? 1 : 0);
  return {
    hit: base,
    base,
    hitChance: 1,
    carry: 0,
    kind: "healingWish",
    sacrifice: { success, afterModel: createPartyModel(after, key), failModel: createPartyModel(failed, key) },
  };
}

/**
 * 회생의기도(Tier 2-B): 엔진과 같이 가장 앞 슬롯의 기절한 교대 포켓몬을 최대 HP 절반으로 되살린다. 이번 턴은 공격하지
 * 않으니 상대에게 한 대 맞고(대면이 끝나는 턴 수로 나눈 근사), 되살린 포켓몬 1마리가 늘어난 판세로 평가한다.
 */
function evaluateRevive(ctx: EffectContext, base: RaceInputs): EffectEvaluation | undefined {
  const { state, key } = ctx;
  const after = cloneBattleState(state);
  const side = sideOf(after, key);
  const target = side.party.find((f, i) => i !== side.activeIndex && isFainted(f));
  if (!target) return undefined;
  target.currentHp = Math.max(1, Math.floor(target.maxHp / 2));
  const me = after[key];
  const hitLoss = Number.isFinite(base.survivalTurns) ? Math.min(me.currentHp, Math.floor(me.currentHp / base.survivalTurns)) : 0;
  me.currentHp -= hitLoss;
  return {
    hit: base,
    base,
    hitChance: 1,
    carry: 0,
    kind: "revive",
    partyShift: { hpDelta: target.currentHp / target.maxHp - hitLoss / me.maxHp, extraCount: 1, afterModel: createPartyModel(after, key) },
  };
}

/**
 * 멸망의노래(Tier 2-B → 로드맵 3): 장에 있는 양쪽(방음 제외)에 멸망 카운트 3을 건 state로 이어지는 대면을 계산한다 —
 * 카운트가 끝나는 턴까지 대면이 이어지면, 교체할 수 있는 쪽은 물러나고 못 하는 쪽(교체 봉쇄·대기 없음)은 쓰러진다.
 * 상대는 그 전에 교체로 피할 수도 있다(상대 자발적 교체). 대면이 3턴 안에 끝나면 노래가 의미 없어 고르지 않는다.
 */
function evaluatePerishSong(ctx: EffectContext, base: RaceInputs): EffectEvaluation | undefined {
  const { state, key } = ctx;
  if (Math.min(base.killTurns, base.survivalTurns) <= 3) return undefined;
  const after = cloneBattleState(state);
  const oppKey = opponentKey(key);
  if (!abilityOf(after[key])?.blocksSound) after[key].perishCount = 3;
  if (!abilityOf(after[oppKey])?.blocksSound && after[oppKey].chargingMoveId === undefined) after[oppKey].perishCount = 3;
  return {
    hit: base,
    base,
    hitChance: 1,
    carry: 0,
    kind: "perishSong",
    party: { model: createPartyModel(after, key), turns: Infinity, always: true },
    partyCarry: 0,
  };
}

/**
 * 트집(트랙 M2): 상대는 같은 기술을 연속으로 못 써 최선 공격기를 한 턴 걸러 쓰게 된다 — 최선 공격기를 막은 대면을
 * 대면 길이의 절반만큼 섞는다(교대로 쓰는 근사). 아직 기술을 안 쓴 상대도 최선 공격기부터 쓴다고 보고 그 기술을 막는다.
 */
function evaluateTorment(ctx: EffectContext, base: RaceInputs, clone: BattleState): EffectEvaluation {
  const { state, key, myMoves } = ctx;
  const oppKey = opponentKey(key);
  // 최선 공격기는 트집을 걸기 전 state 기준(건 뒤엔 직전 기술이 이미 빠진다)
  const probe = evaluateOpponentThreat({ state, opponent: state[oppKey], target: state[key], targetSide: sideOf(state, key), opponentMovesSecond: false });
  if (probe.bestMove) clone[oppKey].lastMoveId = probe.bestMove.id;
  const after = currentRace(clone, key, myMoves);
  const raceLength = Math.min(base.killTurns, base.survivalTurns);
  const covered = Number.isFinite(raceLength) ? raceLength / 2 : Infinity;
  return {
    hit: blendRace(after, base, covered),
    base,
    hitChance: 1,
    carry: 0,
    kind: "torment",
    party: { model: createPartyModel(clone, key), turns: covered },
    partyCarry: 0,
  };
}

/** 난동(역린류) 평균 지속 턴(2·3턴 각 50%)이자 끝난 뒤 혼란 평균 턴(1~4턴) — 둘 다 2.5 */
const RAMPAGE_AVERAGE_TURNS = 2.5;

function blendRace(after: RaceInputs, base: RaceInputs, covered: number): RaceInputs {
  const raceLength = Math.min(after.killTurns, after.survivalTurns);
  const share = raceLength <= covered ? 1 : covered / raceLength;
  return {
    killTurns: blendTurns(after.killTurns, base.killTurns, covered),
    survivalTurns: blendTurns(after.survivalTurns, base.survivalTurns, covered),
    firstProbability: share * after.firstProbability + (1 - share) * base.firstProbability,
  };
}

/**
 * 공통 평가 엔진: key 편의 이번 턴 옵션(기술 최대 4 + 교체 후보)을 전부 같은 항목(a~e)으로 평가한다.
 * 메가진화가 가능하면 기술 옵션은 메가진화한 상태로 평가하고 mega: true로 표시한다(교체 옵션은 메가 없음).
 */
/**
 * 매 턴 쌓이는 랭크(ver.1.8 한계점 정리 ②): 가속(스피드 +1)·문어굳히기(방어·특방 −1)·물엿범벅(스피드 −1, 남은 턴까지)은
 * 턴이 지날수록 대면이 바뀐다. 지금 대면 길이를 어림해 중간 시점까지 쌓인 랭크(대면 길이 T → (T−1)/2 내림, 최대 3)를 두
 * 활성 포켓몬에 미리 얹은 state로 평가한다(엔진과 같이 클리어바디류·심술꾸러기 존중). 턴 종료 효과 토글에 묶는다.
 */
function projectAccumulatingStages(state: BattleState, key: FighterKey): { state: BattleState; steps: number } {
  const accumulates = (f: BattleFighterState) =>
    !!abilityOf(f)?.boostsSpeedEachTurnEnd || hasVolatile(f.volatile, "octolock") || hasVolatile(f.volatile, "syrupCoat");
  if (!isEndOfTurnAware() || (!accumulates(state.a) && !accumulates(state.b))) return { state, steps: 0 };
  const race = currentRace(state, key, usableMoves(state[key]).filter((m) => !isOneShotMove(m)));
  const length = Math.min(race.killTurns, race.survivalTurns);
  const steps = Number.isFinite(length) ? Math.min(3, Math.max(0, Math.floor((length - 1) / 2))) : 3;
  if (steps === 0) return { state, steps };
  const projected = cloneBattleState(state);
  for (const f of [projected.a, projected.b]) {
    const ability = abilityOf(f);
    if (ability?.boostsSpeedEachTurnEnd) f.stages = applyStageDelta(f.stages, "spe", abilityStageDelta(f, steps));
    const blocked = statDropBlockStatsOf(f, ability);
    if (hasVolatile(f.volatile, "octolock")) {
      for (const stat of ["def", "spd"] as const) {
        if (!blocked?.includes(stat)) f.stages = applyStageDelta(f.stages, stat, abilityStageDelta(f, -steps));
      }
    }
    if (hasVolatile(f.volatile, "syrupCoat") && !blocked?.includes("spe")) {
      const left = f.volatile.active.syrupCoat!.turnsRemaining ?? steps;
      f.stages = applyStageDelta(f.stages, "spe", abilityStageDelta(f, -Math.min(steps, left)));
    }
  }
  return { state: projected, steps };
}

export function evaluateOptions(rawState: BattleState, key: FighterKey, options: EvaluateOptions = {}): AiOption[] {
  const { state, steps } = projectAccumulatingStages(rawState, key);
  return withAccumulationSteps(steps, () => evaluateOptionsOn(state, key, options));
}

/** buildMoveOption이(가) 바깥 함수(evaluateOptionsOn)에서 캡처하던 값 */
interface MoveOptionEnv {
  state: BattleState;
  key: FighterKey;
  oppKey: FighterKey;
  mega: boolean;
  moveState: BattleState;
  me: BattleFighterState;
  opponent: BattleFighterState;
  myMoveSide: BattleSide;
  oppMoveSide: BattleSide;
  myMoves: Move[];
  raceMoves: Move[];
  baseThreat: OpponentThreat;
  myBest: AttackPick | undefined;
  bench: number[];
  benchOptions: () => AiOption[];
}

  // speedMove: 흉내쟁이(트랙 M2)처럼 다른 기술로 나가도 행동 순서는 원래 고른 기술(speedMove)의 우선도로 정해진다
  /** buildMoveOptionFor의 단계 사이에서 공유되는 값 — 한 단계 안에서만 쓰는 변수는 각 단계 함수의 지역 변수다 */
interface MoveOptionCtx {
  env: MoveOptionEnv;
  move: Move;
  speed: { probability: number; order: SpeedOrder; };
  iMoveSecond: boolean;
  threat: OpponentThreat;
  estimate: MoveHitEstimate | null;
  option: AiOption;
}

/** 1회용(첫 턴 전용) 기술과 난동 — 이어지는 대면을 나머지 기술/혼란 기준으로 잡는다 */
function applyOneShotAndRampage(c: MoveOptionCtx) {

    // 1회용(첫 턴 전용) 기술: 이번 턴 한 번 맞히고, 그 뒤는 나머지 기술 중 최선으로 대면을 이어간다.
    if (isOneShotMove(c.move) && c.estimate && Number.isFinite(c.estimate.rawHits) && c.estimate.rawHits > 1) {
      const opponentHpAfter = Math.max(1, Math.round(c.env.opponent.currentHp * (1 - 1 / c.estimate.rawHits)));
      const follow = (hp?: number) =>
        turnsFor(
          c.env.moveState,
          bestAttack({ state: c.env.moveState, attacker: c.env.me, defender: c.env.opponent, defenderSide: c.env.oppMoveSide, moves: c.env.raceMoves, attackerMovesSecond: c.iMoveSecond, defenderHp: hp })?.estimate,
          c.env.me,
          c.env.opponent,
          hp,
        ).expected;
      const acc = c.estimate.accuracy;
      // 가중치 0인 항은 빼야 0 × ∞ = NaN이 안 생긴다(나머지 공격기가 없으면 후속 처치 턴이 ∞).
      const afterHit = acc > 0 ? acc * follow(opponentHpAfter) : 0;
      const afterMiss = acc < 1 ? (1 - acc) * follow() : 0;
      c.option.hitsToKill = { ...c.option.hitsToKill, expected: 1 + afterHit + afterMiss };
    }

    // 난동(ver.1.9): 역린류를 새로 쓰면 평균 2.5턴(2·3턴 각 50%) 이어 쓰고 끝나면 혼란 — 그 뒤로도 대면이 이어지면 혼란(행동의 1/3
    // 자해, 평균 2.5턴) 상태로 본다. 이어 쓰는 동안 교체할 수 없는 비용은 이 대면을 끝까지 싸우는 계산이라 따로 넣지 않는다.
    if (
      c.move.rampage === "confuse" &&
      !c.env.me.volatile.active.rampage &&
      !hasVolatile(c.env.me.volatile, "confusion") &&
      !abilityOf(c.env.me)?.immuneToConfusion &&
      c.option.hitsToKill.expected > RAMPAGE_AVERAGE_TURNS
    ) {
      const confused = cloneBattleState(c.env.moveState);
      confused[c.env.key].volatile = {
        active: { ...confused[c.env.key].volatile.active, confusion: { turnsRemaining: RAMPAGE_AVERAGE_TURNS } },
      };
      const after = currentRace(confused, c.env.key, c.env.raceMoves);
      const blended = blendRace(
        { killTurns: c.option.hitsToKill.expected, survivalTurns: c.option.hitsToBeKilled.expected, firstProbability: c.option.firstProbability },
        after,
        RAMPAGE_AVERAGE_TURNS,
      );
      c.option.hitsToKill = { ...c.option.hitsToKill, expected: blended.killTurns };
      c.option.hitsToBeKilled = { ...c.option.hitsToBeKilled, expected: blended.survivalTurns };
    }
}

/** 목숨걸기·자폭류: 주고 기절하는 기술을 그 state에서 이어지는 판세로 평가 */
function evaluateSacrificeAttack(c: MoveOptionCtx) {

    // 목숨걸기·자폭류(트랙 M5): 주고 기절 — 추억의선물처럼 "그 state에서 이어지는 판세"로 평가(파티 모드 전용).
    // 목숨걸기는 내 HP만큼, 자폭류(대폭발·자폭·미스트버스트)는 한 번 맞혔을 때의 평균 데미지만큼. 후공인데 이번 턴에
    // 쓰러지면 데미지 없이 기절만 한다(자폭류는 빗나가도 기절).
    const sacrificeAttack = c.move.damageEqualsUserHp || (c.move.selfFaints && c.move.category !== "status");
    if (sacrificeAttack) {
      const bestKillTurns = turnsFor(c.env.moveState, c.env.myBest?.estimate, c.env.me, c.env.opponent).expected;
      if (!c.estimate || c.estimate.typeEffectiveness === 0 || c.estimate.accuracy <= 0) {
        c.option.support = { kind: "other", before: 0, after: 0, bestKillTurns };
        return { value: c.option };
      }
      const dealt = c.move.damageEqualsUserHp
        ? c.env.me.currentHp
        : Math.round((c.estimate.damageFraction / Math.max(c.estimate.accuracy, 1e-9)) * c.env.opponent.maxHp);
      const after = cloneBattleState(c.env.moveState);
      after[c.env.oppKey].currentHp = Math.max(0, after[c.env.oppKey].currentHp - dealt);
      after[c.env.key].currentHp = 0;
      const failed = cloneBattleState(c.env.moveState);
      failed[c.env.key].currentHp = 0;
      const survivesTurn = c.threat.hitsToBeKilled.expected > 1;
      const success = c.estimate.accuracy * (c.speed.probability + (1 - c.speed.probability) * (survivesTurn ? 1 : 0));
      const race: RaceInputs = { killTurns: c.option.hitsToKill.expected, survivalTurns: c.option.hitsToBeKilled.expected, firstProbability: c.speed.probability };
      c.option.support = {
        kind: "effect",
        before: 0,
        after: 0,
        bestKillTurns,
        extended: true,
        effect: {
          hit: race,
          base: race,
          hitChance: 1,
          carry: 0,
          kind: c.move.damageEqualsUserHp ? "finalGambit" : "selfDestruct",
          sacrifice: { success, afterModel: createPartyModel(after, c.env.key), failModel: createPartyModel(failed, c.env.key) },
        },
      };
      return { value: c.option };
    }
}

/** 그림자꿰매기(상대 교체 봉쇄)·유턴류·잠꼬대 */
function applyTrapPivotAndTalk(c: MoveOptionCtx) {

    // 그림자꿰매기(ver.1.9 6-3): 맞히면 상대 교체 봉쇄 — 이어지는 대면을 상대가 갇힌 state의 대면표로 본다(한 방에 쓰러뜨리면 무의미)
    if (
      trapModelAware &&
      c.estimate &&
      c.estimate.accuracy > 0 &&
      c.estimate.rawHits > 1 &&
      c.move.inflictsVolatile?.some((v) => v.volatile === "meanLook" && v.target === "opponent" && v.chance === undefined) &&
      !isTrappedFromSwitching(c.env.opponent, c.env.moveState) &&
      !c.env.opponent.types.includes("고스트")
    ) {
      const trapped = cloneBattleState(c.env.moveState);
      trapped[c.env.oppKey].volatile = inflictVolatile(trapped[c.env.oppKey].volatile, "meanLook");
      c.option.trapPartyModel = createPartyModel(trapped, c.env.key);
    }

    // 유턴류: 맞히면(상대 기절 여부 무관) 교대할 포켓몬이 있는 한 엔진이 교체를 강제한다. 한 방에 쓰러뜨리면
    // 다음 상대를 모르므로 일반 공격기로만 평가한다.
    if (c.move.selfSwitchAfterDamage && c.estimate && c.estimate.rawHits > 1 && Number.isFinite(c.estimate.rawHits) && c.env.bench.length > 0) {
      const hitRate = 1 / c.estimate.rawHits;
      const opponentHpAfter = Math.max(1, Math.round(c.env.opponent.currentHp * (1 - hitRate)));
      const d = c.threat.hitsToBeKilled.expected;
      c.option.pivot = {
        hitRate,
        activeHitLoss: (c.env.me.currentHp / c.env.me.maxHp) * Math.min(1, d > 0 ? 1 / d : 1),
        candidates: c.env.bench.map((index) => evaluateSwitchCandidate(c.env.state, c.env.key, index, opponentHpAfter)),
      };
    }

    // 잠꼬대(AI-A2): 잠든 동안(사용 조건은 selectableMoves가 이미 거름) 배운 다른 기술 중 무작위 하나가 나간다 —
    // 잠든 턴 동안은 그 기대 피해로, 깬 뒤에는 최선 공격기로 대면을 이어간다.
    if (c.move.callsRandomLearnedMove) {
      const sleepTalk = sleepTalkKillTurns(c.env.moveState, c.env.key, c.move, turnsFor(c.env.moveState, c.env.myBest?.estimate, c.env.me, c.env.opponent).expected, c.iMoveSecond);
      if (sleepTalk) {
        c.option.hitsToKill = { expected: sleepTalk.killTurns, worstCase: { count: 3, certainty: "random", probability: 0 } };
        c.option.typeMatchup = { ...c.option.typeMatchup, offensive: sleepTalk.bestTypeEffectiveness };
        c.option.accuracy = 1;
      } else {
        c.option.support = { kind: "other", before: 0, after: 0, bestKillTurns: turnsFor(c.env.moveState, c.env.myBest?.estimate, c.env.me, c.env.opponent).expected };
      }
      return { value: c.option };
    }
}

/** 변화기: 방어류·랭크업·회복·효과 기술의 지원 가치 */
function evaluateStatusSupport(c: MoveOptionCtx) {

    if (c.move.category === "status") {
      const idle = targetAttackOnlyWeight(c.threat);
      if (idle > 0) c.option.opponentIdleChance = idle;
      const kind = classifySupport(c.move, c.env.me);
      const bestKillTurns = turnsFor(c.env.moveState, c.env.myBest?.estimate, c.env.me, c.env.opponent).expected;
      if (protectGroupOf(c.move)) {
        c.option.support = {
          kind: "protect",
          before: 0,
          after: 0,
          bestKillTurns,
          protect: evaluateProtectMove({ state: c.env.state, moveState: c.env.moveState, key: c.env.key, move: c.move, mega: c.option.mega, raceMoves: c.env.raceMoves, threat: c.threat }),
          extended: true,
        };
      } else if (kind === "heal" && c.move.restSleep && !restFails(c.env.state, c.env.key)) {
        // 잠자기: HP·상태이상 완전 회복 + 2턴 잠듦 — 잠든 상태로 대면을 다시 평가한다(잠든 턴은 turnsToKo가 더함).
        const rested = cloneBattleState(c.env.moveState);
        rested[c.env.key].currentHp = c.env.me.maxHp;
        rested[c.env.key].status = inflictRestSleep();
        const race = currentRace(rested, c.env.key, c.env.raceMoves);
        c.option.support = {
          kind,
          before: c.threat.hitsToBeKilled.expected,
          after: race.survivalTurns,
          bestKillTurns: race.killTurns,
          healedHpFraction: 1,
          healNetGain: healNetGain(
            c.env.me.currentHp / c.env.me.maxHp,
            1,
            evaluateOpponentThreat({ state: rested, opponent: c.env.opponent, target: rested[c.env.key], targetSide: sideOf(rested, c.env.key), opponentMovesSecond: !c.iMoveSecond }).bestHitFraction,
            1 + blockedTurns(rested[c.env.key]),
          ),
          extended: true,
        };
      } else if (kind === "heal") {
        const healWeather = abilityOf(c.env.me)?.treatsOwnWeatherAsSun ? "쾌청" : activeWeather(c.env.moveState);
        const healAmount = c.move.healsWeatherDependent ? weatherHealAmount(c.env.me.maxHp, healWeather) : moveHealAmount(c.env.me.maxHp, c.move.healsFraction ?? 0);
        let healedHp = Math.min(c.env.me.maxHp, c.env.me.currentHp + healAmount);
        // 희망사항(AI-A1): 회복은 다음 턴 종료 — 그 사이 한 번 더 맞은 뒤 최대 HP 절반을 받는다. 이미 예약돼 있으면
        // 실패(엔진 mirroredEffects), 받기 전에 쓰러지면(이번 턴 + 다음 턴에 쓰러짐) 회복 없음 → 순이득 ≤ 0.
        let wishFails = false;
        // 꿀꺽(트랙 M1): 비축 1/2/3 → 1/4·1/2·전부. 비축이 없으면 실패(비축 랭크를 되돌리는 손해는 아직 안 셈)
        if (c.move.healsByStockpile) {
          const spent = c.env.me.stockpileCount ?? 0;
          healedHp = Math.min(c.env.me.maxHp, c.env.me.currentHp + (spent > 0 ? swallowHealAmount(c.env.me.maxHp, spent) : 0));
          wishFails = spent === 0;
        }
        if (isWish(c.move)) {
          const perTurnLoss = c.threat.hitsToBeKilled.expected > 0 ? c.env.me.currentHp / c.threat.hitsToBeKilled.expected : c.env.me.currentHp;
          const hpBeforeHeal = c.env.me.currentHp - perTurnLoss;
          wishFails = !!c.env.myMoveSide.wish || c.env.me.currentHp - 2 * perTurnLoss <= 0;
          healedHp = Math.max(0, Math.min(c.env.me.maxHp, hpBeforeHeal + Math.floor(c.env.me.maxHp / 2)));
        }
        const after = evaluateOpponentThreat({ state: c.env.moveState, opponent: c.env.opponent, target: c.env.me, targetSide: c.env.myMoveSide, opponentMovesSecond: !c.iMoveSecond, targetHp: healedHp });
        c.option.support = {
          kind,
          before: c.threat.hitsToBeKilled.expected,
          after: after.hitsToBeKilled.expected,
          bestKillTurns,
          healedHpFraction: healedHp / c.env.me.maxHp,
          healNetGain: wishFails ? -1 : healNetGain(c.env.me.currentHp / c.env.me.maxHp, healedHp / c.env.me.maxHp, after.bestHitFraction, 1),
          extended: c.move.healsWeatherDependent || isWish(c.move) || c.move.healsByStockpile || undefined,
        };
      } else if (kind === "effect") {
        const effect = evaluateEffectMove({
          state: c.env.moveState,
          key: c.env.key,
          move: c.move,
          myMoves: c.env.raceMoves,
          moveFirstProbability: c.speed.probability,
          benchOptions: () => c.env.benchOptions(),
        });
        c.option.support = { kind: effect ? "effect" : "other", before: 0, after: 0, bestKillTurns, effect, extended: true };
      } else if (c.move.shedTail && c.env.bench.length > 0) {
        // 꼬리자르기(Tier 2-C): 최대 HP 1/2로 대타를 세워 후보에게 넘기는 교체. 후보는 대타를 가진 채로 평가한다.
        // 이미 대타가 있거나 HP가 절반 이하면 실패하고, 후공이면 먼저 맞아 HP가 절반 이하로 떨어져도 실패한다.
        const cost = Math.floor(c.env.me.maxHp / 2);
        const d = c.threat.hitsToBeKilled.expected;
        const activeHitLoss = (c.env.me.currentHp / c.env.me.maxHp) * Math.min(1, d > 0 ? 1 / d : 1);
        if (c.env.me.substituteHp === undefined && c.env.me.currentHp > cost) {
          const passed = cloneBattleState(c.env.state);
          passed[c.env.key].currentHp -= cost;
          const side = sideOf(passed, c.env.key);
          const secondOk = c.env.me.currentHp - activeHitLoss * c.env.me.maxHp > cost;
          c.option.pivot = {
            hitRate: 0,
            hitChance: c.speed.probability + (1 - c.speed.probability) * (secondOk ? 1 : 0),
            activeHitLoss,
            selfCost: cost / c.env.me.maxHp,
            tier2: true,
            candidates: c.env.bench.map((index) => {
              side.party[index].substituteHp = cost;
              const candidate = evaluateSwitchCandidate(passed, c.env.key, index);
              side.party[index].substituteHp = undefined;
              return candidate;
            }),
          };
        }
        c.option.support = { kind: "other", before: 0, after: 0, bestKillTurns, extended: true };
      } else if (c.move.setsWeather && c.move.selfSwitchAfterUse && c.env.bench.length > 0) {
        // 썰렁개그(Tier 2-C): 눈을 내리게 한 뒤 교체 — 후보는 눈이 내리는 state로 평가한다(이미 눈이어도 교체는 한다).
        const snowed = cloneBattleState(c.env.state);
        if (snowed.weather !== c.move.setsWeather) {
          const item = effectiveHeldItem(c.env.me);
          snowed.weather = c.move.setsWeather;
          snowed.weatherTurnsRemaining = WEATHER_DURATION + (item?.weatherDurationBonus?.weather === c.move.setsWeather ? item.weatherDurationBonus.bonus : 0);
        }
        const d = c.threat.hitsToBeKilled.expected;
        c.option.pivot = {
          hitRate: 0,
          hitChance: 1,
          activeHitLoss: (c.env.me.currentHp / c.env.me.maxHp) * Math.min(1, d > 0 ? 1 / d : 1),
          tier2: true,
          candidates: c.env.bench.map((index) => evaluateSwitchCandidate(snowed, c.env.key, index)),
        };
        c.option.support = { kind: "other", before: 0, after: 0, bestKillTurns, extended: true };
      } else if (isBatonPass(c.move) && c.env.bench.length > 0) {
        // 배턴터치: 유턴류와 같은 "교체" 평가 — 데미지는 0, 후보는 내 랭크 변화를 이어받은 상태로 평가한다.
        const d = c.threat.hitsToBeKilled.expected;
        c.option.pivot = {
          hitRate: 0,
          hitChance: 1,
          activeHitLoss: (c.env.me.currentHp / c.env.me.maxHp) * Math.min(1, d > 0 ? 1 / d : 1),
          candidates: batonCandidates(c.env.state, c.env.key, c.env.bench, c.env.state[c.env.key]),
        };
        c.option.support = { kind: "other", before: 0, after: 0, bestKillTurns, extended: true };
      } else if (kind === "setup") {
        const boosted = applyMoveStatChanges(c.env.me.stages, abilityStageMove(c.move, c.env.me), "self", { userTypes: c.env.me.types });
        const after = bestAttack({
          state: c.env.moveState,
          attacker: c.env.me,
          defender: c.env.opponent,
          defenderSide: c.env.oppMoveSide,
          moves: c.env.raceMoves,
          attackerMovesSecond: c.iMoveSecond,
          stagesOverride: boosted,
        });
        const setup = evaluateSetupMove({
          state: c.env.moveState,
          key: c.env.key,
          move: c.move,
          raceMoves: c.env.raceMoves,
          batonBench: c.env.myMoves.some(isBatonPass) ? c.env.bench : [],
        });
        c.option.support = {
          kind,
          before: bestKillTurns,
          after: turnsFor(c.env.moveState, after?.estimate, c.env.me, c.env.opponent).expected,
          bestKillTurns,
          effect: setup.effect,
          batonFollowUp: setup.batonFollowUp,
          setupFailed: setup.failed,
        };
      } else {
        c.option.support = { kind, before: 0, after: 0, bestKillTurns };
      }
    }
}

/** 옵션을 돌려준다 */
function collectResult(c: MoveOptionCtx) {
    return c.option;
}

/**
 * 맞으면 상대에게 회복봉인·소리 봉인을 거는 공격기(사이코노이즈·지옥찌르기, 8.3 A3)의 가치 — 맞은 뒤 그 휘발성이 걸린 복제 state를 만든다.
 * 그 state에서 처치 턴(상대의 회복 의존이 사라짐)과 상대 위협(소리 기술이 빠짐)을 다시 세면 새 평가 함수 없이 기존 isUsageBlocked·환경 모델이
 * 효과를 읽는다(랭크업기 evaluateSetupMove와 같은 구조). 이미 걸려 있으면 undefined(가치 0).
 * ponytail: 지속 2턴을 그대로 쓰는 단순 재평가 — 상대가 해제 후 회복을 되찾는 지연 효과는 반영하지 않음. 측정에서 과대평가가 보이면 지속 턴만큼만 섞는다.
 */
function restrictedAfterHit(c: MoveOptionCtx): { state: BattleState; me: BattleFighterState; opponent: BattleFighterState } | undefined {
  const kinds = (c.move.inflictsVolatile ?? []).filter(
    (v) => v.target === "opponent" && (v.volatile === "healBlock" || v.volatile === "throatChop") && v.chance === undefined && !hasVolatile(c.env.opponent.volatile, v.volatile),
  );
  if (kinds.length === 0) return undefined;
  const clone = cloneBattleState(c.env.moveState);
  const opponent = clone[c.env.oppKey];
  for (const v of kinds) opponent.volatile = inflictVolatile(opponent.volatile, v.volatile);
  return { state: clone, me: clone[c.env.key], opponent };
}

function buildMoveOptionFor(env: MoveOptionEnv, move: Move, speedMove: Move): AiOption {
  const c = {} as MoveOptionCtx;
  c.env = env;
  c.move = move;

    c.speed = firstProbability(c.env.moveState, c.env.me, speedMove, c.env.opponent, c.env.baseThreat.bestMove);
    c.iMoveSecond = c.speed.probability < 0.5;
    const myTypes = proteanTypes(c.env.me, c.move);
    c.threat = evaluateOpponentThreat({
      state: c.env.moveState,
      opponent: c.env.opponent,
      target: c.env.me,
      targetSide: c.env.myMoveSide,
      opponentMovesSecond: !c.iMoveSecond,
      targetTypes: myTypes,
    });
    c.estimate = estimateMoveHits(
      { state: c.env.moveState, attacker: c.env.me, defender: c.env.opponent, defenderSide: c.env.oppMoveSide, attackerMovesSecond: c.iMoveSecond, attackerTypes: myTypes },
      c.move,
    );

    c.option = {
      optionType: "move",
      move: c.move,
      mega: c.env.mega || undefined,
      typeMatchup: { offensive: c.estimate?.typeEffectiveness ?? 0, defensive: c.threat.defensiveMatchup },
      speedOrder: c.speed.order,
      firstProbability: c.speed.probability,
      hitsToKill: selfAdjusted(turnsFor(c.env.moveState, c.estimate ?? undefined, c.env.me, c.env.opponent), c.threat.selfHpRate, c.env.opponent),
      hitsToBeKilled: selfAdjusted(c.threat.hitsToBeKilled, c.estimate?.selfHpRate, c.env.me),
      entryCost: 0,
      maxHp: c.env.me.maxHp,
      hpFraction: c.env.me.currentHp / c.env.me.maxHp,
      opponentHpFraction: c.env.opponent.currentHp / c.env.opponent.maxHp,
      riskFlag: c.threat.riskFlag,
      accuracy: c.estimate?.accuracy ?? 0,
    };
  const restricted = restrictedAfterHit(c);
  if (restricted) {
    const mySide = c.env.key === "a" ? restricted.state.sideA : restricted.state.sideB;
    const threat = evaluateOpponentThreat({ state: restricted.state, opponent: restricted.opponent, target: restricted.me, targetSide: mySide, opponentMovesSecond: !c.iMoveSecond, targetTypes: myTypes });
    c.option.hitsToKill = selfAdjusted(turnsFor(restricted.state, c.estimate ?? undefined, restricted.me, restricted.opponent), threat.selfHpRate, restricted.opponent);
    c.option.hitsToBeKilled = selfAdjusted(threat.hitsToBeKilled, c.estimate?.selfHpRate, restricted.me);
  }
  applyOneShotAndRampage(c);
  {
    const r = evaluateSacrificeAttack(c);
    if (r) return r.value;
  }
  {
    const r = applyTrapPivotAndTalk(c);
    if (r) return r.value;
  }
  evaluateStatusSupport(c);
  return collectResult(c);
}

function evaluateOptionsOn(state: BattleState, key: FighterKey, options: EvaluateOptions): AiOption[] {
  const oppKey = opponentKey(key);
  const mySide = sideOf(state, key);
  const result: AiOption[] = [];

  // ── 기술 옵션 ──
  const mega = canMegaEvolve(state, key);
  const moveState = mega ? cloneBattleState(state) : state;
  if (mega) applyMegaEvolution(moveState, key, []);
  const me = moveState[key];
  const opponent = moveState[oppKey];
  const myMoveSide = sideOf(moveState, key);
  const oppMoveSide = sideOf(moveState, oppKey);
  const myMoves = selectableMoves(moveState, me, opponent, options.legalMoveIds);
  // 대면을 끝까지 이어가는 계산(c)에 쓰는 기술 — 1회용(첫 턴 전용) 기술은 반복해서 쓸 수 없으니 뺀다.
  const raceMoves = myMoves.filter((m) => !isOneShotMove(m));

  const baseThreat = evaluateOpponentThreat({ state: moveState, opponent, target: me, targetSide: myMoveSide, opponentMovesSecond: false });
  const myBest = bestAttack({ state: moveState, attacker: me, defender: opponent, defenderSide: oppMoveSide, moves: raceMoves, attackerMovesSecond: false });
  const bench = benchIndices(mySide);
  let benchCache: AiOption[] | undefined;
  const benchOptions = () => (benchCache ??= bench.map((index) => evaluateSwitchCandidate(state, key, index)));
  const buildMoveOptionEnv: MoveOptionEnv = { state, key, oppKey, mega, moveState, me, opponent, myMoveSide, oppMoveSide, myMoves, raceMoves, baseThreat, myBest, bench, benchOptions };
  const buildMoveOption = (move: Move, speedMove: Move = move): AiOption => buildMoveOptionFor(buildMoveOptionEnv, move, speedMove);


  /**
   * 흉내쟁이(트랙 M2): 선공이면 배틀에서 직전에 나온 기술, 후공이면 이번 턴 상대가 낼 기술(사용 확률 모델)을
   * 따라 쓴다 — 갈래마다 그 기술을 내 기술로 쓴 옵션을 만들고 결정 레이어가 가중 평균한다. 따라 쓸 수 없으면 한 턴 날림.
   */
  const buildCopycatOption = (move: Move): AiOption => {
    const option = buildMoveOption(move);
    const p = option.firstProbability;
    const branch = (copied: Move | undefined, weight: number) => ({
      weight,
      option: copied && isCopyableMove(copied) && !isUsageBlocked(moveState, me, copied, opponent) ? buildMoveOption(copied, move) : undefined,
    });
    const last = moveState.lastMoveUsedId ? getMove(moveState.lastMoveUsedId) : undefined;
    const threat = evaluateOpponentThreat({ state: moveState, opponent, target: me, targetSide: myMoveSide, opponentMovesSecond: p >= 0.5 });
    const total = threat.moveWeights.reduce((a, w) => a + w.weight, 0);
    const branches = [
      ...(p > 0 ? [branch(last, p)] : []),
      ...(p < 1 && total > 0 ? threat.moveWeights.map((w) => branch(w.move, ((1 - p) * w.weight) / total)) : []),
    ];
    option.copycat = { branches };
    return option;
  };

  for (const move of myMoves) result.push(move.callsLastMoveInBattle ? buildCopycatOption(move) : buildMoveOption(move));

  // ── 교체 옵션 ── (교체 턴에는 메가진화 없음 → 원래 state 기준)
  // 난동(ver.1.9) 중에는 교체할 수 없다
  if (!isTrappedFromSwitching(state[key], state) && !state[key].volatile.active.rampage) {
    // 상대는 지금 나와 있는 내 포켓몬을 보고 기술을 고른다 — 기습류를 고르면 교체해 들어온 포켓몬에겐 실패(공격 안 함)
    const idle = targetAttackOnlyWeight(baseThreat);
    for (const index of benchIndices(mySide)) {
      const option = evaluateSwitchCandidate(state, key, index);
      if (idle > 0) option.opponentIdleChance = idle;
      result.push(option);
    }
  }

  // 모으기·반동(ver.1.9 한계점 A1): 상대가 반동 턴이면 이번 턴 상대 행동이 없다 — 어떤 행동이든 한 턴 이득. 상대가 공중날기 등으로
  // 숨어 있으면 내가 먼저 치는 공격은 빗나간다(숨은 쪽을 맞히는 기술 제외) — 그 확률만큼 이번 턴 공격을 잃는다.
  const opponentIdle = isRecharging(opponent) ? 1 : 0;
  const hidden = opponent.chargingMoveId ? getMove(opponent.chargingMoveId)?.chargeHideType : undefined;
  for (const option of result) {
    let shift = -opponentIdle;
    const move = option.optionType === "move" ? option.move : undefined;
    if (hidden && move && move.category !== "status" && isOpponentTargetingMove(move) && !(move.bypassesHiding ?? []).includes(hidden)) {
      shift += option.firstProbability;
    }
    if (shift !== 0) option.lostShift = shift;
  }

  attachParty(result, createPartyModel(moveState, key));
  return result;
}

/**
 * 파티 단위 평가(§4-5)용 첫 대면 정보를 옵션마다 붙인다. 기술 옵션은 지금 나와 있는 포켓몬(랭크 유지), 교체·유턴류·
 * 배턴터치 후보는 들어오는 포켓몬(이후 대면은 랭크 0 — 배턴터치로 받은 랭크는 첫 대면에만 반영되는 근사).
 */
function attachParty(options: AiOption[], model: PartyModel): void {
  const candidateParty = (candidates: AiOption[] | undefined) => {
    for (const c of candidates ?? []) {
      if (c.toIndex !== undefined) c.party = { model, myIndex: c.toIndex, myStaged: false };
    }
  };
  for (const option of options) {
    option.party =
      option.optionType === "switch"
        ? { model, myIndex: option.toIndex!, myStaged: false }
        : { model: option.trapPartyModel ?? model, myIndex: model.myActive, myStaged: true };
    candidateParty(option.pivot?.candidates);
    candidateParty(option.support?.batonFollowUp?.candidates);
    const copied = option.copycat?.branches.flatMap((b) => (b.option ? [b.option] : []));
    if (copied?.length) attachParty(copied, model);
  }
}
