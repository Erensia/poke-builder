import type { AbilityPoints } from "../types/party";
import type { PokemonGender } from "../types/pokemon";
import type { Move } from "../types/move";
import type { StatusCondition } from "../types/status";
import type { WeatherKind } from "../types/weather";
import type { FieldKind } from "../types/field";
import type { PokemonType } from "../types/pokemon-type";
import type { BaseStats } from "../types/stats";
import { getPokemon, getAbility, getItem } from "./data";
import { getItemDefenseStatMultiplier, getBerryDefenseResult, getKnockOffPowerMultiplier, getItemBasePowerMultiplier, getItemFinalMultiplier, getItemOffenseMultiplier } from "./itemEffects";
import { getEffectiveForm, getEffectiveGender, type FormSource } from "./pokemonForm";
import { computeRealStats } from "./statCalculator";
import { computeSpeedWithEffects } from "./speedStat";
import { getWeatherDamageMultiplier, getWeatherDefenseMultiplier, applyWeatherBall, solarPowerHalved } from "./weatherEffects";
import { applyFieldPulse, getFieldPowerMultiplier, getFieldDamageMultiplier } from "./fieldEffects";
import { resolveMoveContext } from "./moveContext";
import { koChanceByUses, chain4096, modify4096, DAMAGE_ROLL_STEP_COUNT, type DamageParts } from "./damageFormula";
import { defenseChangeWhenHpNotFull, powerConditionedOffenseMultiplier, resolveEffectiveDefenderAbility, resolveAbilityDefense } from "./abilityModifiers";
import { NEUTRAL_STAGES, type StatStages } from "../types/battleStats";
import {
  computeOffensePower,
  CRITICAL_DAMAGE_MULTIPLIER,
  computeBulkPower,
  computeAttackTerm,
  rankStageMultiplier,
  damageStages,
  reversalPowerFromHp,
  gyroBallPowerFromSpeeds,
  electroBallPowerFromSpeeds,
  positiveStagesPowerValue,
  targetHpRatioPowerValue,
  weightRatioPowerValue,
  userHpScaledPowerValue,
  absoluteWeightPowerValue,
  WEIGHT_MOVE_FALLBACK_POWER,
  rivalryDamageMultiplier,
  hustleDamageMultiplier,
  shellSideArmCategory,
  screenMultiplierFromFlags,
  type MatchupChance,
  type MatchupVerdict,
} from "./battlePower";
import { type Ability } from "@/types/ability";
import { type EffectiveForm } from "@/lib/pokemonForm";
import { type Item } from "@/types/item";
import { type Pokemon } from "@/types/pokemon";

/** 2.2 F1 — 리베로·변환자재 자속보정 토글이 켜졌고 특성이 해당하면 자속 판정용 타입을 기술 타입 하나로 */
function offenseTypes(types: PokemonType[], ability: { changesUserTypeToMoveType?: boolean } | undefined, move: Move, on: boolean | undefined): PokemonType[] {
  return on && ability?.changesUserTypeToMoveType && move.type ? [move.type] : types;
}

export interface SlotMatchupOptions {
  /** 8.2 I1 — 역산에서 상대가 모르는 실수치(자이로볼·일렉트릭볼의 스피드, 속임수의 공격)를 입력값으로 덮어쓴다. 랭크·도구 배율은 그 위에 지금처럼 곱한다 */
  attackerRealStatsOverride?: Partial<BaseStats>;
  defenderRealStatsOverride?: Partial<BaseStats>;
  /** 2.2 F1 — 리베로·변환자재 자속보정: 공격 쪽 타입을 이 기술의 타입으로 바꿔 자속(적응력이면 2배)을 판정. 기본 끔 */
  attackerTypeToMoveType?: boolean;
  /** 이번 턴 전까지 누적된 공격측 랭크 상태. 기본은 전부 0랭크 */
  attackerStages?: StatStages;
  /** 이번 턴 전까지 누적된 방어측 랭크 상태. 기본은 전부 0랭크 */
  defenderStages?: StatStages;
  /**
   * 트리플악셀처럼 다단히트 기술일 때 몇 타까지 맞은 걸로 계산할지 (1부터 시작).
   * move.multiHitPowers가 있을 때만 의미가 있고, 해당 타수까지의 위력을 합산해서 쓴다.
   */
  multiHitCount?: number;
  /**
   * 토해내기(spitUpPower)일 때 가정할 비축 스택 수(1~3). 생략하면 3(최대)으로 상정한다.
   * 위력 = 스택 × 100.
   */
  stockpileCount?: number;
  /**
   * 현재 날씨. 모래의힘처럼 날씨 조건부 특성 판정에 쓰고, 날씨 데미지 배율(비=물 1.5배,
   * 쾌청=불꽃 1.5배·물 0.5배 등)도 자동으로 반영한다.
   */
  weather?: WeatherKind;
  /**
   * 현재 필드. 그래스/사이코/일렉트릭필드의 해당 타입 1.3배, 미스트필드의 드래곤 0.5배,
   * 대지의파동(필드 타입/위력 변경)·미스트버스트류(필드 위력 배가)까지 반영한다.
   */
  field?: FieldKind;
  /**
   * 직접 지정하면 특성에서 자동으로 구한 배율 대신 이 값을 그대로 쓴다.
   * (특성이 아직 구조화 안 됐거나, 임의로 배율을 실험해보고 싶을 때)
   */
  abilityMultiplier?: number;
  itemMultiplier?: number;
  weatherMultiplier?: number;
  fieldMultiplier?: number;
  bulkMultiplier?: number;
  /**
   * 방어측에 걸린 스크린 가정(Phase 6.5 §5). 해당 카테고리 데미지가 절반이 된다 —
   * reflect=물리, lightScreen=특수, auroraVeil=둘 다. 배틀 엔진의 screenMultiplier를 미러하고,
   * 공격측이 틈새포착(bypassesScreensAndSubstitute)이면 무시된다.
   */
  screen?: "reflect" | "lightScreen" | "auroraVeil";
  /**
   * 배틀 AI용 실전 문맥(매치업 페이지는 1턴 스냅샷이라 생략 — 기본값은 각각 풀피/상태이상 없음/도구 미소모).
   * 맹화류(HP 1/3 이하)·멀티스케일(풀피)·이상한비늘(상태이상)·소모된 열매 판정에 쓴다.
   */
  attackerHpFraction?: number;
  defenderHpIsFull?: boolean;
  /** 하드프레스(트랙 M5)처럼 상대 남은 HP 비율로 위력이 정해지는 기술용. 생략하면 풀피 */
  defenderHpFraction?: number;
  defenderHasStatusCondition?: boolean;
  /**
   * 조건부 2배 기술용 상태이상 종류(ver.1.9) — 객기(공격측 화상·독·마비), 베놈쇼크·독침천발(방어측 독), 백귀야행(방어측 아무
   * 상태이상, 없으면 defenderHasStatusCondition로 판정). 생략하면 상태이상 없음.
   */
  attackerStatus?: StatusCondition | null;
  defenderStatus?: StatusCondition | null;
  /**
   * 자이로볼·일렉트릭볼 위력의 스피드 입력용 가정(8.3 D3-fix-12, 엔진 computeTurnOrderSpeed와 같은 배율) — 순풍이 불고 있다 / 곡예 발동 후(도구 없음).
   * 매치업 화면은 곡예 토글(unburdenAssumed)을 넘기고, 배틀 AI는 실제 state의 순풍·곡예를 넘긴다. 생략하면 꺼짐(현행과 같음).
   */
  attackerTailwind?: boolean;
  defenderTailwind?: boolean;
  attackerUnburden?: boolean;
  defenderUnburden?: boolean;
  /** 슬로스타트 5턴 경과. 생략하면 슬롯의 slowStartOverAssumed */
  attackerSlowStartOver?: boolean;
  defenderSlowStartOver?: boolean;
  /**
   * ver.1.9 매치업 페이지 — 특성 HP 조건(맹화류 1/3 이하)에만 쓰는 HP 비율. 생략하면 attackerHpFraction과 같다
   * (배틀 AI는 둘이 같음). 페이지는 HP 슬라이더(위력)와 "HP 1/3 이하 가정"(특성)을 따로 둔다.
   */
  abilityHpFraction?: number;
  /**
   * 조건부 위력 가정(ver.1.9 — 매치업 페이지 가정 토글, 배틀 AI는 실제 state). 생략하면 모두 미충족(기본 위력).
   * 보복 = 상대보다 늦게 행동, 눈사태 = 이번 턴 상대 기술로 데미지 입음, 분함의발구르기·열불내기 = 직전 턴 기술 실패,
   * 분풀이 = 이번 턴 자기 능력 하락, 승부굳히기 = 이번 턴 대상이 이미 데미지 입음, 작아지기 보너스(누르기 등) = 대상이 작아지기 사용.
   */
  attackerMovesLast?: boolean;
  attackerTookDamageThisTurn?: boolean;
  attackerMoveFailedLastTurn?: boolean;
  attackerStatLoweredThisTurn?: boolean;
  defenderDamagedThisTurn?: boolean;
  defenderMinimized?: boolean;
  /**
   * 급소에 맞았다고 가정(ver.1.9 6-2 — 매치업 페이지 급소 토글·배틀 AI 급소 기대 데미지). 엔진 computeDamage와 같은 규칙:
   * 공격측 불리한(음수) 랭크·방어측 유리한(양수) 랭크 무시, 벽 무시, 데미지 ×1.5(스나이퍼 2.25). 방어측이 조가비갑옷·전투무장이면
   * 급소가 안 뜬다(결과 criticalBlocked).
   */
  critical?: boolean;
  defenderItemConsumed?: boolean;
  /** 판정 배지(verdict·koChance·killingRolls)를 계산하지 않는다 — 데미지 조각만 쓰는 배틀 AI용(3.0 P1). 이때 verdict는 의미 없는 값 */
  skipVerdict?: boolean;
  /**
   * 배틀 AI용 — 슬롯 원본 대신 실전 파이터의 현재 값(메가진화·변신·변환자재·트레이스·도구 소모 반영)을
   * 쓴다. 생략하면 기존처럼 슬롯에서 폼·실능·특성·도구를 계산한다.
   */
  attackerRuntime?: RuntimeCombatant;
  defenderRuntime?: RuntimeCombatant;
  /** 배틀 AI용 — 화상·충전·총대장 등 실전 전용 공격 배율(자동 계산 배율에 추가로 곱한다) */
  extraOffenseMultiplier?: number;
  /** 공격 스탯 단계 공격측 배율(근성·타오르는불꽃 — Showdown onModifyAtk/SpA). 결정력에는 똑같이 곱하고 정수 공식에서는 공격 스탯 체인에 넣는다 */
  extraAttackStatMultiplier?: number;
  /**
   * 최종 보정 단계(상성 뒤)에 곱하는 공격측 배율 — 화상(물리 ×0.5). 결정력에는 extraOffenseMultiplier와 똑같이 곱하고, 정수 데미지 공식
   * (damageParts)에서는 위력 단계가 아니라 최종 단계로 들어간다(2.4 B3 사례 ⑧).
   */
  finalOffenseMultiplier?: number;
}

/** 실전 파이터의 현재 전투 값. evaluateSlotMatchup이 슬롯 원본 대신 이 값을 쓴다. */
export interface RuntimeCombatant {
  types: PokemonType[];
  realStats: BaseStats;
  abilityId: string | null;
  /** null이면 도구 없음(소모·강탈·서투름 포함) */
  itemId: string | null;
  /** 탁쳐서떨구기 배율용 — 서투름·매직룸과 무관하게 실제로 지닌 도구(fix-79). 생략하면 itemId */
  heldItemId?: string | null;
  weightKg?: number;
  /** 트랙 M4: 지금 땅에 있는지(배틀 접지 판정). 생략하면 기존 판정(땅 기술 면역은 타입·특성·도구, 필드는 모두 땅) */
  grounded?: boolean;
}

/** evaluateSlotMatchup이 실제로 필요로 하는 최소 형태. PartySlot과 MatchupSlot 둘 다 만족한다 */
export interface EvaluatorSlot extends FormSource {
  pokemonId: string;
  ability: string | null;
  nature: string | null;
  points: AbilityPoints;
  /**
   * 헤롱헤롱류 판정에만 쓰는 성별(getEffectiveGender). 매치업 페이지(evaluateSlotMatchup)는
   * 1턴 스냅샷이라 이 필드를 아예 참조하지 않고, createFighterState(배틀 시뮬레이터)만 읽는다 —
   * 그래도 이 인터페이스에 선언해둬야 구조적 타이핑상 slot.gender에 접근할 수 있다.
   */
  gender?: PokemonGender;
  /** 슬로스타트 "5턴 경과" 화면 토글. 배틀 AI는 옵션(*SlowStartOver)으로 실제 상태를 넘긴다 */
  slowStartOverAssumed?: boolean;
}
export type { DamageParts } from "./damageFormula";

interface SlotMatchupResult {
  /** 상대 타입 상성까지 반영된 최종 결정력. 판정(verdict)은 이 값 기준 */
  offensePower: number;
  /** 상대 타입 상성을 곱하기 전의 결정력 (자속/랭크/특성/도구/날씨는 반영됨) */
  rawOffensePower: number;
  bulkPower: number;
  /** 정수 데미지 공식 재계산용 조각 (위력이 없으면 생략) */
  damageParts?: DamageParts;
  /** 방어측이 이 기술에서 읽는 방어 스탯 실능(damageParts.defenseKey) — 난수표가 damageParts와 함께 쓴다 */
  defenseStat: number;
  verdict: MatchupVerdict;
  /**
   * 반감 열매(자바열매류)가 이 공격에 발동할 때 그 한 타의 내구력 배율(2, 숙성 4). 발동 안 하면 1. 열매는 첫 타에 소모되므로
   * 다단히트는 bulkPower에 첫 타만 반감된 배율로 이미 반영돼 있고, 여러 턴 처치 계산(배틀 AI)은 이 값으로 2타째부터 뺀다.
   */
  berryBulkMultiplier: number;
  /** bulkPower에 실제로 곱한 반감 열매 배율(다단히트면 첫 타만 반감된 값, 발동 안 하면 1) */
  berryAppliedMultiplier: number;
  /** critical 가정인데 방어측 특성(조가비갑옷·전투무장)으로 급소가 안 뜸 — 결과는 급소 없는 값 */
  criticalBlocked?: boolean;
  /** 판정 타수로 격파할 확률(0~1). 확정 1·2타면 1, "3타 이상 필요"면 null (Phase 7.5 §2) */
  koChance: number | null;
  /** 난수 1타일 때만: [격파 난수 수, 16] */
  killingRolls?: readonly [number, number];
}

/** evaluateSlotMatchup의 단계 사이에서 공유되는 값 — 한 단계 안에서만 쓰는 변수는 각 단계 함수의 지역 변수다 */
interface SlotMatchupCtx {
  attackerSlot: EvaluatorSlot;
  move: Move;
  defenderSlot: EvaluatorSlot;
  options: SlotMatchupOptions;
  attackerPokemon: Pokemon;
  defenderPokemon: Pokemon;
  attackerStages: StatStages;
  defenderStages: StatStages;
  /** 데미지에 쓰는 랭크(천진·랭크 무시 기술 반영, 8.3 F12). 위력·스피드·셸암즈 분류는 위의 원래 랭크를 쓴다 */
  stagesForDamage: ReturnType<typeof damageStages>;
  weather: WeatherKind | undefined;
  field: FieldKind | undefined;
  manualAbilityMultiplier: number | undefined;
  itemMultiplier: number | undefined;
  manualWeatherMultiplier: number | undefined;
  manualFieldMultiplier: number | undefined;
  manualBulkMultiplier: number | undefined;
  screen: "reflect" | "lightScreen" | "auroraVeil" | undefined;
  multiHitCount: number | undefined;
  stockpileCount: number | undefined;
  attackerHpFraction: number | undefined;
  defenderHpIsFull: boolean | undefined;
  defenderHpFraction: number;
  defenderHasStatusCondition: boolean | undefined;
  attackerStatus: StatusCondition | null | undefined;
  defenderStatus: StatusCondition | null | undefined;
  abilityHpFraction: number | undefined;
  attackerMovesLast: boolean | undefined;
  attackerTookDamageThisTurn: boolean | undefined;
  attackerMoveFailedLastTurn: boolean | undefined;
  attackerStatLoweredThisTurn: boolean | undefined;
  defenderDamagedThisTurn: boolean | undefined;
  defenderMinimized: boolean | undefined;
  critical: boolean;
  attackerTypeToMoveType: boolean | undefined;
  defenderItemConsumed: boolean | undefined;
  attackerRuntime: RuntimeCombatant | undefined;
  defenderRuntime: RuntimeCombatant | undefined;
  extraOffenseMultiplier: number;
  extraAttackStatMultiplier: number;
  finalOffenseMultiplier: number;
  attackerForm: EffectiveForm;
  defenderForm: EffectiveForm;
  attackerAbility: Ability | undefined;
  defenderAbility: Ability | undefined;
  effectiveWeather: WeatherKind | undefined;
  attackerWeightKg: number | undefined;
  defenderWeightKg: number | undefined;
  attackerRealStats: BaseStats;
  defenderRealStats: BaseStats;
  attackerItem: Item | undefined;
  defenderItem: Item | undefined;
  resolvedCategory: "physical" | "special";
  fieldAdjustedMove: Move;
  /** 솔라빔 반감 직전 위력 — 테크니션은 반감보다 먼저 판정한다(Showdown onBasePower 순서, 8.3 D3-fix-65) */
  preSolarPower?: number;
  effectiveMove: Move;
  abilityOffenseMultiplier: number;
  statOffenseMultiplier: number;
  abilityDefense: number;
  finalDefenseMultiplier: number;
  stabMultiplier: number;
  typeEffectiveness: number;
  firstHitShare: number;
  effectiveMoveWithHits: Move;
  effectiveMoveFinal: Move;
  berryResult: { bulkMultiplier: number; consumed: boolean; };
  autoWeatherDamageMultiplier: number;
  autoFieldDamageMultiplier: number;
  rivalryMultiplier: number;
  hustleMultiplier: number;
  criticalApplies: boolean;
  critMultiplier: number;
  attackTypesForStab: ("노말" | "불꽃" | "물" | "풀" | "전기" | "얼음" | "격투" | "독" | "땅" | "비행" | "에스퍼" | "벌레" | "바위" | "고스트" | "드래곤" | "악" | "강철" | "페어리")[];
  rawOffensePower: number;
  offensePower: number;
  screenMultiplier: number;
  weatherDefenseMultiplier: number;
  berryHitsMultiplier: number;
  bulkDefenderStages: StatStages;
  bulkPower: number;
  defenseKey: "def" | "spd";
  damageParts: DamageParts | undefined;
  chance: MatchupChance;
}

/** 폼·특성·날씨·몸무게·실능치·도구 같은 두 슬롯의 기본 상태 해석 */
function resolveFormsAndAbilities(c: SlotMatchupCtx) {

  c.attackerForm = getEffectiveForm(c.attackerPokemon, c.attackerSlot);
  c.defenderForm = getEffectiveForm(c.defenderPokemon, c.defenderSlot);
  if (c.attackerRuntime) {
    c.attackerForm.types = c.attackerRuntime.types;
    c.attackerForm.weightKg = c.attackerRuntime.weightKg ?? c.attackerForm.weightKg;
  }
  if (c.defenderRuntime) {
    c.defenderForm.types = c.defenderRuntime.types;
    c.defenderForm.weightKg = c.defenderRuntime.weightKg ?? c.defenderForm.weightKg;
  }
  const attackerAbilityId = c.attackerRuntime ? c.attackerRuntime.abilityId : c.attackerSlot.ability;
  const defenderAbilityId = c.defenderRuntime ? c.defenderRuntime.abilityId : c.defenderSlot.ability;
  c.attackerAbility = attackerAbilityId ? getAbility(attackerAbilityId) : undefined;
  const rawDefenderAbility = defenderAbilityId ? getAbility(defenderAbilityId) : undefined;
  // 틀깨기: 매치업 페이지(1턴 스냅샷)도 배틀 시뮬레이터와 동일하게 반영한다.
  c.defenderAbility = resolveEffectiveDefenderAbility(c.attackerAbility, rawDefenderAbility);

  // 날씨부정(에어록/날씨부정): 양쪽 중 누구든 이 특성이면 매치업에서도 날씨 효과를 전부 무시한다
  // (선택한 날씨 자체는 UI에 남지만 데미지 배율·조건 특성·웨더볼·기분파에 반영하지 않는다).
  c.effectiveWeather = c.attackerAbility?.negatesWeather || c.defenderAbility?.negatesWeather ? undefined : c.weather;

  // 기분파(캐스퐁): 유효 날씨에 맞춰 타입을 바꾼 폼으로 계산한다. 쾌청→불꽃, 비→물, 눈→얼음, 그 외→노말.
  const forecastTypes = (base: PokemonType[], hasForecast: boolean | undefined): PokemonType[] => {
    if (!hasForecast) return base;
    const map: Partial<Record<WeatherKind, PokemonType>> = { 쾌청: "불꽃", 비: "물", 눈: "얼음" };
    return [(c.effectiveWeather && map[c.effectiveWeather]) || "노말"];
  };
  c.attackerForm.types = forecastTypes(c.attackerForm.types, c.attackerAbility?.weatherFormChange);
  c.defenderForm.types = forecastTypes(c.defenderForm.types, c.defenderAbility?.weatherFormChange);

  // 헤비메탈(2)·라이트메탈(0.5): 몸무게 기반 기술(헤비봄버·풀묶기 등) 계산에 쓸 유효 몸무게.
  c.attackerWeightKg = c.attackerForm.weightKg !== undefined ? c.attackerForm.weightKg * (c.attackerAbility?.weightMultiplier ?? 1) : undefined;
  c.defenderWeightKg = c.defenderForm.weightKg !== undefined ? c.defenderForm.weightKg * (c.defenderAbility?.weightMultiplier ?? 1) : undefined;

  c.attackerRealStats = c.attackerRuntime?.realStats ?? computeRealStats(c.attackerForm.baseStats, c.attackerSlot.points, c.attackerSlot.nature);
  c.defenderRealStats = c.defenderRuntime?.realStats ?? computeRealStats(c.defenderForm.baseStats, c.defenderSlot.points, c.defenderSlot.nature);
  // 8.2 I1: 역산 입력 덮어쓰기 — 없으면 객체를 복사하지 않는다(AI가 반복 호출하는 경로)
  if (c.options.attackerRealStatsOverride) c.attackerRealStats = { ...c.attackerRealStats, ...c.options.attackerRealStatsOverride };
  if (c.options.defenderRealStatsOverride) c.defenderRealStats = { ...c.defenderRealStats, ...c.options.defenderRealStatsOverride };


  // 지닌 도구: 직접 지정한 배율이 없으면 실제 장착한 도구에서 자동으로 구한다. defenderItem은
  // resolveMoveContext의 검은철구(땅타입 면역 무시) 판정에도 필요해서 여기서 먼저 구해둔다.
  const attackerItemId = c.attackerRuntime ? c.attackerRuntime.itemId : c.attackerSlot.item;
  const defenderItemId = c.defenderRuntime ? c.defenderRuntime.itemId : c.defenderSlot.item;
  c.attackerItem = attackerItemId ? getItem(attackerItemId) : undefined;
  c.defenderItem = defenderItemId ? getItem(defenderItemId) : undefined;
}

/**
 * 자이로볼·일렉트릭볼 위력 입력용 양측 실효 스피드(공격측, 방어측) — 엔진 computeTurnOrderSpeed와 같은 공용 함수(speedStat.computeSpeedWithEffects).
 * 특성은 틀깨기 영향을 받지 않는 원본(스피드 특성은 breakable이 아니다), 도구는 서투름이면 무효, 날씨는 날씨부정 반영(c.effectiveWeather).
 */
function powerSpeeds(c: SlotMatchupCtx): [number, number] {
  const side = (who: "attacker" | "defender"): number => {
    const att = who === "attacker";
    const runtime = att ? c.attackerRuntime : c.defenderRuntime;
    const abilityId = runtime ? runtime.abilityId : (att ? c.attackerSlot : c.defenderSlot).ability;
    const ability = abilityId ? getAbility(abilityId) : undefined;
    const item = ability?.disablesOwnItemEffects ? undefined : att ? c.attackerItem : c.defenderItem;
    return computeSpeedWithEffects({
      realSpe: (att ? c.attackerRealStats : c.defenderRealStats).spe,
      stage: (att ? c.attackerStages : c.defenderStages).spe,
      ability,
      item,
      status: (att ? c.attackerStatus : c.defenderStatus) ?? null,
      weather: c.effectiveWeather,
      field: c.field,
      unburdenActive: !!(att ? c.options.attackerUnburden : c.options.defenderUnburden),
      slowStartOver: att ? (c.options.attackerSlowStartOver ?? c.attackerSlot.slowStartOverAssumed) : (c.options.defenderSlowStartOver ?? c.defenderSlot.slowStartOverAssumed),
      tailwind: !!(att ? c.options.attackerTailwind : c.options.defenderTailwind),
    });
  };
  return [side("attacker"), side("defender")];
}

/** 가변 위력·레이징불·셸암즈·분화·누르기·솔라빔·웨더볼·필드 위력으로 이번 기술 조정 */
function resolveVariablePowerMove(c: SlotMatchupCtx) {

  // 가변 위력 기술(§3 증분 B-2·B-3·B-3몸무게): computeOffensePower 전에 위력을 먼저 확정한다.
  //  - reversalPower(기사회생·바둥바둥): HP 비율(attackerHpFraction, 생략하면 풀피)로 위력을 정한다(HP 48분할 표, 8.3 D3-fix-85)
  //  - gyroBallPower(자이로볼): 양측 실효 스피드(실능 × 스피드 랭크 × 도구 배율)로 산출. 마비는
  //    매치업에 상태 개념이 없어 미반영(evaluateSpeedMatchup의 가정 토글과 동일 정책).
  //  - powerFromPositiveStages(기어오르기·어시스트파워): 넘겨받은 attackerStages 기준
  //  - spitUpPower(토해내기): options.stockpileCount(생략 시 3) × 100
  //  - weightRatioPower / targetAbsoluteWeightPower: pokemon.weightKg 기반, 미입력이면 폴백 위력
  let variablePowerMove: Move = c.move;
  // 레이징불: 사용자 종(팔데아 켄타로스 3품종)에 따라 실제 타입이 바뀐다 — 위력 확정·상성 계산 전에 먼저.
  const speciesTypedType = c.move.typeByUserSpecies?.[c.attackerSlot.pokemonId];
  if (speciesTypedType) variablePowerMove = { ...variablePowerMove, type: speciesTypedType };

  // 셸암즈(dynamicCategoryByHigherDamage): 물리·특수 정수 데미지를 비교해 큰 쪽 판정으로 고정한다.
  // 매치업 페이지는 1턴 스냅샷이라 "동점 시 무작위"를 표현할 수 없어 동점이면 물리로 확정(결정적). 비교는 방어측을 보는 엔진 규칙(8.3 B4).
  c.resolvedCategory = c.move.category as "physical" | "special"; // 상태 기술·null은 앞에서 이미 걸렀다
  if (c.move.dynamicCategoryByHigherDamage) {
    // 엔진과 같은 규칙(battlePower.shellSideArmCategory — 정수 데미지 비교, 랭크만 반영). 랭크는 호출자가 넘긴 값 그대로(천진 반영 전).
    const picked = shellSideArmCategory(c.attackerRealStats, c.defenderRealStats, c.attackerForm.types, variablePowerMove, { attackerStages: c.attackerStages, defenderStages: c.defenderStages });
    c.resolvedCategory = picked === "special" ? "special" : "physical";
    variablePowerMove = {
      ...variablePowerMove,
      category: c.resolvedCategory,
      makesContact: c.resolvedCategory === "physical",
    };
  }

  if (c.move.reversalPower) {
    // 공격측 HP 비율(배틀 AI의 현재 HP·페이지의 HP 슬라이더), 생략하면 풀피(최소 위력 20)
    variablePowerMove = { ...variablePowerMove, power: reversalPowerFromHp(c.attackerHpFraction ?? 1, 1) };
  } else if (c.move.gyroBallPower) {
    // 자이로볼: 양측 실효 스피드(엔진과 같은 정수 파이프라인 — 랭크·상태이상·도구·날씨 특성·서핑테일·곡예·순풍, 8.3 D3-fix-12)로 산출
    const [attackerSpeed, defenderSpeed] = powerSpeeds(c);
    variablePowerMove = { ...variablePowerMove, power: gyroBallPowerFromSpeeds(attackerSpeed, defenderSpeed) };
  } else if (c.move.flingsHeldItem) {
    // 내던지기(트랙 M5): 지닌 도구의 flingPower. 던질 도구가 없으면 위력 없음(데미지 0)
    variablePowerMove = { ...variablePowerMove, power: c.attackerItem?.flingPower ?? null };
  } else if (c.move.electroBallPower) {
    // 일렉트릭볼(트랙 M5): 자이로볼과 같은 실효 스피드, 본가 비율표
    const [attackerSpeed, defenderSpeed] = powerSpeeds(c);
    variablePowerMove = { ...variablePowerMove, power: electroBallPowerFromSpeeds(attackerSpeed, defenderSpeed) };
  } else if (c.move.targetHpRatioPower) {
    // 하드프레스(트랙 M5): 상대 남은 HP 비율(매치업 페이지는 풀피) — 엔진과 같은 Showdown 4096 고정소수점 식(비율을 분모 1로 넘긴다, 8.3 D3-fix-86)
    variablePowerMove = { ...variablePowerMove, power: targetHpRatioPowerValue(c.move.targetHpRatioPower, c.defenderHpFraction, 1) };
  } else if (c.move.powerFromPositiveStages) {
    const { base, perStage } = c.move.powerFromPositiveStages;
    variablePowerMove = { ...variablePowerMove, power: positiveStagesPowerValue(c.attackerStages, base, perStage) };
  } else if (c.move.spitUpPower) {
    const stacks = Math.max(0, Math.min(3, c.stockpileCount ?? 3));
    variablePowerMove = { ...variablePowerMove, power: stacks * 100 };
  } else if (c.move.weightRatioPower) {
    // 메가폼이면 그 폼의 몸무게, 헤비메탈/라이트메탈이면 그 배율까지 반영한 유효 몸무게를 쓴다.
    variablePowerMove = {
      ...variablePowerMove,
      power:
        c.attackerWeightKg !== undefined && c.defenderWeightKg !== undefined
          ? weightRatioPowerValue(c.attackerWeightKg, c.defenderWeightKg)
          : WEIGHT_MOVE_FALLBACK_POWER,
    };
  } else if (c.move.targetAbsoluteWeightPower) {
    variablePowerMove = {
      ...variablePowerMove,
      power:
        c.defenderWeightKg !== undefined
          ? absoluteWeightPowerValue(c.defenderWeightKg)
          : WEIGHT_MOVE_FALLBACK_POWER,
    };
  }
  // 탁쳐서떨구기(8.3 D3-fix-79): 엔진 preHitEffects와 같은 판정
  if (variablePowerMove.power !== null) {
    const held = c.defenderRuntime?.heldItemId;
    const ko = getKnockOffPowerMultiplier(c.move, held !== undefined ? (held ? getItem(held) : undefined) : c.defenderItem, !!c.defenderItemConsumed, c.defenderPokemon.id);
    if (ko !== 1) variablePowerMove = { ...variablePowerMove, powerChainMultiplier: ko };
  }
  // 분화·해수스파우팅(ver.1.9): 위력 = 최대 위력 × 공격측 HP 비율(생략하면 풀피)
  if (variablePowerMove.userHpScaledPower) {
    variablePowerMove = {
      ...variablePowerMove,
      power: userHpScaledPowerValue(variablePowerMove.userHpScaledPower, c.attackerHpFraction ?? 1),
    };
  }
  if (
    variablePowerMove.power !== null &&
    conditionalPowerDoubled(variablePowerMove, {
      attackerHasItem: !!c.attackerItem,
      attackerStatus: c.attackerStatus,
      defenderStatus: c.defenderStatus,
      defenderHasStatusCondition: c.defenderHasStatusCondition,
      attackerMovesLast: c.attackerMovesLast,
      attackerTookDamageThisTurn: c.attackerTookDamageThisTurn,
      attackerMoveFailedLastTurn: c.attackerMoveFailedLastTurn,
      attackerStatLoweredThisTurn: c.attackerStatLoweredThisTurn,
      defenderDamagedThisTurn: c.defenderDamagedThisTurn,
    })
  ) {
    variablePowerMove = { ...variablePowerMove, power: variablePowerMove.power * 2 };
  }
  // 작아지기 보너스(누르기 등)는 위력이 아니라 최종 피해 ×2라 여기서 위력을 바꾸지 않는다 — 결정력(computeOffense)·최종 체인(buildDamageParts)에서 곱한다(8.3 D3-fix-87).

  // 솔라빔·솔라블레이드: 비·모래바람·눈에서만 위력 절반(8.3 D3-fix-22). 선택한 날씨를 정확히 알고 있어(§1-7 성장과 같은 근거) 항상 정확히 판정한다.
  if (variablePowerMove.power !== null && solarPowerHalved(variablePowerMove, c.effectiveWeather, c.attackerAbility?.treatsOwnWeatherAsSun)) {
    c.preSolarPower = variablePowerMove.power;
    variablePowerMove = { ...variablePowerMove, powerChainMultiplier: 0.5 };
  }

  // 웨더볼(날씨판 대지의파동): 타입·위력 변경을 fieldPulse보다 먼저.
  // 이 아래 fieldPulse/powerMultiplierInField(대지의파동·미스트버스트류)까지가 "특성 배율 계산 전
  // 타입/위력 확정" 구간 — 타입이 바뀐 상태여야 resolveMoveContext의 상성 계산에 반영된다.
  const weatherBall = applyWeatherBall(variablePowerMove, c.effectiveWeather);
  const weatherBallMove: Move = { ...variablePowerMove, type: weatherBall.type, power: weatherBall.power };

  // 접지 조건(ver.1.8) — runtime이 없으면(매치업 페이지) 땅에 있다고 본다
  const fieldPulse = applyFieldPulse(weatherBallMove, c.field, c.attackerRuntime?.grounded ?? true);
  const fieldPowerMultiplier = getFieldPowerMultiplier(weatherBallMove, c.field, c.attackerRuntime?.grounded ?? true, c.defenderRuntime?.grounded ?? true);
  c.fieldAdjustedMove = {
    ...weatherBallMove,
    type: fieldPulse.type,
    power: fieldPulse.power === null ? null : Math.round(fieldPulse.power * fieldPowerMultiplier),
  };
}

/** 특성·다단히트·도구·날씨/필드·투쟁심·급소를 반영한 결정력 */
function computeOffense(c: SlotMatchupCtx) {

  // 특성 배율(공격측 테크니션/모래의힘/메가런처/페어리스킨, 방어측 두꺼운지방 등) + 타입 변경 +
  // 자속 + 상대 타입 상성을 한 번에 계산 — 배틀 엔진의 resolveAction과 공유하는 로직
  const _d0 = resolveMoveContext(c.attackerAbility, c.fieldAdjustedMove, c.defenderForm.types, c.defenderAbility, {
    weather: c.effectiveWeather,
    defenderItem: c.defenderItem,
    // 매치업 페이지는 가정 토글로 넘긴다(생략하면 풀피/상태이상 없음). 특성 HP 조건은 abilityHpFraction 우선.
    attackerHpFraction: c.abilityHpFraction ?? c.attackerHpFraction,
    attackerStatus: c.attackerStatus,
    defenderHpIsFull: c.defenderHpIsFull,
    defenderHasStatusCondition: c.defenderHasStatusCondition,
    field: c.field,
    defenderGrounded: c.defenderRuntime?.grounded,
    attackerItem: c.attackerItem,
    attackerSpeciesId: c.attackerSlot.pokemonId ?? undefined,
    attackerSlowStartOver: c.options.attackerSlowStartOver ?? c.attackerSlot.slowStartOverAssumed,
  });
  c.effectiveMove = _d0.effectiveMove;
  c.abilityOffenseMultiplier = _d0.abilityOffenseMultiplier;
  if (c.preSolarPower !== undefined) {
    c.abilityOffenseMultiplier *=
      powerConditionedOffenseMultiplier(c.attackerAbility, c.preSolarPower) / powerConditionedOffenseMultiplier(c.attackerAbility, c.fieldAdjustedMove.power);
  }
  c.statOffenseMultiplier = _d0.statOffenseMultiplier;
  c.abilityDefense = _d0.abilityDefenseMultiplier;
  c.finalDefenseMultiplier = _d0.finalDefenseMultiplier;
  c.stabMultiplier = _d0.stabMultiplier;
  c.typeEffectiveness = _d0.typeEffectiveness;

  // 다단히트 기술이면, 특성/타입 조건 판정은 원래 기술(1타 위력) 기준으로 이미 끝났으니 여기서만
  // 선택한 타수까지의 위력을 합산해서 결정력 계산에 쓸 위력으로 바꿔치기한다.
  //  - 트리플악셀류(multiHitPowers): 타수별 위력이 다르므로 배열을 잘라 합산.
  //  - 록블라스트/스케일샷류(minHits~maxHits, multiHitPowers 없음): 매 타 위력이 동일하므로 위력 × 타수.
  // 반감 열매는 첫 타에만 적용되므로 첫 타 위력 비중(firstHitShare)도 같이 낸다.
  c.firstHitShare = (() => {
    if (c.move.multiHitPowers && c.multiHitCount) {
      const powers = c.move.multiHitPowers.slice(0, c.multiHitCount);
      const total = powers.reduce((sum, p) => sum + p, 0);
      return total > 0 ? powers[0] / total : 1;
    }
    if (c.move.minHits !== undefined && c.move.maxHits !== undefined && c.multiHitCount) {
      return 1 / Math.max(c.move.minHits, Math.min(c.move.maxHits, c.multiHitCount));
    }
    return 1;
  })();
  c.effectiveMoveWithHits = (() => {
    if (c.move.multiHitPowers && c.multiHitCount) {
      return {
        ...c.effectiveMove,
        power: c.move.multiHitPowers.slice(0, c.multiHitCount).reduce((sum, p) => sum + p, 0),
      };
    }
    if (
      c.move.minHits !== undefined &&
      c.move.maxHits !== undefined &&
      c.multiHitCount &&
      c.effectiveMove.power !== null
    ) {
      const clampedHits = Math.max(c.move.minHits, Math.min(c.move.maxHits, c.multiHitCount));
      return { ...c.effectiveMove, power: c.effectiveMove.power * clampedHits };
    }
    return c.effectiveMove;
  })();

  // 부자유친: 단일타 데미지 기술이 데미지를 준 직후 위력 × mult 짜리 추가타가 한 번 더 나간다
  // (배틀 엔진과 동일 조건 — 다단히트·고정데미지는 제외). 매치업은 1턴 스냅샷이라 "추가타까지
  // 다 맞은" 상황으로 보고 결정력 위력에 합산한다. 추가타 위력은 엔진과 똑같이 round(위력 × mult).
  const followUpMultiplier = c.attackerAbility?.followUpHitPowerMultiplier;
  c.effectiveMoveFinal = followUpMultiplier !== undefined &&
    !c.move.multiHitPowers &&
    c.move.minHits === undefined &&
    c.move.fixedDamage === undefined &&
    c.effectiveMoveWithHits.power !== null
      ? {
          ...c.effectiveMoveWithHits,
          power:
            c.effectiveMoveWithHits.power +
            Math.round(c.effectiveMoveWithHits.power * followUpMultiplier),
        }
      : c.effectiveMoveWithHits;

  // 메트로놈(연속 사용 보너스)은 매치업 화면이 여러 턴 이력이 없는 1턴 스냅샷이라 스트릭=1(보너스 없음)로 고정.
  const autoItemMultiplier = getItemOffenseMultiplier(c.attackerItem, c.effectiveMove, c.typeEffectiveness, 1);
  c.berryResult = getBerryDefenseResult(
    c.defenderItem,
    c.effectiveMove.type,
    c.typeEffectiveness,
    c.defenderItemConsumed ?? false,
    !!c.defenderAbility?.doublesBerryEffect, // 숙성 — 실전 엔진(hitResolution)과 같은 판정
  );

  // 날씨/필드 데미지 배율은 (타입 변경까지 끝난) effectiveMove.type 기준으로 구한다 — 배틀 엔진과 동일.
  c.autoWeatherDamageMultiplier = getWeatherDamageMultiplier(c.effectiveWeather, c.effectiveMove.type);
  c.autoFieldDamageMultiplier = getFieldDamageMultiplier(c.field, c.effectiveMove.type, c.attackerRuntime?.grounded, c.defenderRuntime?.grounded, c.effectiveMove.weakenedByGrassyTerrain);

  // 투쟁심: 양쪽 슬롯 성별로 ×1.25(동성)/×0.75(이성)/×1.0(불명). battlePower.rivalryDamageMultiplier 공유(§5).
  c.rivalryMultiplier = rivalryDamageMultiplier(
    c.attackerAbility,
    getEffectiveGender(c.attackerPokemon, c.attackerSlot),
    getEffectiveGender(c.defenderPokemon, c.defenderSlot),
  );

  // 의욕(Hustle): 물리 기술 위력 ×1.5(명중률 페널티는 결정력 계산 대상이 아님).
  // battlePower.hustleDamageMultiplier 공유(§5).
  c.hustleMultiplier = hustleDamageMultiplier(c.resolvedCategory, c.attackerAbility);

  // 상대 타입 상성을 곱하기 전의 결정력. offensePower는 여기에 typeEffectiveness만 곱한 값이라
  // 매번 다시 계산하는 대신 이 값에 typeEffectiveness를 곱해서 구한다.
  // 급소(ver.1.9 6-2): 공격 쪽 랭크는 음수를 0으로(속임수는 방어자 공격 랭크가 공격 랭크라 같은 쪽), 방어 랭크는 양수를 0으로
  c.criticalApplies = c.critical && !c.defenderAbility?.preventsCritsAgainstSelf;
  c.critMultiplier = c.criticalApplies ? CRITICAL_DAMAGE_MULTIPLIER * (c.attackerAbility?.critFinalMultiplier ?? 1) : 1;
  c.attackTypesForStab = offenseTypes(c.attackerForm.types, c.attackerAbility, c.effectiveMoveFinal, c.attackerTypeToMoveType);
  const rawOffensePower = computeOffensePower(c.attackerRealStats, c.attackTypesForStab, c.effectiveMoveFinal, {
    abilityMultiplier:
      (c.manualAbilityMultiplier ?? c.abilityOffenseMultiplier) * c.rivalryMultiplier * c.hustleMultiplier * c.extraOffenseMultiplier * c.extraAttackStatMultiplier * c.finalOffenseMultiplier * c.critMultiplier * (c.effectiveMove.bonusVsMinimize && c.defenderMinimized ? 2 : 1),
    itemMultiplier: c.itemMultiplier ?? autoItemMultiplier,
    weatherMultiplier: c.manualWeatherMultiplier ?? c.autoWeatherDamageMultiplier,
    fieldMultiplier: c.manualFieldMultiplier ?? c.autoFieldDamageMultiplier,
    attackerStages: c.criticalApplies ? clampStages(c.stagesForDamage.attackerStages, "positive") : c.stagesForDamage.attackerStages,
    stabMultiplier: c.stabMultiplier,
    // 속임수(usesTargetAttackStat): 방어자의 공격 실능·랭크로 결정력을 낸다
    defenderRealStats: c.defenderRealStats,
    defenderStages: c.criticalApplies ? clampStages(c.stagesForDamage.defenderStages, "positive") : c.stagesForDamage.defenderStages,
  });
  if (rawOffensePower === null) return { value: null };
  c.rawOffensePower = rawOffensePower;
  c.offensePower = rawOffensePower * c.typeEffectiveness;
}

/** 스크린·날씨 방어·반감 열매·랭크를 반영한 내구력과 방어 스탯 */
function computeBulk(c: SlotMatchupCtx) {

  // 스크린(리플렉터/빛의장막/오로라베일): 해당 카테고리 데미지 절반 = 내구력 2배 — 틈새포착이면 무시.
  // 이쪽은 1턴 스냅샷이라 진영 상태 대신 단일 screen 옵션에서 두 불리언을 도출하고,
  // 실제 곱셈 공식은 battlePower.screenMultiplierFromFlags로 배틀 엔진과 공유한다(§5).
  const screenBypassed = !!c.attackerAbility?.bypassesScreensAndSubstitute || c.criticalApplies;
  const auroraVeilActive = !screenBypassed && c.screen === "auroraVeil";
  const categoryScreenActive =
    !screenBypassed &&
    ((c.screen === "reflect" && c.resolvedCategory === "physical") ||
      (c.screen === "lightScreen" && c.resolvedCategory === "special"));
  c.screenMultiplier = screenMultiplierFromFlags(categoryScreenActive, auroraVeilActive);
  // 모래바람 바위 특방·눈 얼음 방어 1.5배(Tier 2-C에서 발견한 누락) — hitResolution과 같은 판정
  c.weatherDefenseMultiplier = getWeatherDefenseMultiplier(
    c.effectiveWeather,
    c.defenderForm.types,
    c.move.hitsDefensiveStat ?? (c.resolvedCategory === "physical" ? "def" : "spd"),
  ) * getItemDefenseStatMultiplier(c.defenderAbility?.disablesOwnItemEffects ? undefined : c.defenderItem, c.move.hitsDefensiveStat ?? (c.resolvedCategory === "physical" ? "def" : "spd"));

  // 반감 열매는 첫 타만(ver.1.9 6-1): 다단히트 전체 데미지 = 첫 타 몫 / 배율 + 나머지 몫 → 내구력 배율 = 1 / 그 비율
  c.berryHitsMultiplier = c.berryResult.bulkMultiplier === 1 ? 1 : 1 / (c.firstHitShare / c.berryResult.bulkMultiplier + (1 - c.firstHitShare));
  const finalBulkMultiplier =
    (c.manualBulkMultiplier ?? c.abilityDefense * c.berryHitsMultiplier * c.weatherDefenseMultiplier) * c.screenMultiplier;
  c.bulkDefenderStages = c.criticalApplies ? clampStages(c.stagesForDamage.defenderStages, "negative") : c.stagesForDamage.defenderStages;
  c.bulkPower = computeBulkPower(c.defenderRealStats, c.resolvedCategory, {
    defenderStages: c.bulkDefenderStages,
    bulkMultiplier: finalBulkMultiplier,
    // 사이코쇼크(hitsDefensiveStat): 특수기지만 내구력은 방어자의 물리 방어로 낸다
    defensiveStatOverride: c.move.hitsDefensiveStat,
  });

  // 정수 데미지 공식 조각(damageFormula.ts, 2.4 B3) — 위의 연속식 결정력·내구력과 같은 입력을 단계별로 나눠 담는다.
  // 위력 단계: 특성·투쟁심·의욕·추가 배율·위력계 도구(타입 강화 등)·필드 / 날씨·급소·자속·상성은 각자 단계 / 최종 단계: 구슬·달인의띠·화상 ×,
  // 벽·하드록·반감 열매는 내구력 배율의 역수로. 반감 열매는 첫 타에만(다단히트) 곱한다.
  c.defenseKey = c.move.hitsDefensiveStat ?? (c.resolvedCategory === "physical" ? "def" : "spd");
}

/** 정수 데미지 공식 조각(damageParts)과 판정 확률 구성 */
function buildDamageParts(c: SlotMatchupCtx) {
  const unitPower = c.effectiveMove.power;
  const hitPowers = (() => {
    if (unitPower === null) return [];
    if (c.move.multiHitPowers && c.multiHitCount) return c.move.multiHitPowers.slice(0, c.multiHitCount);
    if (c.move.minHits !== undefined && c.move.maxHits !== undefined && c.multiHitCount) {
      return Array<number>(Math.max(c.move.minHits, Math.min(c.move.maxHits, c.multiHitCount))).fill(unitPower);
    }
    if (c.effectiveMoveFinal.power !== c.effectiveMoveWithHits.power) return [unitPower, unitPower]; // 부자유친: 둘째 타 위력은 그대로, ×0.25는 기본 피해 단계(hitBondMultipliers)
    return [unitPower];
  })();
  const followUpHit = hitPowers.length === 2 && c.effectiveMoveFinal.power !== c.effectiveMoveWithHits.power;
  const attackTerm = computeAttackTerm(
    c.attackerRealStats,
    c.effectiveMoveFinal,
    c.criticalApplies ? clampStages(c.stagesForDamage.attackerStages, "positive") : c.stagesForDamage.attackerStages,
    c.defenderRealStats,
    c.criticalApplies ? clampStages(c.stagesForDamage.defenderStages, "positive") : c.stagesForDamage.defenderStages,
  );
  const useAutoDefense = c.manualBulkMultiplier === undefined;
  // 멀티스케일류(풀피일 때만 듣는 방어 특성)는 첫 타만 듣는다. 풀피 가정이면 finalMultiplier는 HP가 깎인 상태(둘째 타 이후) 기준으로 두고,
  // 첫 타에만 그 몫(hpLost.finalMultiplier)을 되돌려 곱한다. 풀피 조건 특성이 없으면 1이라 결과가 그대로다. 최종 단계(stage "final")가
  // 아닌 풀피 조건 방어 특성은 데이터에 없어 bulkMultiplier 쪽은 따로 다루지 않는다.
  const hpLost =
    useAutoDefense && c.defenderHpIsFull !== false
      ? defenseChangeWhenHpNotFull(c.defenderAbility, c.effectiveMove, !!c.defenderHasStatusCondition, c.field)
      : { multiplier: 1, finalMultiplier: 1 };
  // 맹화류·선파워는 공격 스탯 단계 — 직접 지정한 특성 배율이 있으면 그 값 전체를 위력 단계로 본다
  const abilityStatMultiplier = c.manualAbilityMultiplier === undefined ? c.statOffenseMultiplier : 1;
  // 방어 특성의 계산 단계 몫(8.3 D3-fix-70): 두꺼운지방류는 상대 공격 스탯 ×0.5, 건조피부는 상대 위력 ×1.25 — 방어 스탯이 아니라 그 단계에서 곱한다
  const defenseShares = useAutoDefense ? resolveAbilityDefense(c.defenderAbility, c.effectiveMove, c.defenderHpIsFull !== false, !!c.defenderHasStatusCondition, c.field) : { attackStatShare: 1, powerShare: 1 };
  const itemBaseMultiplier = c.itemMultiplier ?? getItemBasePowerMultiplier(c.attackerItem, c.effectiveMove);
  const itemFinalMultiplier = c.itemMultiplier !== undefined ? 1 : getItemFinalMultiplier(c.attackerItem, c.typeEffectiveness, 1);
  c.damageParts = hitPowers.length > 0 && attackTerm > 0
      ? {
          hitPowers,
          // 의욕은 스탯에 바로 곱하고(Showdown hustle), 그 뒤 공격 스탯 체인(맹화류·근성·타오르는불꽃·방어측 몫)을 한 번 곱한다(8.3 D3-fix-97)
          attackTerm: modify4096(modify4096(Math.floor(attackTerm + 1e-9), c.hustleMultiplier), chain4096("other", abilityStatMultiplier, c.extraAttackStatMultiplier, 1 / defenseShares.attackStatShare)),
          ...(followUpHit ? { hitBondMultipliers: [1, c.attackerAbility!.followUpHitPowerMultiplier!] } : {}),
          defenseKey: c.defenseKey,
          defenseRankMultiplier: rankStageMultiplier(c.bulkDefenderStages[c.defenseKey]),
          baseMultiplier: chain4096(
            "power",
            (c.manualAbilityMultiplier ?? c.abilityOffenseMultiplier) / abilityStatMultiplier,
            c.rivalryMultiplier,
            c.extraOffenseMultiplier,
            itemBaseMultiplier,
            c.manualFieldMultiplier ?? c.autoFieldDamageMultiplier,
            1 / defenseShares.powerShare,
            c.effectiveMoveFinal.powerChainMultiplier ?? 1,
          ),
          bulkMultiplier: c.manualBulkMultiplier ?? (c.abilityDefense / c.finalDefenseMultiplier / defenseShares.attackStatShare / defenseShares.powerShare) * c.weatherDefenseMultiplier,
          weatherMultiplier: c.manualWeatherMultiplier ?? c.autoWeatherDamageMultiplier,
          critMultiplier: c.criticalApplies ? CRITICAL_DAMAGE_MULTIPLIER : 1,
          stabMultiplier: c.effectiveMoveFinal.type && c.attackTypesForStab.includes(c.effectiveMoveFinal.type) ? c.stabMultiplier : 1,
          typeEffectiveness: c.typeEffectiveness,
          // 화상(finalOffenseMultiplier)은 상성 직후 별도 단계, 나머지는 최종 보정 체인 한 번(8.3 D3-fix-6)
          burnMultiplier: c.finalOffenseMultiplier,
          finalMultiplier: chain4096(
            "final",
            itemFinalMultiplier,
            c.criticalApplies ? (c.attackerAbility?.critFinalMultiplier ?? 1) : 1,
            1 / c.screenMultiplier,
            useAutoDefense ? 1 / c.finalDefenseMultiplier : 1,
            useAutoDefense ? 1 / hpLost.finalMultiplier : 1,
            c.effectiveMove.bonusVsMinimize && c.defenderMinimized ? 2 : 1,
          ),
          firstHitFinalMultiplier: useAutoDefense ? hpLost.finalMultiplier / c.berryResult.bulkMultiplier : 1,
        }
      : undefined;

  c.chance = c.options.skipVerdict
    ? { verdict: "needs-3hit-plus", koChance: null }
    : judgeByIntegerDamage(c.damageParts, c.defenderRealStats[c.defenseKey], c.defenderRealStats.hp);
}

/** 결과를 모아 돌려준다 */
function collectResult(c: SlotMatchupCtx) {
  return {
    offensePower: c.offensePower,
    rawOffensePower: c.rawOffensePower,
    bulkPower: c.bulkPower,
    damageParts: c.damageParts,
    defenseStat: c.defenderRealStats[c.defenseKey],
    verdict: c.chance.verdict,
    berryBulkMultiplier: c.manualBulkMultiplier === undefined ? c.berryResult.bulkMultiplier : 1,
    berryAppliedMultiplier: c.manualBulkMultiplier === undefined ? c.berryHitsMultiplier : 1,
    criticalBlocked: c.critical && !c.criticalApplies ? true : undefined,
    koChance: c.chance.koChance,
    killingRolls: c.chance.killingRolls,
  };
}

/**
 * 파티 슬롯 두 개(공격측/방어측)와 기술 하나로 결정력·내구력·판정을 한번에 계산한다.
 * 실수치 계산, 메가폼, 타입 상성, 랭크 상태, 특성 배율(테크니션/적응력/모래의힘/두꺼운지방/
 * 메가런처/페어리스킨)까지 전부 엮는 조립 함수.
 * status 기술이거나 포켓몬을 찾을 수 없으면 null.
 */
export function evaluateSlotMatchup(
  attackerSlot: EvaluatorSlot,
  move: Move,
  defenderSlot: EvaluatorSlot,
  options: SlotMatchupOptions = {},
): SlotMatchupResult | null {
  const c = {} as SlotMatchupCtx;
  c.attackerSlot = attackerSlot;
  c.defenderSlot = defenderSlot;
  c.move = move;
  c.options = options;

  const attackerPokemon = getPokemon(c.attackerSlot.pokemonId);
  const defenderPokemon = getPokemon(c.defenderSlot.pokemonId);
  if (!attackerPokemon || !defenderPokemon) return null;
  c.attackerPokemon = attackerPokemon;
  c.defenderPokemon = defenderPokemon;
  if (c.move.category === "status" || c.move.category === null) return null;
  // move.power === null(자이로볼·바둥바둥·토해내기 등)은 여기서 바로 거르지 않는다 — 아래에서
  // 가변 위력을 확정해보고, 그래도 null이면 computeOffensePower가 null을 반환해 걸러진다.

  c.attackerStages = c.options.attackerStages === undefined ? NEUTRAL_STAGES : c.options.attackerStages;
  c.defenderStages = c.options.defenderStages === undefined ? NEUTRAL_STAGES : c.options.defenderStages;
  c.weather = c.options.weather;
  c.field = c.options.field;
  c.manualAbilityMultiplier = c.options.abilityMultiplier;
  c.itemMultiplier = c.options.itemMultiplier;
  c.manualWeatherMultiplier = c.options.weatherMultiplier;
  c.manualFieldMultiplier = c.options.fieldMultiplier;
  c.manualBulkMultiplier = c.options.bulkMultiplier;
  c.screen = c.options.screen;
  c.multiHitCount = c.options.multiHitCount;
  c.stockpileCount = c.options.stockpileCount;
  c.attackerHpFraction = c.options.attackerHpFraction;
  c.defenderHpIsFull = c.options.defenderHpIsFull;
  c.defenderHpFraction = c.options.defenderHpFraction === undefined ? 1 : c.options.defenderHpFraction;
  c.defenderHasStatusCondition = c.options.defenderHasStatusCondition;
  c.attackerStatus = c.options.attackerStatus;
  c.defenderStatus = c.options.defenderStatus;
  c.abilityHpFraction = c.options.abilityHpFraction;
  c.attackerMovesLast = c.options.attackerMovesLast;
  c.attackerTookDamageThisTurn = c.options.attackerTookDamageThisTurn;
  c.attackerMoveFailedLastTurn = c.options.attackerMoveFailedLastTurn;
  c.attackerStatLoweredThisTurn = c.options.attackerStatLoweredThisTurn;
  c.defenderDamagedThisTurn = c.options.defenderDamagedThisTurn;
  c.defenderMinimized = c.options.defenderMinimized;
  c.critical = c.options.critical === undefined ? false : c.options.critical;
  c.attackerTypeToMoveType = c.options.attackerTypeToMoveType;
  c.defenderItemConsumed = c.options.defenderItemConsumed;
  c.attackerRuntime = c.options.attackerRuntime;
  c.defenderRuntime = c.options.defenderRuntime;
  c.extraOffenseMultiplier = c.options.extraOffenseMultiplier === undefined ? 1 : c.options.extraOffenseMultiplier;
  c.extraAttackStatMultiplier = c.options.extraAttackStatMultiplier ?? 1;
  c.finalOffenseMultiplier = c.options.finalOffenseMultiplier === undefined ? 1 : c.options.finalOffenseMultiplier;
  resolveFormsAndAbilities(c);
  resolveVariablePowerMove(c);
  c.stagesForDamage = damageStages(c.attackerAbility, c.defenderAbility, c.move, c.attackerStages, c.defenderStages);
  {
    const r = computeOffense(c);
    if (r) return r.value;
  }
  computeBulk(c);
  buildDamageParts(c);
  return collectResult(c);
}

/**
 * 정수 데미지 공식(난수표와 같은 값)으로 낸 판정 배지. 다단히트는 타별 독립 난수의 정확한 격파 확률(2.5 D4-a·D5).
 * 위력이 없거나 면역이면 3타 이상(null).
 */
function judgeByIntegerDamage(parts: DamageParts | undefined, defenseStat: number, hp: number): MatchupChance {
  const ko = parts ? koChanceByUses(parts, defenseStat, hp) : null;
  if (!ko) return { verdict: "needs-3hit-plus", koChance: null };
  if (ko.probability === 1) return { verdict: ko.uses === 1 ? "guaranteed-1hit" : "guaranteed-2hit", koChance: 1 };
  if (ko.uses === 2) return { verdict: "random-2hit", koChance: ko.probability };
  // 단타만 "16난수 중 n개"로 센다(다단히트는 난수가 타마다 독립이라 16개로 환원되지 않는다)
  const single = parts!.hitPowers.length === 1;
  return {
    verdict: "random-1hit",
    koChance: ko.probability,
    killingRolls: single ? [Math.round(ko.probability * DAMAGE_ROLL_STEP_COUNT), DAMAGE_ROLL_STEP_COUNT] : undefined,
  };
}

/** 급소 랭크 처리: positive = 음수 랭크를 0으로(공격 쪽), negative = 양수 랭크를 0으로(방어 쪽) */
function clampStages(stages: StatStages, keep: "positive" | "negative"): StatStages {
  const out = { ...stages };
  for (const key of Object.keys(out) as (keyof StatStages)[]) {
    out[key] = keep === "positive" ? Math.max(0, out[key]) : Math.min(0, out[key]);
  }
  return out;
}

/**
 * 조건부 ×2(conditionalDoublePower) 판정 — evaluateSlotMatchup·computeSoloOffensePower 공용. 매치업 페이지 정책(§3 증분 C·B-3):
 *  - user-has-no-item(애크러뱃): 지닌 도구를 알고 있으니 실제로 판정
 *  - 상태이상 조건(ver.1.9): 넘겨받은 상태이상으로 판정(생략하면 상태이상 없음)
 *  - 이력 조건(ver.1.9 — 가정 토글, 생략하면 기본 위력): 보복(attackerMovesLast)·눈사태(attackerTookDamageThisTurn)·
 *    분함의발구르기·열불내기(attackerMoveFailedLastTurn)·분풀이(attackerStatLoweredThisTurn)·승부굳히기(defenderDamagedThisTurn)
 */
function conditionalPowerDoubled(
  move: Move,
  ctx: {
    attackerHasItem: boolean;
    attackerStatus?: StatusCondition | null;
    defenderStatus?: StatusCondition | null;
    defenderHasStatusCondition?: boolean;
    attackerMovesLast?: boolean;
    attackerTookDamageThisTurn?: boolean;
    attackerMoveFailedLastTurn?: boolean;
    attackerStatLoweredThisTurn?: boolean;
    defenderDamagedThisTurn?: boolean;
  },
): boolean {
  const cond = move.conditionalDoublePower;
  const { attackerStatus, defenderStatus } = ctx;
  return (
    (cond === "user-stat-lowered-this-turn" && !!ctx.attackerStatLoweredThisTurn) ||
    (cond === "user-move-failed-last-turn" && !!ctx.attackerMoveFailedLastTurn) ||
    (cond === "target-damaged-this-turn" && !!ctx.defenderDamagedThisTurn) ||
    (cond === "took-damage-this-turn" && !!ctx.attackerTookDamageThisTurn) ||
    (cond === "user-has-no-item" && !ctx.attackerHasItem) ||
    (cond === "user-status-burn-poison-paralysis" &&
      (attackerStatus === "burn" || attackerStatus === "poison" || attackerStatus === "badly-poisoned" || attackerStatus === "paralysis")) ||
    (cond === "target-status-poisoned" && (defenderStatus === "poison" || defenderStatus === "badly-poisoned")) ||
    (cond === "target-has-status" && (!!defenderStatus || !!ctx.defenderHasStatusCondition)) ||
    (cond === "moves-after-target" && !!ctx.attackerMovesLast)
  );
}

interface SoloOffensePowerOptions {
  attackerStages?: StatStages;
  multiHitCount?: number;
  stockpileCount?: number;
  weather?: WeatherKind;
  field?: FieldKind;
  /** ver.1.9 가정 토글 — evaluateSlotMatchup의 같은 이름 옵션과 같은 뜻 */
  attackerHpFraction?: number;
  abilityHpFraction?: number;
  attackerStatus?: StatusCondition | null;
  attackerMovesLast?: boolean;
  attackerTookDamageThisTurn?: boolean;
  attackerMoveFailedLastTurn?: boolean;
  attackerStatLoweredThisTurn?: boolean;
  /** ver.1.9 6-2 — 급소 가정(음수 공격 랭크 무시·×1.5, 스나이퍼 2.25). 상대가 없으니 방어측 랭크·벽·급소 방지 특성은 모른다 */
  critical?: boolean;
  /** 2.2 F1 — evaluateSlotMatchup의 attackerTypeToMoveType과 같은 뜻 */
  attackerTypeToMoveType?: boolean;
  extraOffenseMultiplier?: number;
  extraAttackStatMultiplier?: number;
  /** 최종 보정 단계 공격측 배율(화상) — SlotMatchupOptions.finalOffenseMultiplier와 같은 뜻 */
  finalOffenseMultiplier?: number;
}

/**
 * ver.1.3 §4 — 상대를 아직 안 골랐을 때, 공격측 정보만으로 계산 가능한 결정력(자속·랭크·특성·
 * 도구·날씨·필드는 반영, 상대 타입 상성은 제외 — 상대가 없으니 낼 수 없다)을 evaluateSlotMatchup과
 * 같은 하위 재료로 계산한다. 상대의 실능치·타입·몸무게가 있어야만 뜻이 있는 기술
 * (usesTargetAttackStat인 속임수, gyroBallPower인 자이로볼)은 null을 반환 — 그 경우 UI가
 * "상대가 있어야 계산 가능"으로 안내한다. weightRatioPower·targetAbsoluteWeightPower(헤비봄버 등)는
 * 상대 몸무게를 몰라 evaluateSlotMatchup의 "정보 부족" 기본값(WEIGHT_MOVE_FALLBACK_POWER)을 쓴다.
 * status 기술이거나 포켓몬을 찾을 수 없으면 null.
 */
export function computeSoloOffensePower(
  attackerSlot: EvaluatorSlot,
  move: Move,
  options: SoloOffensePowerOptions = {},
): number | null {
  const attackerPokemon = getPokemon(attackerSlot.pokemonId);
  if (!attackerPokemon) return null;
  if (move.category === "status" || move.category === null) return null;
  if (move.usesTargetAttackStat || move.gyroBallPower) return null;

  const {
    attackerStages = NEUTRAL_STAGES,
    weather,
    field,
    multiHitCount,
    stockpileCount,
    attackerHpFraction,
    abilityHpFraction,
    attackerStatus,
    attackerMovesLast,
    attackerTookDamageThisTurn,
    attackerMoveFailedLastTurn,
    attackerStatLoweredThisTurn,
    critical = false,
    attackerTypeToMoveType,
    extraOffenseMultiplier = 1,
    extraAttackStatMultiplier = 1,
    finalOffenseMultiplier = 1,
  } = options;

  const attackerForm = getEffectiveForm(attackerPokemon, attackerSlot);
  const attackerAbility = attackerSlot.ability ? getAbility(attackerSlot.ability) : undefined;
  const critMultiplier = critical ? CRITICAL_DAMAGE_MULTIPLIER * (attackerAbility?.critFinalMultiplier ?? 1) : 1;

  const effectiveWeather = attackerAbility?.negatesWeather ? undefined : weather;

  // 기분파(캐스퐁): 상대 없이도 자기 타입은 유효 날씨 기준으로 갱신할 수 있다.
  if (attackerAbility?.weatherFormChange) {
    const map: Partial<Record<WeatherKind, PokemonType>> = { 쾌청: "불꽃", 비: "물", 눈: "얼음" };
    attackerForm.types = [(effectiveWeather && map[effectiveWeather]) || "노말"];
  }

  const attackerRealStats = computeRealStats(attackerForm.baseStats, attackerSlot.points, attackerSlot.nature);


  const attackerItem = attackerSlot.item ? getItem(attackerSlot.item) : undefined;

  let variablePowerMove: Move = move;
  const speciesTypedType = move.typeByUserSpecies?.[attackerSlot.pokemonId];
  if (speciesTypedType) variablePowerMove = { ...variablePowerMove, type: speciesTypedType };

  // 셸암즈: 상대 실능치 없이도 물리/특수 둘 다 attacker 기준으로 내보고 큰 쪽으로 고정(동점이면 물리)
  // — evaluateSlotMatchup과 동일 정책. resolveAttackStat은 usesTargetAttackStat이 아닌 한 defenderRealStats를
  // 쓰지 않으니 여기서도 결과는 같다.
  if (move.dynamicCategoryByHigherDamage) {
    const dmgOpts = { attackerStages, stabMultiplier: 1.5 };
    const phys =
      computeOffensePower(attackerRealStats, attackerForm.types, { ...variablePowerMove, category: "physical" }, dmgOpts) ?? 0;
    const spec =
      computeOffensePower(attackerRealStats, attackerForm.types, { ...variablePowerMove, category: "special" }, dmgOpts) ?? 0;
    const resolvedCategory = phys >= spec ? "physical" : "special";
    variablePowerMove = {
      ...variablePowerMove,
      category: resolvedCategory,
      makesContact: resolvedCategory === "physical",
    };
  }

  if (move.reversalPower) {
    variablePowerMove = { ...variablePowerMove, power: reversalPowerFromHp(attackerHpFraction ?? 1, 1) };
  } else if (move.userHpScaledPower) {
    variablePowerMove = { ...variablePowerMove, power: userHpScaledPowerValue(move.userHpScaledPower, attackerHpFraction ?? 1) };
  } else if (move.powerFromPositiveStages) {
    const { base, perStage } = move.powerFromPositiveStages;
    variablePowerMove = { ...variablePowerMove, power: positiveStagesPowerValue(attackerStages, base, perStage) };
  } else if (move.spitUpPower) {
    const stacks = Math.max(0, Math.min(3, stockpileCount ?? 3));
    variablePowerMove = { ...variablePowerMove, power: stacks * 100 };
  } else if (move.weightRatioPower || move.targetAbsoluteWeightPower) {
    variablePowerMove = { ...variablePowerMove, power: WEIGHT_MOVE_FALLBACK_POWER };
  }

  if (
    variablePowerMove.power !== null &&
    conditionalPowerDoubled(variablePowerMove, {
      attackerHasItem: !!attackerItem,
      attackerStatus,
      attackerMovesLast,
      attackerTookDamageThisTurn,
      attackerMoveFailedLastTurn,
      attackerStatLoweredThisTurn,
    })
  ) {
    variablePowerMove = { ...variablePowerMove, power: variablePowerMove.power * 2 };
  }

  // 솔라빔·솔라블레이드: 비·모래바람·눈에서만 위력 절반 — evaluateSlotMatchup과 동일(8.3 D3-fix-22).
  let preSolarPower: number | undefined;
  if (variablePowerMove.power !== null && solarPowerHalved(variablePowerMove, effectiveWeather, attackerAbility?.treatsOwnWeatherAsSun)) {
    preSolarPower = variablePowerMove.power;
    variablePowerMove = { ...variablePowerMove, powerChainMultiplier: 0.5 };
  }

  const weatherBall = applyWeatherBall(variablePowerMove, effectiveWeather);
  const weatherBallMove: Move = { ...variablePowerMove, type: weatherBall.type, power: weatherBall.power };

  const fieldPulse = applyFieldPulse(weatherBallMove, field);
  const fieldPowerMultiplier = getFieldPowerMultiplier(weatherBallMove, field);
  const fieldAdjustedMove: Move = {
    ...weatherBallMove,
    type: fieldPulse.type,
    power: fieldPulse.power === null ? null : Math.round(fieldPulse.power * fieldPowerMultiplier),
  };

  // 상대 정보(타입/특성/도구)가 없으니 전부 "없음"으로 넘긴다 — abilityOffenseMultiplier·stabMultiplier는
  // 공격측 정보만으로 정해지니 그대로 유효하다.
  const { effectiveMove, abilityOffenseMultiplier: contextAbilityOffense, stabMultiplier } = resolveMoveContext(
    attackerAbility,
    fieldAdjustedMove,
    [],
    undefined,
    { weather: effectiveWeather, field, attackerHpFraction: abilityHpFraction ?? attackerHpFraction, attackerStatus, attackerItem, attackerSpeciesId: attackerSlot.pokemonId ?? undefined, attackerSlowStartOver: attackerSlot.slowStartOverAssumed },
  );
  // 테크니션은 솔라빔 반감보다 먼저 판정(evaluateSlotMatchup과 같게, 8.3 D3-fix-65)
  const abilityOffenseMultiplier =
    preSolarPower === undefined
      ? contextAbilityOffense
      : contextAbilityOffense * (powerConditionedOffenseMultiplier(attackerAbility, preSolarPower) / powerConditionedOffenseMultiplier(attackerAbility, fieldAdjustedMove.power));

  const effectiveMoveWithHits = (() => {
    if (move.multiHitPowers && multiHitCount) {
      return {
        ...effectiveMove,
        power: move.multiHitPowers.slice(0, multiHitCount).reduce((sum, p) => sum + p, 0),
      };
    }
    if (
      move.minHits !== undefined &&
      move.maxHits !== undefined &&
      multiHitCount &&
      effectiveMove.power !== null
    ) {
      const clampedHits = Math.max(move.minHits, Math.min(move.maxHits, multiHitCount));
      return { ...effectiveMove, power: effectiveMove.power * clampedHits };
    }
    return effectiveMove;
  })();

  const followUpMultiplier = attackerAbility?.followUpHitPowerMultiplier;
  const effectiveMoveFinal =
    followUpMultiplier !== undefined &&
    !move.multiHitPowers &&
    move.minHits === undefined &&
    move.fixedDamage === undefined &&
    effectiveMoveWithHits.power !== null
      ? {
          ...effectiveMoveWithHits,
          power:
            effectiveMoveWithHits.power +
            Math.round(effectiveMoveWithHits.power * followUpMultiplier),
        }
      : effectiveMoveWithHits;

  // typeEffectiveness는 상대가 없으니 중립(1)로 고정 — 상대 타입에 따라서만 조건이 붙는 도구
  // (익스퍼트벨트 등)는 여기선 보너스가 안 붙는다(정확한 정보가 없으니 과대평가하지 않는 쪽).
  const autoItemMultiplier = getItemOffenseMultiplier(attackerItem, effectiveMove, 1, 1);
  const autoWeatherDamageMultiplier = getWeatherDamageMultiplier(effectiveWeather, effectiveMove.type);
  const autoFieldDamageMultiplier = getFieldDamageMultiplier(field, effectiveMove.type, undefined, undefined, effectiveMove.weakenedByGrassyTerrain);

  const hustleMultiplier =
    effectiveMoveFinal.category === "physical" && attackerAbility?.hustleAttackMultiplier !== undefined
      ? attackerAbility.hustleAttackMultiplier
      : 1;

  return computeOffensePower(attackerRealStats, offenseTypes(attackerForm.types, attackerAbility, effectiveMoveFinal, attackerTypeToMoveType), effectiveMoveFinal, {
    abilityMultiplier: abilityOffenseMultiplier * hustleMultiplier * extraOffenseMultiplier * extraAttackStatMultiplier * finalOffenseMultiplier * critMultiplier,
    itemMultiplier: autoItemMultiplier,
    weatherMultiplier: autoWeatherDamageMultiplier,
    fieldMultiplier: autoFieldDamageMultiplier,
    attackerStages: critical ? clampStages(attackerStages, "positive") : attackerStages,
    stabMultiplier,
  });
}

interface SpeedMatchupResult {
  /** 스피드 랭크까지 반영한 실효 스피드 (반올림 전) */
  attackerSpeed: number;
  defenderSpeed: number;
  /** 우선도가 같다는 전제에서 어느 쪽이 먼저 움직이는지. 완전 동속이면 "tie" */
  firstMover: "attacker" | "defender" | "tie";
  /** 트릭룸 가정이 켜져 순서가 뒤집힌 상태로 판정했으면 true (UI 표기용) */
  trickRoom: boolean;
}

interface SpeedMatchupOptions {
  weather?: WeatherKind;
  /** 곡예(Unburden) 발동 후라고 가정 — 해당 측 스피드 2배 */
  attackerUnburden?: boolean;
  defenderUnburden?: boolean;
  /** 상태이상이라고 가정 — 마비면 해당 측 스피드 0.5배, 속보 특성이면 어떤 상태이상이든 ×1.5(엔진 computeTurnOrderSpeed와 같은 speedStat 공용 함수) */
  attackerStatus?: StatusCondition | null;
  defenderStatus?: StatusCondition | null;
  /** 순풍이 불고 있다고 가정 — 해당 측 스피드 2배(엔진 computeTurnOrderSpeed 미러, 3.1 C2-c 스피드 역산용) */
  attackerTailwind?: boolean;
  defenderTailwind?: boolean;
  /** 필드 — 서핑테일 같은 필드 스피드 특성(엔진 fieldSpeedMultiplier 미러). 기본은 없음 */
  field?: FieldKind;
  /** 트릭룸이 걸려 있다고 가정 — 우선도가 같을 때 느린 쪽이 먼저 움직인다(동속은 그대로 랜덤) */
  trickRoom?: boolean;
  /** 누적된 랭크 상태. 기본은 전부 0랭크 */
  attackerStages?: StatStages;
  defenderStages?: StatStages;
}

/**
 * 양쪽 슬롯의 실효 스피드를 비교해 어느 쪽이 먼저 움직이는지 판정한다(Phase 6.5 §2).
 * 배틀 엔진의 runTurn 스피드 공식(realStats.spe × 도구배율 × 날씨특성배율 × 마비 0.5배 ×
 * 곡예 2배, 그 뒤 스피드 랭크 반영)을 그대로 미러한다. 마비·트릭룸은 매치업 페이지에 상태 개념이
 * 없어 "가정 토글"(options.attackerStatus 등)로만 들어온다. 선제공격손톱은 랜덤이라 반영하지 않는다.
 * 포켓몬을 찾을 수 없으면 null.
 */
export function evaluateSpeedMatchup(
  attackerSlot: EvaluatorSlot,
  defenderSlot: EvaluatorSlot,
  options: SpeedMatchupOptions = {},
): SpeedMatchupResult | null {
  const attackerPokemon = getPokemon(attackerSlot.pokemonId);
  const defenderPokemon = getPokemon(defenderSlot.pokemonId);
  if (!attackerPokemon || !defenderPokemon) return null;

  const {
    weather,
    attackerUnburden,
    defenderUnburden,
    attackerStatus,
    defenderStatus,
    attackerTailwind,
    defenderTailwind,
    field,
    trickRoom = false,
    attackerStages = NEUTRAL_STAGES,
    defenderStages = NEUTRAL_STAGES,
  } = options;

  const abilityFor = (slot: EvaluatorSlot) => (slot.ability ? getAbility(slot.ability) : undefined);
  const attackerAbility = abilityFor(attackerSlot);
  const defenderAbility = abilityFor(defenderSlot);
  // 날씨부정: 양쪽 중 누구든 이 특성이면 날씨 스피드 배율(엽록소 등)을 무시한다.
  const weatherForSpeed =
    attackerAbility?.negatesWeather || defenderAbility?.negatesWeather ? undefined : weather;

  const speedOf = (
    slot: EvaluatorSlot,
    pokemon: NonNullable<ReturnType<typeof getPokemon>>,
    stages: StatStages,
    unburden: boolean,
    status: StatusCondition | null,
    tailwind: boolean,
  ): number => {
    const form = getEffectiveForm(pokemon, slot);
    const realStats = computeRealStats(form.baseStats, slot.points, slot.nature);
    const item = slot.item ? getItem(slot.item) : undefined;
    const ability = slot.ability ? getAbility(slot.ability) : undefined;
    // 엔진 computeTurnOrderSpeed와 같은 공용 함수(8.3 D3-fix-12): 랭크 floor → 4096 체인 → 마비 체인 뒤 floor
    return computeSpeedWithEffects({ realSpe: realStats.spe, stage: stages.spe, ability, item, status, weather: weatherForSpeed, field, unburdenActive: unburden, tailwind, slowStartOver: slot.slowStartOverAssumed });
  };

  const attackerSpeed = speedOf(attackerSlot, attackerPokemon, attackerStages, !!attackerUnburden, attackerStatus ?? null, !!attackerTailwind);
  const defenderSpeed = speedOf(defenderSlot, defenderPokemon, defenderStages, !!defenderUnburden, defenderStatus ?? null, !!defenderTailwind);

  // 시간벌기: 우선도가 같다는 전제에서 한쪽만 "항상 마지막"이면 스피드 무관하게 그쪽이 나중.
  const attackerStall = !!attackerAbility?.movesLastInPriorityBracket;
  const defenderStall = !!defenderAbility?.movesLastInPriorityBracket;

  let firstMover: SpeedMatchupResult["firstMover"];
  if (attackerStall !== defenderStall) {
    firstMover = attackerStall ? "defender" : "attacker";
  } else if (attackerSpeed === defenderSpeed) {
    firstMover = "tie";
  } else {
    const attackerFaster = attackerSpeed > defenderSpeed;
    // 트릭룸이면 비교 방향만 뒤집힌다(turnOrder.compareTurnOrder와 동일).
    firstMover = (trickRoom ? !attackerFaster : attackerFaster) ? "attacker" : "defender";
  }

  return { attackerSpeed, defenderSpeed, firstMover, trickRoom };
}
