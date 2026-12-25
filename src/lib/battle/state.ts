import { type Move } from "@/types/move";
import { isUncopyableAbility } from "./abilityChange";
import { type WeatherKind } from "@/types/weather";
import { type FieldKind } from "@/types/field";
import { type PokemonType } from "@/types/pokemon-type";
import { type PokemonGender, type StanceChangeForms } from "@/types/pokemon";
import { type DropReactionRise, type FighterKey, type HazardKind, type HazardState } from "@/types/battle";
import { BATTLE_STAT_KEYS, NEUTRAL_ACCURACY_STAGES, NEUTRAL_CRIT_STAGE, NEUTRAL_STAGES, type AccuracyEvasionKey, type AccuracyEvasionStages, type BattleStatKey, type CritStage, type StatStages } from "@/types/battleStats";
import { NO_STATUS_CONDITION, NO_VOLATILE_CONDITIONS, type StatusCondition, type StatusConditionState, type VolatileConditionState } from "@/types/status";
import { type Ability } from "@/types/ability";
import { getAbility, getItem, getMove, getPokemon } from "@/lib/data";
import { isOwnMegaStone } from "@/lib/itemEffects";
import { eulReul, eunNeun, iGa, roEuro } from "@/lib/josa";
import { STAT_LABELS } from "@/lib/statLabels";
import { applyRankStage } from "@/lib/battlePower";
import { findMegaFormByStone, getEffectiveForm, getEffectiveGender } from "@/lib/pokemonForm";
import { computeRealStats } from "@/lib/statCalculator";
import { computeSpeedWithEffects } from "@/lib/speedStat";
import { applyStageDelta, clampStagesToNonNegative, dropGains } from "@/lib/statStages";
import { CONFUSION_SELF_HIT_POWER, hasVolatile } from "@/lib/volatileConditions";
import { getEffectiveness } from "@/lib/typeEffectiveness";
import { FIELD_DURATION, FIELD_ENTRY_ANNOUNCEMENT } from "@/lib/fieldEffects";
import { resolveEffectiveDefenderAbility } from "@/lib/abilityModifiers";
import { type BaseStats } from "@/types/stats";
import { type EvaluatorSlot } from "@/lib/matchupEvaluator";
import { withAccStage } from "@/lib/accuracyCrit";
import { dropReactionText } from "@/lib/battleLogText";
import { applyIntimidateWithReaction, computeIllusionTarget, finishEntryBundle, triggerTerrainSeeds } from "./switching";

/** 트릭룸 지속 턴 수. 필드(FIELD_DURATION)와 같은 5턴 */
export const TRICK_ROOM_DURATION = 5;
/** 원더룸·매직룸·중력·전자부유 지속 턴(트랙 M4, 쓴 턴 포함) */
export const WONDER_ROOM_DURATION = 5;
export const MAGIC_ROOM_DURATION = 5;
export const GRAVITY_DURATION = 5;
export const MAGNET_RISE_DURATION = 5;

/** 날씨 기본 지속 턴 수(뜨거운바위 등 맞는 바위를 지녔으면 +3 = 8턴) */
export const WEATHER_DURATION = 5;

/** 리플렉터/빛의장막 기본 지속 턴 수(빛의점토를 지녔으면 +3 = 8턴) */
export const SCREEN_DURATION = 5;

/**
 * 록블라스트류(2~5회, multiHitPowers 없는 다단히트)의 타수를 확률표대로 뽑는다.
 * 록블라스트/독침/봉인구슬 등 moves.json에 이미 적힌 확률(2/3회 각 35%, 4/5회 각 15%) 기준.
 * minHits===maxHits(더블어택 등 고정 2타)면 확률 없이 그대로 그 값을 쓴다.
 * 2~5 외의 범위는 지금 로스터에 없어서, 혹시 생기면 균등분포로 근사한다(문서에 기록).
 */
export function rollMultiHitCount(minHits: number, maxHits: number, random: () => number): number {
  if (minHits === maxHits) return minHits;
  if (minHits === 2 && maxHits === 5) {
    const r = random();
    if (r < 0.35) return 2;
    if (r < 0.7) return 3;
    if (r < 0.85) return 4;
    return 5;
  }
  const range = maxHits - minHits + 1;
  return minHits + Math.floor(random() * range);
}

/** 혼란 자멸 데미지 계산용 가짜 기술. 타입 없음(자속 안 붙음)·물리·위력 40으로 자기 자신을 타격한다 */
export const CONFUSION_SELF_HIT_MOVE: Move = {
  id: "__confusion_self_hit__",
  name: "혼란 자멸",
  type: null,
  category: "physical",
  power: CONFUSION_SELF_HIT_POWER,
  accuracy: null,
  pp: 0,
  priority: 0,
  effect: "혼란 상태에서 스스로에게 가하는 데미지",
};

/** 교체한 쪽의 이번 턴 행동을 대신하는 센티넬 기술 id(runTurn). 교체한 쪽은 기술을 쓰지 않는다. */
export const SWITCH_PASS_MOVE_ID = "__switch_pass__";
/** 이번 턴 이 행동 뒤에 남은 행동이 없는가(Showdown !queue.willAct()) — 방어류 실패와 변환자재·리베로 발동이 같이 쓴다. 지휘로 끼운 행동은 movesSecond가 늘 참이라 따로 본다(8.3 D3-fix-117 D5) */
export function isLastToAct(c: { instructed?: { actionsRemain: boolean }; movesSecond: boolean; defenderMove: Move }): boolean {
  return c.instructed ? !c.instructed.actionsRemain : c.movesSecond || c.defenderMove.id === SWITCH_PASS_MOVE_ID;
}

/**
 * 발버둥. 4개 기술 PP가 전부 0이 되면 자동으로 나가는 비상 기술이라 moves.json에는 없다(사용자 확인).
 * ???타입(=type null → resolveMoveContext/computeDamage가 이미 null-safe해서 자속·상성 없이 항상 등배로 처리됨)·
 * 물리·위력 50·필중(accuracy null). pp는 실제로 소모 관리하지 않으므로(remainingPp에 키가 없어 자동으로
 * 스킵됨) 의미상 최댓값만 채워둔 값 — 임의로 1로 정하지 않아도 된다는 요청 그대로 반영.
 */
export const STRUGGLE_MOVE: Move = {
  id: "__struggle__",
  name: "발버둥",
  type: null,
  category: "physical",
  power: 50,
  accuracy: null,
  pp: 1,
  priority: 0,
  makesContact: true,
  effect: "사용할 수 있는 기술이 없을 때 자동으로 사용된다. 필중이며, 사용자는 최대 HP의 1/4만큼 반동 데미지를 입는다.",
};

/** 시뮬레이터 안에서 한 포켓몬이 갖는 전체 상태. 파티 슬롯(정적 정보) + 배틀 중 바뀌는 값들 */
export interface BattleFighterState {
  slot: EvaluatorSlot;
  types: PokemonType[];
  /**
   * 실제로 판정에 쓰는 성별(getEffectiveGender로 등장 시점에 한 번만 계산 — 배틀 중 바뀌지
   * 않는다). 무성별 종은 null. 헤롱헤롱(매혹)·헤롱헤롱바디가 이성 관계를 확인할 때 쓴다.
   */
  gender: PokemonGender | null;
  /**
   * 실제로 판정에 쓰는 특성 id. 배틀 시작 시엔 slot.ability 그대로(메가스톤을 들었어도 아직
   * 메가진화를 선언하지 않았으면 기본 특성 — ver.1.6). 턴 중 메가진화를 실제로 선언하면
   * applyMegaEvolution이 이 필드를 그 메가폼 고유 특성으로 바꿔치운다(메가리자몽Y=가뭄,
   * 메가리자몽X=단단한발톱 등) — slot.ability는 그대로 두고 이 필드만 갈아치운다.
   */
  effectiveAbilityId: string | null;
  realStats: BaseStats;
  currentHp: number;
  maxHp: number;
  stages: StatStages;
  /** 이번 행동·턴 중 도구가 발동해 쌓인 로그 줄(약점보험) — 행동 끝·턴 종료에 비워 찍는다 */
  itemLines?: string[];
  accuracyStages: AccuracyEvasionStages;
  critStage: CritStage;
  /** 주 상태이상(화상/독/맹독/마비/잠듦/얼음). 한 번에 하나만 */
  status: StatusConditionState;
  /** 행동방해류(풀죽음/반동/혼란). 주 상태이상과 별도 축이라 여러 개 동시에 걸릴 수 있다 */
  volatile: VolatileConditionState;
  /** move id → 남은 PP */
  remainingPp: Record<string, number>;
  /**
   * 공중날기 등 2턴 차지 기술(Move.chargeTurn)의 준비 턴을 쓰는 중이면 그 기술 id.
   * 다음 턴 이 기술이 선택 여부와 무관하게 자동으로 재실행되고, chargeHideType이 있으면
   * bypassesHiding 예외 기술 외엔 전부 빗나간다(무적). 준비 중이 아니면 undefined.
   */
  chargingMoveId?: string;
  /** 직전에 고른 기술 id(잠꼬대·흉내쟁이는 그 자신 — Showdown pokemon.lastMove). 트집·사슬묶기·앙코르·원한이 본다. 없으면 아직 없음 */
  lastMoveId?: string;
  /** streakMoveId와 같은 기술을 몇 번 연속으로 썼는지(첫 사용=1). 메트로놈 배율 계산에 쓴다 */
  lastMoveStreak?: number;
  /** 메트로놈 도구 연속 판정용 — 실제로 나간 기술(잠꼬대·흉내쟁이가 부른 기술) id. lastMoveId는 고른 기술이다(8.3 D3-fix-101) */
  streakMoveId?: string;
  /** 직전 턴 행동이 성공이 아니었다 — 메트로놈 연속 횟수를 끊는다(8.6 A2, Showdown moveLastTurnResult) */
  streakBroken?: boolean;
  /** 비축하기(Stockpile) 스택(0~3). 토해내기가 위력·랭크 소비에 쓴다. */
  stockpileCount?: number;
  /** 비축하기로 방어·특방이 실제로 바뀐 횟수(Showdown stockpile effectState.def/spd, Gen 7+). 되돌릴 때 이 횟수만큼 −1을 특성 보정과 함께 건다(8.3 D3-fix-113) */
  stockpileStages?: { def: number; spd: number };
  /** 질투의불꽃 판정용 — 이번 턴이 시작된 시점의 랭크 스냅샷. runTurn이 매 턴 갱신한다. */
  statStagesAtTurnStart?: StatStages;
  /**
   * 이번 배틀에서 실제로 "행동을 개시한" 기술 id 모음(명중/빗나감 무관). 비장의무기
   * (usageCondition: "all-other-moves-used") 사용 가능 판정에 쓴다.
   */
  usedMoveIds?: Record<string, true>;
  /** 8.3 D3-fix-87: 작아지기 휘발성(Showdown minimize) — 교체로 나가면 지운다. 누르기 등(bonusVsMinimize) 최종 피해 ×2·필중 */
  minimized?: boolean;
  /**
   * 이번 턴에 실제 HP로 받은 데미지를 카테고리별로 누적한다(미러코트/카운터용, F-1). 매 턴 시작 시
   * runTurn이 0으로 초기화한다. 대타로 흡수된 데미지는 포함하지 않는다.
   */
  damageTakenThisTurn?: { physical: number; special: number };
  /** 힘껏펀치를 고른 턴: focusing = 집중 중, lost = 쓰기 전에 몸에 피해를 받아 집중이 흐트러짐. 매 턴 시작에 지운다 */
  focusPunch?: "focusing" | "lost";
  /**
   * 멸망의노래 카운트(F-4). 걸리면 3, 매 턴 종료 시 로그를 찍고 1씩 줄어들며, 0에서 다음 감소
   * 시점에 HP가 0이 된다. undefined면 안 걸린 상태.
   */
  perishCount?: number;
  /** 나무열매(카리열매 등)처럼 대전 중 1회만 발동하는 지닌 도구를 이미 썼으면 true */
  itemConsumed?: boolean;
  /**
   * 배틀 중 실제로 지닌 도구 id. slot.item(파티 원본, 절대 안 바뀜)과 분리된 런타임 상태로,
   * 매지션(도구 강탈)·곡예(도구 상실 감지)가 도입되면서 "지금 이 순간 실제로 지닌 도구"를
   * 표현할 축이 필요해 신설했다. createFighterState에서 slot.item으로 초기화되고, 이후
   * 도구가 1회용 효과로 소모되거나(consumeItem 헬퍼) 매지션에게 빼앗기면 null이 된다.
   * attackerItem/defenderItem 등 전투 중 도구 효과를 읽는 모든 지점은 slot.item이 아니라
   * 이 필드를 기준으로 삼는다(단, 매치업 페이지의 1턴 스냅샷은 예외 — 이전 턴이 없으니
   * slot.item을 그대로 쓴다).
   */
  currentItemId: string | null;
  /**
   * 곡예: 도구를 잃은 순간 한 번 켜지면 배틀이 끝날 때까지 계속 유지되는 플래그(ownMoveTypeBoosts와
   * 같은 패턴) — 이후 스피드 계산에서 이 값이 true면 항상 2배를 곱한다. 본가는 "교체하기 전까지"
   * 유지고 교체하면 초기화되지만, 이 시뮬레이터는 교체가 없는 1v1이라 "배틀 끝까지"로 취급해도
   * 동일하다(Ability.doublesSpeedOnItemLoss 참고).
   */
  unburdenActive?: boolean;
  /** 슬로스타트 남은 턴. 없으면 5(아직 안 셈), 0이면 끝남. 특성을 잃거나 물러나면 지운다 */
  slowStartTurnsLeft?: number;
  /** 유대변화를 이미 썼다(배틀 1회 — 교체해도 유지) */
  bondTriggered?: boolean;
  /** 실제로 나간 마지막 기술의 최종 타입(텍스처2). 타입 없는 기술이면 null, 나온 뒤 안 썼으면 undefined */
  lastMoveUsedType?: PokemonType | null;
  /**
   * 총대장: 등장할 때 센 "쓰러진 같은 편 수"(Ability.powerBoostPerFaintedAlly.maxCount로 상한).
   * 물러나면 초기화되고, 다시 등장하면 그 시점 기준으로 새로 센다. 0/undefined면 배율 없음.
   */
  supremeOverlordCount?: number;
  /**
   * 탈(Disguise): 배틀 중 이 특성으로 한 번이라도 데미지를 무효화했으면(=탈이 벗겨졌으면) true —
   * unburdenActive와 같은 패턴으로 배틀 끝까지 유지되는 플래그. 이후로는 정상적으로 데미지를 받는다.
   */
  disguiseBroken?: boolean;
  /**
   * 일루전(Illusion, 조로아크류): 위장 중이면 위장 대상 포켓몬의 종 id. 등장 시 세팅되고
   * (파티 마지막 슬롯 = 자신 아님·안 쓰러짐), 기술 데미지를 받는 순간 undefined로 풀린다(§6-1).
   * 타입·실능·특성 계산엔 전혀 영향을 주지 않는다 — UI 이름/아이콘 표시에만 쓴다.
   */
  illusionAs?: string;
  /**
   * 메가진화(백로그 §4): 장착한 메가스톤 item id. 있으면 이 포켓몬은 배틀 시작 시 기본 폼으로
   * 나오고(굳히지 않음), 턴에 메가진화를 선언하면 그 턴 행동 전에 폼이 바뀐다.
   */
  megaStone?: string;
  /** 이 배틀에서 이미 메가진화했으면 true. 교체로 물러났다 다시 나와도 유지(본가 규칙). */
  hasMegaEvolved?: boolean;
  /**
   * 변신(Move.transformsIntoTarget)·괴짜(Ability.transformsIntoOpponentOnEntry, 교체 등장 포함
   * ver.1.6)로 상대로 변신한 상태면 true. 타입·5실능(HP 제외)·특성·능력 랭크·기술(PP 5)을 상대
   * 것으로 갈아치운 뒤 이 플래그를 세운다. slot.pokemonId는 원본 그대로 두므로(종 자체는 안
   * 바뀜) 종별타입 기술은 원본 종 기준으로 남는다(몸무게는 transformedWeightKg로 대상 것을 복사 — 8.3 D3-fix-96 S9).
   * 알려진 한계: 교체로 물러나도 이 플래그와 복제된 값들이 원상복귀되지 않는다(원래 "교체 없는
   * 1v1" 가정하에 설계됨 — ver.1.6에서 교체 등장 지원이 추가되며 이 가정이 깨졌지만 아직
   * 미수정). 즉 한 번 변신한 메타몽은 교체로 물러났다 다시 나와도 계속 변신 상태로 남고, 다시
   * 괴짜가 발동하지 않는다.
   */
  transformed?: boolean;
  /** 변신 전 실능·PP — 물러날 때 revertTransform이 되돌리고 지운다(8.3 D3-fix-119) */
  preTransform?: { realStats: BaseStats; remainingPp: Record<string, number> };
  /** 변신 대상 종(BattleBoard 표시용, ver.1.6) — applyTransform이 target.slot.pokemonId로 세운다. */
  transformedIntoPokemonId?: string;
  /**
   * 변신 시점에 대상이 메가진화한 상태였으면 그 메가스톤 id(BattleBoard가 메가 이미지를 그대로
   * 보여주기 위한 값, ver.1.6). 변신 이후 대상이 메가진화해도 소급 반영되진 않는다(변신 시점
   * 스냅샷 — 본가 규칙).
   */
  transformedIntoMegaStone?: string;
  /**
   * 길동무: 이번 시전이 성공해서 "이번 턴(또는 이후 턴에) 직접 공격으로 쓰러지면 상대도 같이
   * 쓰러뜨린다" 예약이 걸려있으면 true. activeProtect와 달리 매 턴 시작 시 초기화되지 않고,
   * 이 포켓몬 자신의 다음 행동이 시작되는 시점(resolveAction 최상단)에 지워진다 — "다음 자신의
   * 턴이 오면(행동불능인 턴 포함) 예약이 사라진다"는 본가 규칙과 대응.
   */
  destinyBondArmed?: boolean;
  /**
   * 타오르는불꽃처럼 "이 타입 기술을 무효화한 이후로 자신이 쓰는 그 타입 기술 위력이 오른다"는
   * 특성이 실제로 발동한 적 있으면 그 배수가 채워진다(교체 전까지, 특성이 바뀌어도 유지).
   * 정적 데이터(Ability.absorbsType)만으로는 "발동한 적 있는지"를 표현할 수 없어 런타임 상태로 분리했다.
   */
  ownMoveTypeBoosts: Partial<Record<PokemonType, number>>;
  /** 킬가르도(배틀스위치)만 채운다 — 두 폼의 종족값 세트와 실드폼 복귀 전용 기술 id */
  stanceChangeForms?: StanceChangeForms;
  /** stanceChangeForms가 있을 때만 의미 있음. 등장 시 항상 "shield"로 시작한다 */
  currentStanceForm?: "shield" | "blade";
  /** 마이티체인지(돌핀맨): 교체로 물러난 뒤 히어로폼이 됐다(영구 — Showdown formeChange permanent). 기절은 해당 없음 */
  isHeroForm?: boolean;
  /** 히어로폼이 된 뒤 아직 재등장 안내를 내지 않았다(Showdown heroMessageDisplayed 반대) */
  heroMessagePending?: boolean;
  /**
   * 대타출동으로 세운 대타의 남은 HP. undefined면 대타가 없는 상태. 대타가 있는 동안 상대
   * 기술의 데미지는(소리 계열 제외) 이 값에서 깎이고 실제 currentHp는 건드리지 않으며,
   * opponent 방향 부가효과(상태이상·랭크/명중회피/급소 하락·행동방해)도 전부 무산된다
   * (resolveAction의 blockedBySubstitute 참고).
   */
  substituteHp?: number;
  /** 변신(8.3 D3-fix-96 S9): 변신 대상의 몸무게(kg) — Showdown transformInto weighthg 복사 */
  transformedWeightKg?: number;
  /**
   * 이번 턴에 방어류(방어/판별/버티기/킹실드) 기술이 성공적으로 발동했으면 채워진다. 같은 턴
   * 나중에 움직이는 상대의 공격을 이 값에 따라 처리한 뒤, runTurn이 매 턴 시작 시 항상
   * 지워서 다음 턴엔 남아있지 않게 한다(1턴짜리 효과).
   */
  activeProtect?: {
    effect: "block" | "endure" | "blockPriority";
    /** 로그 문구용 — 실제로 성공시킨 기술 이름(방어/판별/버티기/킹실드 중 하나) */
    moveName: string;
    /** 킹실드: 상대 변화기는 막지 않는다(Move.protectPassesStatusMoves, 8.3 D3-fix-47 R1) */
    passesStatusMoves?: boolean;
    /** 킹실드가 접촉기를 막았을 때만 채워서 아래에서 상대에게 적용한다 */
    contactPenalty?: { stat: BattleStatKey; delta: number };
    /** 니들가드가 접촉기를 막았을 때 공격자에게 줄 최대 HP 비율 데미지(니들가드=1/8) */
    contactDamageFraction?: number;
    /** 토치카가 접촉기를 막았을 때 공격자에게 걸 주 상태이상(토치카=poison) */
    contactStatus?: StatusCondition;
  };
  /**
   * 방어류 기술의 연속 성공 횟수. 다음 시도 성공 확률은 (1/3)^min(protectStreak, 6). 계열이 아닌
   * 다른 기술(길동무 포함)을 쓰거나 행동하지 못하거나 이번 시도가 실패하면 0으로 리셋된다(undefined와 0은
   * 동일하게 취급). 패스트가드는 굴림 없이 성공 시 올리기만 하고, 길동무는 이 값을 올리지 않는다(8.3 A5).
   */
  protectStreak?: number;
  /**
   * 숲의저주(풀)·핼러윈(고스트)으로 추가된 타입. 물러날 때까지 유지되며(트랙 M3), types에 이미 반영돼 있다 —
   * 의태(applyMimicryForm)·기분파(applyForecastForm)가 타입을 재계산할 때 이 값을 다시 붙인다.
   */
  addedType?: PokemonType;
  /**
   * 트랙 M3: 교체로 물러날 때 되돌아갈 원래 타입·특성(폼 기준, 메가진화하면 메가폼 것). 심플빔·스킬스왑·물붓기·
   * 숲의저주·변환자재 등으로 바뀐 특성·타입은 물러나면 원래대로 돌아온다(본가).
   */
  baseTypes?: PokemonType[];
  baseAbilityId?: string | null;
  /** 전자부유(트랙 M4): 땅 기술을 무시하는 남은 턴. 물러나면 풀린다 */
  magnetRiseTurnsRemaining?: number;
  /** 떨어뜨리기(트랙 M4): 맞아서 땅에 떨어진 상태(비행·부유·풍선·전자부유 무시). 물러나면 풀린다 */
  smackedDown?: boolean;
  /** 위액(트랙 M3): 특성이 사라진 상태(effectiveAbilityId는 null). 물러나면 풀린다 */
  abilitySuppressed?: boolean;
  /**
   * 수확: 이번 배틀에서 이 포켓몬이 소비한 마지막 나무열매 id. 턴 종료 시 이 열매를 확률로
   * 되돌린다. 되돌린 뒤에도 값은 남겨 둔다(다시 먹고 다시 되돌릴 수 있음).
   */
  consumedBerryId?: string;
  /** 리사이클(트랙 M1): 이번 배틀에서 마지막으로 소모한 도구 id(나무열매만이 아니라 전부) */
  lastConsumedItemId?: string;
  /** 이번 턴에 지닌 쪽이 도구를 썼다(Showdown `usedItemThisTurn`) — 픽업이 읽고, 턴 시작(1턴 제외)·교체로 물러날 때 꺼진다 */
  usedItemThisTurn?: boolean;
  /**
   * 볼주머니: consumeItem이 나무열매 소비를 감지해 추가 회복을 적용했을 때 그 회복량을 잠깐
   * 담아 둔다. resolveAction 반환 시(액션 중 소비) 또는 턴 종료 처리 시(EOT 소비) 로그로 옮기고 지운다.
   */
  pendingCheekPouchHeal?: number;
  /**
   * 송전(Move.changesTargetMoveTypeThisTurn): 이번 턴에 한해 이 포켓몬이 쓰는 기술의 타입이
   * 이 값으로 강제된다. runTurn이 턴 종료 시 지운다.
   */
  moveTypeOverrideThisTurn?: PokemonType;
  /**
   * 꼬르륵스위치(모르페코): 배부른모양(full)/배고픈모양(hangry). 매 턴 종료 시 토글되고, 오라휠의
   * 타입이 이 값에 따라 전기/악으로 갈린다. 비-모르페코는 항상 "full"로 두면 아무 영향이 없다.
   */
  hungerMode?: "full" | "hangry";
  /**
   * 전기로바꾸기(Electromorphosis): 기술 데미지를 받아 충전된 상태. 다음에 쓰는 전기타입 기술의
   * 위력이 2배가 되고 그 즉시 false로 돌아간다(1회 한정).
   */
  electroChargedForElectric?: boolean;
  /**
   * 분노의주먹(Move.rageFistPower): 이번 배틀에서 이 포켓몬이 기술로 데미지를 받은 누적 횟수.
   * 다단히트는 타수만큼 센다(applyDamageToDefender에서 amount>0마다 +1). 교체로 물러나면 초기화한다(8.3 D3-fix-38).
   */
  timesHitByMoves?: number;
  /**
   * 구애류 도구(locksFirstMoveUsed) 잠금: 그 도구를 지닌 채 기술을 쓰면 그 기술 id로 잠긴다(트랙 M1 — 이전엔 화면이
   * 로그를 훑어 처음 편성한 도구 기준으로 판정해, 도구를 잃거나 트릭으로 주고받으면 틀렸다). 물러나면 풀린다.
   * 지금 지닌 도구가 구애류가 아니면 무시한다(choiceLockedMoveOf).
   */
  choiceLockedMoveId?: string;
  /**
   * 이번 턴에 "자기 의지로" 교체해서 나왔으면 true(Phase 8 §8). AI의 맞교체 판정(ai/levelOne.ts)용
   * 표지다. runTurn이 매 턴 시작 시 지우고, 교체 선처리·유턴류에서 자발적 교체에만 세운다 —
   * 강제 교체·기절 후 교체에는 세우지 않는다. 가속 억제는 이 표지가 아니라 enteredThisTurn이 맡는다(8.3 D3-fix-51).
   */
  switchedInThisTurn?: boolean;
  /** 이번 턴 도중 등장했는가(자발·강제·기절 대체 무관) — Showdown `activeTurns === 0`과 같은 뜻. 소비처: 잠복(ver.1.9 A5, preHitEffects)·도발 지속 보정(mirroredEffects)·가속 억제(finishTurn). 턴 시작에 지운다 */
  enteredThisTurn?: boolean;
  /** 이번 턴 도중 앙코르가 바꿔 넣은 기술 — 거대해머의 연속 금지는 이 경우만 통과한다(8.3 D3-fix-106). 턴 시작에 지운다 */
  encoreForcedMoveId?: string;
  /** 되새김질(ver.1.9 A5): 다시 먹을 나무열매와 남은 턴 끝 수(먹은 턴 끝 1 → 다음 턴 끝 0에 먹음) */
  cudChewBerryId?: string;
  cudChewTurnsLeft?: number;
  /**
   * 이 포켓몬이 필드에 등장한 뒤 이미 자기 행동(resolveAction)을 한 번이라도 개시했으면 true.
   * 속이기(first-turn-only)는 이게 false일 때만 성공한다 — 등장 첫 행동 턴에만. 행동이 막혀도
   * (마비·풀죽음 등) 소진되고(본가 동일), 유턴 등으로 턴 중 들어와 그 턴에 행동을 못 했으면
   * 다음 턴까지 false로 남는다. 등장(배틀 시작·performSwitch) 시 초기화.
   */
  hasActedSinceSwitchIn?: boolean;
  /** 이 배틀에서 나무열매를 먹은 적이 있다 — 트림의 사용 조건(Showdown ateBerry: 교체·메가진화·변신에서도 유지, 8.3 D3-fix-80) */
  ateBerry?: boolean;
  /**
   * 직전 턴 자기 행동이 실패였으면 true(moveFailure.actionFailed — 빗나감·무효·행동불능·"그러나 실패했다" 등, ver.1.9).
   * 분함의발구르기·열불내기 위력 2배 판정. 매 턴 끝(finishTurn)에 갱신, 등장 시 초기화.
   */
  lastTurnMoveFailed?: boolean;
  /** 이번 턴 시작(턴 중 등장이면 등장) 시점 HP — 승부굳히기 "이번 턴 대상이 이미 데미지를 입음" 판정(ver.1.9) */
  hpAtTurnStart?: number;
  /** 이번 턴 시작에 트집(torment)이 걸려 있었는가 — Showdown 트집은 선택 단계(onDisableMove)에서만 막으므로 이번 턴에 걸린 트집은 이번 행동을 막지 않는다(8.3 D3-fix-62). 매 턴 runTurn이 덮어쓴다 */
  tormentedAtTurnStart?: boolean;
  /** 소란피기(ver.1.9): 나와 있는 누군가가 소란 중 — 새로 잠들 수 없다(statusImmunitiesOf). rampage.refreshUproar가 갱신 */
  sleepBlockedByUproar?: boolean;
  /**
   * 변환자재/리베로가 이번 등장 스탠스에서 이미 발동했으면 true. 발동은 등장당 1회
   * (본가 9세대) — 타입이 실제로 바뀔 때만 소진된다(행동이 막히거나 이미 그 타입이면 유지, 8.6 A9)
   * 이미 바뀐 타입 자체는 계속 유지(재발동만 막는다). 등장 시 초기화.
   */
  proteanActivatedSinceSwitchIn?: boolean;
  /** 감미로운꿀을 이미 발동했는가 — 포켓몬 단위 **배틀 1회**(교체로 물러나도 안 풀린다, 트레이스가 다시 복사해도 재발동 없음; 8.3 D3-fix-49 E8-38, Showdown `syrupTriggered`) */
  syrupTriggered?: boolean;
  /**
   * 대검돌격(Move.glaiveRush): 이 포켓몬이 대검돌격을 쓴 뒤 "다음 자기 행동 개시 전까지"
   * 켜지는 자기 약점 플래그 — 이 상태의 포켓몬을 겨냥한 상대 기술은 반드시 명중하고 데미지가
   * 2배가 된다. resolveAction 최상단에서 이 포켓몬이 다시 행동을 개시하면 지워지고(destinyBondArmed와
   * 같은 패턴), 교체로 물러나도 지워진다.
   */
  glaiveRushVulnerable?: boolean;
}

/** 빈 설치물 상태 */
export function emptyHazardState(): HazardState {
  return { stealthRock: false, spikesLayers: 0, toxicSpikesLayers: 0, stickyWeb: false };
}

/** 설치물 기본 발동 순서 — `order`가 없는 상태(직접 세운 시험·AI 투영)와 order에 빠진 종류에 쓴다 */
const DEFAULT_HAZARD_ORDER: readonly HazardKind[] = ["stealthRock", "spikes", "toxicSpikes", "stickyWeb"];

function isHazardLaid(hz: HazardState, kind: HazardKind): boolean {
  switch (kind) {
    case "stealthRock": return hz.stealthRock;
    case "spikes": return hz.spikesLayers > 0;
    case "toxicSpikes": return hz.toxicSpikesLayers > 0;
    case "stickyWeb": return hz.stickyWeb;
  }
}

/**
 * 설치물을 새로 깐 순간(0 → 1 또는 false → true)에 부른다 — 같은 종류를 빼고 맨 뒤에 붙인다(8.3 D3-fix-41, Showdown `effectOrder`).
 * 지웠다 다시 깔면 맨 뒤가 되고, 층만 늘 때(압정 1 → 2)는 부르지 않아 순서가 변하지 않는다. 배열은 제자리 변경하지 않는다(`cloneSide`가 공유해도 안전).
 */
export function layHazard(hazards: HazardState, kind: HazardKind): void {
  hazards.order = [...(hazards.order ?? []).filter((k) => k !== kind), kind];
}

/** 지금 깔린 설치물을 발동할 순서로 — 기록된 설치 순서(현재 깔린 것만) 뒤에 기록이 없는 것을 기본 순서로 보충한다 */
export function hazardEntryOrder(hz: HazardState): HazardKind[] {
  const recorded = (hz.order ?? []).filter((k) => isHazardLaid(hz, k));
  return [...recorded, ...DEFAULT_HAZARD_ORDER.filter((k) => isHazardLaid(hz, k) && !recorded.includes(k))];
}

/**
 * 한 진영(편). 선출된 파티(배틀타워 = 3마리, 길이는 고정 안 함) + 지금 나와 있는 슬롯 인덱스 +
 * 그 편에 깔린 설치물. 기절·상태이상·랭크·도구 소모·연속기 카운터는 전부 `party[i]`(슬롯)별로
 * 유지된다. Phase 8 §1.
 */
export interface BattleSide {
  party: BattleFighterState[];
  activeIndex: number;
  hazards: HazardState;
  /**
   * 리플렉터(물리 반감)/빛의장막(특수 반감)/오로라베일(양쪽 반감) — 이 편 전체에 걸려 있는
   * 스크린과 각각의 남은 턴 수(백로그 §6-3). 편 단위 효과라 교체해도 남는다. 설치물(hazards)과
   * 같은 축.
   */
  screens: Partial<Record<"reflect" | "lightScreen" | "auroraVeil", number>>;
  /**
   * 신비의부적(세이프가드) — 이 편이 "상대가 거는" 주요 상태이상을 막는 보호막의 남은 턴 수
   * (백로그 §1-9). 스크린과 같은 축(편 단위, 교체해도 유지)이지만 종류가 하나뿐이라 number만.
   */
  safeguardTurnsRemaining?: number;
  /** 순풍(트랙 M1): 이 편 스피드 2배의 남은 턴(쓴 턴 포함 4에서 시작, 턴 종료마다 −1) */
  tailwindTurnsRemaining?: number;
  /** 치유소원(트랙 M6): 다음에 이 편에 나오는 포켓몬이 HP·상태이상을 전부 회복한다 */
  healingWishPending?: boolean;
  /**
   * 희망사항(Wish) 예약 — 이 편에 하나만 걸 수 있다(백로그 §6-2). 본가처럼 "쓴 포켓몬"이 아니라
   * 2턴 뒤 그 자리(활성)에 있는 포켓몬을 회복시키므로, fighter가 아니라 편에 큐로 둔다. 교체해도
   * 유지된다. healAmount는 시전 시점 시전자 최대 HP의 절반(고정).
   */
  wish?: { turnsRemaining: number; healAmount: number };
  /** 미래예지 예약(6.3 B2) — 이 편의 자리에 들어갈 공격. 사용자는 상대 편 `party[sourceIndex]`를 적중 시점에 읽는다(8.3 A4: 스냅샷 폐기) */
  futureSight?: { turnsRemaining: number; move: Move; sourceIndex: number };
  /** 메가진화는 팀당 1회(백로그 §4). 이 편이 이미 썼으면 true. */
  megaUsed?: boolean;
  /** Showdown side.pokemon 순서(파티 인덱스) — 0번이 활성 자리, 교체 때 두 자리를 맞바꾼다. 일루전 위장 대상에만 쓴다(8.3 D3-fix-119). 없으면 파티 순서 */
  switchOrder?: number[];
}

/**
 * 두 진영(a/b)을 마주 세운 배틀 상태.
 *
 * `a` / `b`는 **각 진영의 현재 활성 파이터**를 가리키는 포인터로, 항상
 * `sideA.party[sideA.activeIndex]` / `sideB.party[sideB.activeIndex]`와 **동일 객체 참조**다.
 * 엔진 로직 대부분이 "지금 나와 있는 포켓몬 1마리"만 보므로 이 축을 유지한다 — 교체(§3)는
 * `performSwitch` 한 곳에서만 `activeIndex`를 바꾸고 `a`/`b`를 다시 물린다.
 */
export interface BattleState {
  a: BattleFighterState;
  b: BattleFighterState;
  sideA: BattleSide;
  sideB: BattleSide;
  weather?: WeatherKind;
  /** 날씨가 사라지기까지 남은 턴 수. weather가 없으면 의미 없음 */
  weatherTurnsRemaining?: number;
  field?: FieldKind;
  /** 필드가 사라지기까지 남은 턴 수. field가 없으면 의미 없음 */
  fieldTurnsRemaining?: number;
  /** 트릭룸이 해제되기까지 남은 턴 수. 트릭룸이 안 걸려있으면 undefined */
  trickRoomTurnsRemaining?: number;
  /** 트랙 M4: 원더룸(방어·특방 실능 맞바꿈)·매직룸(도구 효과 무효)·중력(모두 접지·명중 ×5/3) 남은 턴. 없으면 undefined */
  wonderRoomTurnsRemaining?: number;
  magicRoomTurnsRemaining?: number;
  gravityTurnsRemaining?: number;
  /** 페어리록(트랙 M6): 남은 턴 — 걸린 다음 턴 동안 양쪽 모두 교체할 수 없다 */
  fairyLockTurnsRemaining?: number;
  /** 흉내쟁이(트랙 M2): 배틀에서 직전에 실제로 나온 기술 id(누가 썼든). 발버둥은 기록하지 않는다 */
  lastMoveUsedId?: string;
  /** 돌림노래(doublesPowerAfterEchoThisTurn): 마지막으로 쓰인 턴 번호. 2배는 앞선 포켓몬이 아니라 뒤에 대기 중인 행동에 붙으므로 교체돼도 유지한다(8.3 A2) */
  echoTurn?: number;
  turnNumber: number;
  /** 배틀 시작 시점에 특성으로 날씨가 자동으로 바뀌었으면("○○의 잔비!") 그 안내 문구 */
  entryAnnouncements: string[];
}

/** 편(side) 객체를 키로 구한다 */
export function sideOf(state: BattleState, key: FighterKey): BattleSide {
  return key === "a" ? state.sideA : state.sideB;
}

/** 상대 키를 구한다 */
export function opponentKey(key: FighterKey): FighterKey {
  return key === "a" ? "b" : "a";
}

/** fighter의 현재 특성 객체(effectiveAbilityId 기준). 없으면 undefined */
export function abilityOf(fighter: BattleFighterState): Ability | undefined {
  return fighter.effectiveAbilityId ? getAbility(fighter.effectiveAbilityId) : undefined;
}

/**
 * 특성을 바꾸는 단일 입구(8.3 D3-fix-9, 사용자 결정 "헬퍼 방식"). 곡예였던 특성이 다른 특성(또는 없음 — 위액)으로 바뀌면 곡예 상태를 지운다
 * (Showdown 곡예 `onEnd`: 특성이 떠날 때 휘발성 상태 제거). 곡예를 새로 받아도 켜지 않는다(상태는 도구를 잃는 사건에서만 켜지고 `onStart`가 없다).
 * 같은 특성을 다시 대입하면 유지한다 — Showdown 9세대 스킬스왑은 같은 특성끼리도 `End`를 불러 양쪽 해제하지만 곡예 보유자끼리 대면이 필요해
 * 빈도가 사실상 0이라 알면서 둔 차이다(설계서 8.3-D3-fix9-곡예설계.md §7).
 */
export function setEffectiveAbility(fighter: BattleFighterState, abilityId: string | null): void {
  const before = fighter.effectiveAbilityId;
  fighter.effectiveAbilityId = abilityId;
  if (before !== abilityId && before && getAbility(before)?.doublesSpeedOnItemLoss) fighter.unburdenActive = undefined;
  if (before !== abilityId) fighter.slowStartTurnsLeft = fighter.proteanActivatedSinceSwitchIn = undefined;
}

/**
 * 날씨부정(에어록/날씨부정): 양쪽 중 누구든 이 특성이면 날씨의 "부가효과"는 전부 무시된다.
 * state.weather 자체와 weatherTurnsRemaining(지속 턴)은 그대로 두고, 데미지 배율·조건 특성·
 * 웨더볼·틱 데미지 등 효과를 읽는 지점에서만 이 함수를 거쳐 undefined로 만든다.
 */
export function activeWeather(state: BattleState): WeatherKind | undefined {
  if (abilityOf(state.a)?.negatesWeather || abilityOf(state.b)?.negatesWeather) return undefined;
  return state.weather;
}

/** 날씨(·메가솔라)로 준비 턴을 건너뛰는지 */
export function skipsChargeTurn(state: BattleState, ability: Ability | undefined, move: Move): boolean {
  if (move.chargeSkipWeather === undefined) return false;
  return activeWeather(state) === move.chargeSkipWeather || (move.chargeSkipWeather === "쾌청" && !!ability?.treatsOwnWeatherAsSun);
}

/**
 * fighter의 특성을 거친 랭크 변화량 — 심술꾸러기(Contrary)는 부호를 반전, 단순은 ×2, 그 외엔 그대로.
 * 위협·EOT 랭크업·hitTrigger 자기 랭크변화 등 applyStageDelta를 직접 부르는 지점에서 delta를 감싼다.
 */
export function abilityStageDelta(fighter: BattleFighterState, delta: number): number {
  return delta * stageChangeFactor(abilityOf(fighter));
}

/** 비축으로 바뀐 방어·특방을 되돌린다 — 바뀐 횟수만큼 −1씩, 지금 특성(단순·심술꾸러기)을 거쳐(Showdown stockpile onEnd) */
export function releaseStockpileStages(f: BattleFighterState) {
  const n = f.stockpileStages;
  f.stockpileStages = undefined;
  if (n) f.stages = applyStageDelta(applyStageDelta(f.stages, "def", abilityStageDelta(f, -n.def)), "spd", abilityStageDelta(f, -n.spd));
}

/** 랭크 변화 계수: 심술꾸러기 −1, 단순 ×2(8.3 D3-fix-74), 그 외 1. 한 특성이라 겹치지 않는다. */
export function stageChangeFactor(ability: Ability | undefined): -1 | 1 | 2 {
  return ability?.invertsStatChanges ? -1 : ability?.doublesStatChanges ? 2 : 1;
}

/**
 * 오기·승기용(8.3 D3-fix-52): before → after에서 **실제로 내려간** 능력치의 수 — 5종 랭크 + (넘기면) 명중·회피. 이미 −6이라 변화가 없던 것은 세지 않는다.
 * Showdown `onAfterEachBoost`가 능력치 하나마다 불리는 것과 같은 단위다(간지르기 = 2건).
 */
export function countLoweredStats(before: StatStages, after: StatStages, accBefore?: AccuracyEvasionStages, accAfter?: AccuracyEvasionStages): number {
  let n = 0;
  for (const k of BATTLE_STAT_KEYS) if (after[k] < before[k]) n++;
  if (accBefore && accAfter) for (const k of ["accuracy", "evasion"] as const) if (accAfter[k] < accBefore[k]) n++;
  return n;
}

/**
 * 오기·승기(boostsStatOnOwnStatDrop): **상대가 낸** 능력치 하락 `lowered`건마다 지정 랭크가 오른다(Showdown `!source || target.isAlly(source)`면 무발동 — 자기 기술의 반동·껍질깨기는
 * 세지 않고, 호출하는 쪽이 상대발 하락만 센다). 기절한 보유자는 발동하지 않는다. 돌려주는 값: 발동마다 실제로 오른 랭크(이미 상한이면 0 — 문구용, 8.3 D3-fix-57 R2·R3).
 */
export function applyOwnStatDropReaction(fighter: BattleFighterState, ability: Ability | undefined, lowered: number): number[] {
  const boost = ability?.boostsStatOnOwnStatDrop;
  const rises: number[] = [];
  if (!boost || lowered <= 0 || isFainted(fighter)) return rises;
  for (let i = 0; i < lowered; i++) {
    const before = fighter.stages[boost.stat];
    fighter.stages = applyStageDelta(fighter.stages, boost.stat, boost.delta);
    rises.push(fighter.stages[boost.stat] - before);
  }
  return rises;
}

/** applyOwnStatDropReaction + 로그용 기록(쪽·능력치 포함). 발동이 없으면 빈 배열 */
export function ownStatDropRises(state: BattleState, fighter: BattleFighterState, ability: Ability | undefined, lowered: number): DropReactionRise[] {
  const stat = ability?.boostsStatOnOwnStatDrop?.stat;
  const side: FighterKey = state.a === fighter ? "a" : "b";
  return stat ? applyOwnStatDropReaction(fighter, ability, lowered).map((delta) => ({ side, stat, delta })) : [];
}

/** 하양허브·내던지기용: 마이너스 랭크(5종 + 명중·회피)만 0으로 되돌린다 — Showdown은 boosts 7종을 돈다(8.3 D3-fix-57 E8-47) */
export function clearNegativeStages(fighter: BattleFighterState): void {
  fighter.stages = clampStagesToNonNegative(fighter.stages);
  fighter.accuracyStages = { accuracy: Math.max(0, fighter.accuracyStages.accuracy), evasion: Math.max(0, fighter.accuracyStages.evasion) };
}

/** 주 상태이상 6종 — 플라워베일 등 "상태이상 전부 면역"을 표현할 때 쓴다 */
const ALL_MAJOR_STATUS_CONDITIONS: StatusCondition[] = [
  "burn",
  "poison",
  "badly-poisoned",
  "paralysis",
  "sleep",
  "freeze",
];
/**
 * 플라워베일(Phase 8 §7)이 지금 이 fighter에게 실제로 발동하는지 — 이 특성 보유 + 자신이 풀타입.
 * 본가는 아군 풀타입까지 보호하나 3v3 싱글엔 동시 아군이 없어 자기 자신만 대상.
 */
function hasFlowerVeil(fighter: BattleFighterState, ability: Ability | undefined): boolean {
  return !!ability?.grassVeil && fighter.types.includes("풀");
}

/**
 * 상태이상을 막기만 하고 **이미 걸린 상태이상은 치료하지 않는** 특성(8.3 D3-fix-46 R4) — Showdown에서 이 특성들엔 `onUpdate` 치료가 없다(스킬스왑으로 얻어도·틀깨기로 걸려도 그대로).
 * 불면·의기양양·유연·수포·열교환·마그마의무장은 `onUpdate`가 있어 치료한다(면역은 사용자 정리로 턴 끝 치료만 뺀다 — finishTurn).
 */
export const NO_STATUS_SELF_CURE_ABILITY_NAMES: ReadonlySet<string> = new Set(["정화의소금", "스위트베일"]);

/** 특성 기반 상태이상 면역 목록 — 유연류(immuneToStatuses) + 플라워베일(풀타입이면 전부) */
export function statusImmunitiesOf(
  fighter: BattleFighterState,
  ability: Ability | undefined,
  weather?: WeatherKind,
): StatusCondition[] | undefined {
  const byAbility = abilityStatusImmunitiesOf(fighter, ability, { weather });
  // 소란피기(ver.1.9): 소란 중에는 누구도 잠들 수 없다
  if (fighter.sleepBlockedByUproar) return [...(byAbility ?? []), "sleep"];
  return byAbility;
}

/**
 * 특성만으로 막히는 상태이상(소란피기 제외) — immuneToStatuses + 풀 타입 플라워베일(자기 자신 대상이면 제외: Showdown `target !== source`) +
 * **쾌청의 리프가드**(8.3 D3-fix-46: blocksStatusesInSun, 날씨를 넘겼을 때만). 하품·잠자기·상태이상 부여가 같은 판정을 쓴다.
 */
export function abilityStatusImmunitiesOf(
  fighter: BattleFighterState,
  ability: Ability | undefined,
  opts?: { weather?: WeatherKind; self?: boolean },
): StatusCondition[] | undefined {
  if (opts?.weather === "쾌청" && ability?.blocksStatusesInSun) return ALL_MAJOR_STATUS_CONDITIONS;
  if (!opts?.self && hasFlowerVeil(fighter, ability)) return ALL_MAJOR_STATUS_CONDITIONS;
  return ability?.immuneToStatuses;
}

/** 상대발 랭크 하락을 막는 스탯 목록 — 클리어바디류(blocksOpponentStatDropsForStats) + 플라워베일(풀타입이면 5스탯) */
export function statDropBlockStatsOf(
  fighter: BattleFighterState,
  ability: Ability | undefined,
): BattleStatKey[] | undefined {
  if (hasFlowerVeil(fighter, ability)) return BATTLE_STAT_KEYS;
  return ability?.blocksOpponentStatDropsForStats;
}

/** 상대가 낸 이 능력치의 하락을 막는가(8.6 A5) — 명중·회피는 5종을 전부 막는 특성(클리어바디·하얀연기·풀타입 플라워베일)과 날카로운눈·발광(명중만) */
export function blocksStatDrop(fighter: BattleFighterState, ability: Ability | undefined, stat: BattleStatKey | AccuracyEvasionKey): boolean {
  const blocked = statDropBlockStatsOf(fighter, ability);
  if (stat !== "accuracy" && stat !== "evasion") return !!blocked?.includes(stat);
  return blocked?.length === BATTLE_STAT_KEYS.length || (stat === "accuracy" && !!ability?.blocksOpponentAccuracyDrops);
}

/**
 * fighter가 대상이 되는 기술 랭크 변화(statChanges)의 delta/setTo에 특성 계수(심술꾸러기 −1, 단순 ×2)를 곱한
 * 기술 복사본을 돌려준다. 계수가 1이거나 statChanges가 없으면 원본을 그대로 반환한다.
 * applyMoveStatChanges / applyMoveAccuracyEvasionChanges 둘 다에 이 결과를 넘기면 5스탯·명중/회피가 함께 반전된다.
 */
export function abilityStageMove(move: Move, fighter: BattleFighterState, ...resolved: [Ability | undefined] | []): Move {
  // resolved: 호출자가 이미 계산한 받는 쪽 특성(틀깨기면 undefined). 기본값 매개변수를 쓰면 넘긴 undefined가 기본값으로 바뀌어 틀깨기를 무시하지 못한다(8.3 D3-fix-74 R2).
  const factor = stageChangeFactor(resolved.length ? resolved[0] : abilityOf(fighter));
  if (factor === 1 || !move.statChanges) return move;
  return {
    ...move,
    statChanges: move.statChanges.map((s) => ({
      ...s,
      delta: s.delta === undefined ? undefined : s.delta * factor,
      // 설정(setTo) 계열은 심술꾸러기만 반전한다 — 단순이어도 값은 그대로(상한에 걸리는 배북 +6)
      setTo: s.setTo === undefined ? undefined : factor === -1 ? -s.setTo : s.setTo,
    })),
  };
}

/** 기분파(캐스퐁): 날씨별 타입. 쾌청→불꽃, 비→물, 눈→얼음, 그 외→노말 */
export const FORECAST_TYPE_BY_WEATHER: Partial<Record<WeatherKind, PokemonType>> = {
  쾌청: "불꽃",
  비: "물",
  눈: "얼음",
};

/**
 * 기분파 특성 소유자(캐스퐁)의 타입을 현재 유효 날씨(activeWeather)에 맞춰 다시 설정한다.
 * 날씨부정이 걸려 있으면 노말로 되돌아간다. 변신 중이면 건드리지 않는다.
 */
export function applyForecastForm(fighter: BattleFighterState, weather: WeatherKind | undefined): void {
  if (fighter.transformed) return;
  if (!abilityOf(fighter)?.weatherFormChange) return;
  const next = (weather && FORECAST_TYPE_BY_WEATHER[weather]) || "노말";
  fighter.types = fighter.addedType ? [next, fighter.addedType] : [next];
}

/** 의태(메더): 필드별 타입. 일렉트릭필드→전기, 사이코필드→에스퍼, 그래스필드→풀, 미스트필드→페어리 */
const MIMICRY_TYPE_BY_FIELD: Record<FieldKind, PokemonType> = {
  일렉트릭필드: "전기",
  사이코필드: "에스퍼",
  그래스필드: "풀",
  미스트필드: "페어리",
};

/**
 * 의태 특성 소유자의 타입을 현재 필드에 맞춰 다시 설정한다. 필드가 있으면 그 필드 타입(단일),
 * 없으면 종족 원래 타입으로 되돌린다. 필드 타입으로 "바뀌었을 때만" 그 타입을 돌려준다(로그용) —
 * 원래 타입 복귀는 조용히 처리한다. 변신 중에도 따른다 — 필드가 없으면 원래 종(메타몽이면 노말) 타입(Showdown baseSpecies.types, 8.3 D3-fix-116).
 */
export function applyMimicryForm(fighter: BattleFighterState, field: FieldKind | undefined): PokemonType | undefined {
  if (!abilityOf(fighter)?.terrainTypeChange) return undefined;
  const baseTypes = getPokemon(fighter.slot.pokemonId)?.types ?? fighter.types;
  const next: PokemonType[] = field ? [MIMICRY_TYPE_BY_FIELD[field]] : [...baseTypes];
  if (fighter.addedType && !next.includes(fighter.addedType)) next.push(fighter.addedType);
  const changed = next.length !== fighter.types.length || next.some((t, i) => t !== fighter.types[i]);
  fighter.types = next;
  return changed && field ? next[0] : undefined;
}

/** 필드가 바뀐 그 자리에서 양쪽 의태를 맞춘다(Showdown `onTerrainChange`, 8.3 D3-fix-116 S35). 필드 타입이 되면 안내 */
export function refreshMimicryTypes(state: BattleState, log: string[]): void {
  for (const key of ["a", "b"] as const) {
    if (isFainted(state[key])) continue;
    const to = applyMimicryForm(state[key], state.field);
    if (to) {
      const nm = getPokemon(state[key].slot.pokemonId)?.name ?? "포켓몬";
      log.push(`${nm}${eunNeun(nm)} ${to} 타입이 되었다!`);
    }
  }
}

/**
 * 파티 슬롯과 보유 기술 목록으로 초기 배틀 상태를 만든다. HP는 만HP로 시작하고,
 * 랭크·명중/회피/급소 카운터·상태이상은 전부 중립, PP는 각 기술의 최대치로 채운다.
 */
export function createFighterState(slot: EvaluatorSlot, moves: Move[]): BattleFighterState {
  const pokemon = getPokemon(slot.pokemonId);
  if (!pokemon) throw new Error(`알 수 없는 포켓몬: ${slot.pokemonId}`);

  // 메가진화는 배틀 시작 시 굳히지 않는다(§4) — 스톤을 들어도 기본 폼으로 시작하고, 턴에
  // 선언될 때 runTurn이 폼을 바꾼다. 다만 어떤 메가폼으로 갈지는 스톤으로 미리 파악해 둔다.
  const form = getEffectiveForm(pokemon, slot, { ignoreMega: true });
  const megaForm =
    pokemon.megaEvolutions?.find((m) => m.form === slot.activeMegaForm) ??
    findMegaFormByStone(pokemon, slot.item);
  // 킬가르도(배틀스위치): pokemon.baseStats에 이미 실드폼 수치를 그대로 채워뒀으므로, 등장 시점
  // 실수치는 별도 분기 없이 그대로 계산된다 — currentForm/stanceChangeForms만 같이 들고 다니다가
  // resolveAction에서 기술 카테고리에 따라 필요할 때 realStats를 다시 계산한다.
  const realStats = computeRealStats(form.baseStats, slot.points, slot.nature);

  return {
    slot,
    types: form.types,
    baseTypes: form.types,
    gender: getEffectiveGender(pokemon, slot),
    effectiveAbilityId: slot.ability,
    baseAbilityId: slot.ability,
    megaStone: megaForm?.megaStone,
    realStats,
    currentHp: realStats.hp,
    maxHp: realStats.hp,
    stages: { ...NEUTRAL_STAGES },
    accuracyStages: { ...NEUTRAL_ACCURACY_STAGES },
    critStage: NEUTRAL_CRIT_STAGE,
    status: { ...NO_STATUS_CONDITION },
    volatile: { active: { ...NO_VOLATILE_CONDITIONS.active } },
    remainingPp: Object.fromEntries(moves.map((m) => [m.id, m.pp])),
    stockpileCount: 0,
    usedMoveIds: {},
    currentItemId: slot.item ?? null,
    ownMoveTypeBoosts: {},
    stanceChangeForms: pokemon.stanceChangeForms,
    currentStanceForm: pokemon.stanceChangeForms ? "shield" : undefined,
    hungerMode: "full",
  };
}

/**
 * 우격다짐(추가효과 무효화 + 위력 1.3배)이 적용될 "추가효과가 있는 데미지 기술"인지 판정한다.
 *
 * ── 추가효과(追加効果 / secondary effect)의 정의 (이 프로젝트 단일 기준) ──
 * 데미지 기술(category !== "status")이 상대에게 딸려 거는 상태이상·행동방해·랭크변화. 확률(chance)
 * 유무와 무관하다 — 연옥 100% 화상·일렉트릭네트 100% 스피드↓도 추가효과다. 변화기(도깨비불 등)의
 * 효과는 주효과라 제외, 자기 대상 효과(반동·자기 랭크다운)도 제외.
 *
 * 우격다짐은 여기에 더해 "자기 랭크업"(차지빔 자기 특공↑ 등)까지 추가효과로 쳐서 같이 제거한다 —
 * 인분(Ability.blocksSecondaryEffects)은 자기 대상 효과엔 관심이 없어(상대에게 오는 것만 막음)
 * 그 부분만 범위가 다르다. 데미지가 없는 순수 변화기는 양쪽 다 적용 대상이 아니다.
 */
/**
 * 모래바람 틱 데미지 면제 특성 — Showdown `sandstorm.onImmunity`(sandveil·sandrush·sandforce·overcoat). 매직가드는 negatesIndirectDamage로 별도 처리.
 * 모래날림(sandstream)은 면역이 아니다(8.3 D3-fix-27 — 옛 코드가 넣었고 방진을 빠뜨렸다). 영향은 방진을 지닌 란쿨루스뿐(모래날림 보유 마기라스·하마돈은 바위·땅 타입이라 그대로 면역).
 */
export const SANDSTORM_IMMUNE_ABILITY_NAMES = new Set(["모래숨기", "모래의힘", "모래헤치기", "방진"]);

/** 코트체인지가 바꿀 편 효과(설치물·벽·순풍·신비의부적)가 하나라도 있나 — 양쪽 다 없으면 코트체인지는 실패한다(8.3 D3-fix-28, Showdown courtchange `success`). 엔진·AI 공용 */
export function hasCourtChangeEffects(side: BattleSide): boolean {
  const h = side.hazards;
  return (
    h.stealthRock || h.stickyWeb || h.spikesLayers > 0 || h.toxicSpikesLayers > 0 ||
    Object.values(side.screens).some((v) => v !== undefined) ||
    side.tailwindTurnsRemaining !== undefined || side.safeguardTurnsRemaining !== undefined
  );
}

export function hasSheerForceSecondaryEffect(move: Move): boolean {
  if (move.sheerForce !== undefined) return move.sheerForce === true;
  if (move.power === null && move.fixedDamage === undefined) return false;
  if (move.inflictsStatus && move.inflictsStatus.length > 0) return true; // 이 스키마에서 대상은 항상 상대
  if (move.inflictsVolatile?.some((v) => v.target === "opponent")) return true;
  if (move.statChanges?.some((s) => s.target === "opponent")) return true;
  if (move.statChanges?.some((s) => s.target === "self" && (s.delta ?? 0) > 0)) return true;
  // 소금절이·시럽봄: 상대에게 지속 상태(saltCure/syrupCoat)를 거는 데미지 기술 — 부가효과 취급.
  if (move.setsSaltCure || move.setsSyrupCoat) return true;
  return false;
}

/**
 * 1회용 도구(나무열매·하양허브 등)가 이번에 소모됐음을 기록한다. itemConsumed(같은 도구 재발동
 * 방지)와 currentItemId(곡예가 "도구를 잃음"을 판정하는 기준)를 항상 같이 갱신해야 해서 헬퍼로
 * 묶었다 — 둘 중 하나만 갱신하면 곡예가 오작동한다(예: itemConsumed만 세팅하면 나무열매를 쓴
 * 뒤에도 currentItemId가 그대로 남아있어 곡예가 영영 발동하지 않는다).
 */
/**
 * 회복봉인 중엔 쓸 수 없는 회복 기술 — Showdown의 `heal` 플래그 기술 전부(8.3 A3): 자기 회복·치유파동류(상대 회복)·잠자기·비축 회복·희망사항·
 * 치유소원·힘흡수·흡수 기술(기가드레인 등). 흡수 기술도 회복만 0이 아니라 선택 불가·강제 시 cant다.
 */
export function isHealingMove(move: Move): boolean {
  return (
    move.healsFraction !== undefined ||
    !!move.healsWeatherDependent ||
    !!move.restSleep ||
    !!move.healsByStockpile ||
    !!move.drainsFromTargetAttackStat ||
    move.drainFraction !== undefined ||
    !!move.setsHealingWish ||
    !!move.inflictsVolatile?.some((v) => v.volatile === "wish") ||
    !!move.revivesFaintedAlly
  );
}

/**
 * 회복봉인·지옥찌르기(6.3 B2)·중력(트랙 M4): 회복 기술 / 소리 기술 / 공중으로 뛰어오르는 기술은 못 쓴다.
 * Showdown은 셋을 onModifyMove로도 막아, 잠꼬대·흉내쟁이가 부른 기술과 매직미러가 되받는 기술에도 걸린다(8.3 D3-fix-99).
 * 앙코르·도발·사슬묶기·트집·봉인은 고른 기술만 본다(onBeforeMove·onDisableMove).
 */
export function moveRestrictionOf(fighter: BattleFighterState, move: Move, state: BattleState): "healBlock" | "throatChop" | "gravity" | undefined {
  if (hasVolatile(fighter.volatile, "healBlock") && isHealingMove(move)) return "healBlock";
  if (hasVolatile(fighter.volatile, "throatChop") && (move.classification ?? []).includes("소리")) return "throatChop";
  if (state.gravityTurnsRemaining !== undefined && move.blockedByGravity) return "gravity";
  return undefined;
}

/**
 * 비장의무기(usageCondition "all-other-moves-used")를 아직 못 쓰는가 — 다른 기술이 없거나, 안 쓴 것이 있거나, 배우지 않은 채 불려 나왔다.
 * Showdown champions `onDisableMove`(선택)와 `onTry`(실행)의 공통 조건. 화면·AI·엔진이 모두 이 함수를 본다(8.5 B7).
 */
export function isLastResortLocked(fighter: BattleFighterState, move: Move): boolean {
  if (move.usageCondition !== "all-other-moves-used") return false;
  const others = Object.keys(fighter.remainingPp).filter((id) => id !== move.id);
  return others.length === 0 || fighter.remainingPp[move.id] === undefined || !others.every((id) => fighter.usedMoveIds?.[id]);
}

/** 구멍파기·다이빙·공중날기·고스트다이브 등으로 숨은 상태(Showdown isSemiInvulnerable) — 필드의 회복·상태 면역을 받지 않는다(8.3 D3-fix-100) */
export function isSemiInvulnerable(fighter: BattleFighterState): boolean {
  return !!(fighter.chargingMoveId && getMove(fighter.chargingMoveId)?.chargeHideType);
}

/** 도구를 지니고 있고 메가스톤이 아니며 점착(preventsItemLoss)이 아니면 떨어뜨리기·빼앗기·먹기 대상이 된다 */
export function isItemRemovable(fighter: BattleFighterState, ability: Ability | undefined): boolean {
  return !!fighter.currentItemId && !isOwnMegaStone(fighter.slot.pokemonId, fighter.currentItemId) && !ability?.preventsItemLoss;
}

/**
 * HP 회복의 단일 입구(Showdown battle.heal + healblock TryHeal): 회복봉인이면 0, 최대 HP까지. 실제 회복량을 돌려준다.
 * 생존한 개체에만 부른다(Showdown heal의 !target.hp 판정은 호출부가 한다).
 */
export function healFighter(fighter: BattleFighterState, amount: number): number {
  if (hasVolatile(fighter.volatile, "healBlock")) return 0;
  const healed = Math.min(fighter.maxHp - fighter.currentHp, amount);
  fighter.currentHp += healed;
  return healed;
}

/** `usedByHolder=false`: 풍선 터짐 — Showdown은 `lastItem`·`usedItemThisTurn`을 안 켠다(픽업이 못 줍는다) */
export function consumeItem(fighter: BattleFighterState, usedByHolder = true, eaten = true): void {
  const consumedId = fighter.currentItemId;
  if (consumedId && usedByHolder) fighter.usedItemThisTurn = true;
  fighter.itemConsumed = true;
  fighter.currentItemId = null;
  if (consumedId && usedByHolder) fighter.lastConsumedItemId = consumedId;
  // 곡예(8.3 D3-fix-9): 도구를 쓰는 모든 경로가 이 함수를 지나므로(행동 중·턴 종료·등장 중) 여기서 켠다 — Showdown `onAfterUseItem`.
  // 남의 도구를 먹는 효과(벌레먹기·쪼아대기·던지기 열매)는 이 함수를 먹는 쪽에 부르지 않는다(eatBerryNow는 효과만).
  if (consumedId && abilityOf(fighter)?.doublesSpeedOnItemLoss) fighter.unburdenActive = true;

  // 공생(Ability.passesItemToConsumingAlly, Phase 8 §7): 본가라면 여기서 "같은 편 다른 활성
  // 포켓몬이 공생 보유 + 무도구면 그 포켓몬의 도구를 이 fighter에게 넘긴다"를 처리한다. 3v3
  // 싱글 교체에는 필드에 동시 아군이 없어 이 조건이 성립하는 순간이 없으므로 배선하지 않는다.

  // 나무열매(이름이 "열매"로 끝나는 도구)를 소비했을 때만:
  //  - 수확: 소비한 열매 id를 기록해 둔다(턴 종료 시 확률로 되돌림).
  //  - 볼주머니: 그 열매 고유 효과와 별개로 최대 HP의 berryHealFraction만큼 추가 회복한다.
  if (!consumedId) return;
  const item = getItem(consumedId);
  if (!item || !item.name.endsWith("열매")) return;
  fighter.consumedBerryId = consumedId;
  // 먹은 것이 아니면(내던지기로 던진 열매) 먹음 표시·볼주머니 회복이 없다 — Showdown fling은 던진 쪽에 EatItem을 돌리지 않는다(8.3 D3-fix-80)
  if (eaten) fighter.ateBerry = true;
  // 되새김질(ver.1.9 A5): 다음 턴 끝에 한 번 더 먹는다(되새김질로 다시 먹은 것은 consumeItem을 거치지 않아 반복되지 않음)
  if (abilityOf(fighter)?.reEatsBerryNextTurn) {
    fighter.cudChewBerryId = consumedId;
    fighter.cudChewTurnsLeft = 2;
  }
  const frac = abilityOf(fighter)?.berryHealFraction;
  if (eaten && frac && fighter.currentHp > 0) {
    const heal = healFighter(fighter, Math.max(1, Math.floor(fighter.maxHp * frac)));
    if (heal > 0) fighter.pendingCheekPouchHeal = (fighter.pendingCheekPouchHeal ?? 0) + heal;
  }
}

/**
 * 이 날씨에 맞는 바위(뜨거운바위 등)를 지닌 쪽이 있으면 그 보너스 턴수를, 없으면 0을 반환한다.
 * 양쪽 다 지닐 일은 없지만(도구는 하나씩) 방어적으로 둘 다 확인해서 더 큰 쪽을 쓴다.
 * **설치한 포켓몬이 없는 경우(사용자가 시작 때 직접 고른 수동 날씨)에만 쓴다.** 특성·기술로 날씨를 건 경우는 건 쪽의 유효 도구만 본다
 * (`weatherRockBonusOfItem` — 8.3 D3-fix-26, Showdown `durationCallback(source)` → `source.hasItem`).
 */
function weatherRockBonus(weather: WeatherKind, aSlot: EvaluatorSlot, bSlot: EvaluatorSlot): number {
  const aItem = aSlot.item ? getItem(aSlot.item) : undefined;
  const bItem = bSlot.item ? getItem(bSlot.item) : undefined;
  const aBonus = aItem?.weatherDurationBonus?.weather === weather ? aItem.weatherDurationBonus.bonus : 0;
  const bBonus = bItem?.weatherDurationBonus?.weather === weather ? bItem.weatherDurationBonus.bonus : 0;
  return Math.max(aBonus, bBonus);
}

/** 도구 하나가 이 날씨의 연장 바위면 보너스 턴수, 아니면 0(8.3 D3-fix-26: 날씨를 건 포켓몬의 유효 도구만 본다) */
export function weatherRockBonusOfItem(weather: WeatherKind, item: ReturnType<typeof getItem>): number {
  return item?.weatherDurationBonus?.weather === weather ? item.weatherDurationBonus.bonus : 0;
}

/** 배틀 시작 시점의 유효 도구 — 도구 효과를 막는 특성(서투름 등)이면 없음(매직룸은 시작 때 걸려 있을 수 없다) */
/**
 * 배틀 시작 등장 시점의 실효 스피드 — 시작에는 날씨·상태·필드·순풍·랭크가 아직 없어 영향을 주는 보정은 **구애스카프(×1.5)·검은철구(×0.5)** 둘뿐이다
 * (Showdown `getActionSpeed`, 8.3 D3-fix-49 E8-39). 턴 순서 계산과 같은 `computeSpeedWithEffects`를 쓰므로 반올림이 같다. 서투름·매직룸이면 도구 무효(startItemOf).
 */
function startSpeedOf(fighter: BattleFighterState): number {
  return computeSpeedWithEffects({ realSpe: fighter.realStats.spe, stage: 0, ability: undefined, item: startItemOf(fighter), status: null, weather: undefined, field: undefined, unburdenActive: false, tailwind: false });
}

/**
 * 배틀 시작 등장 순서 — a가 먼저면 true. 날씨(resolveEntryWeather)와 위협·필드·트레이스 등(resolveEntryAbilityEffects)이 **같은 결과**를 쓰도록
 * 한 번만 정하고 캐시한다(Showdown은 한 큐를 한 번 정렬한다). 스피드가 같을 때만 `random`을 한 번 소비하고(`< 0.5`이면 a 먼저), **난수 인자가 없으면 a 먼저**(결정론 유지).
 * 순서가 실제로 필요한 순간에만 호출되므로(두 함수의 조기 반환 뒤) 순서가 무관한 장면은 난수를 쓰지 않는다. (8.3 D3-fix-49 E8-37·39)
 */
function makeStartOrder(a: BattleFighterState, b: BattleFighterState, random?: () => number): () => boolean {
  let cached: boolean | undefined;
  return () => {
    if (cached === undefined) {
      const sa = startSpeedOf(a);
      const sb = startSpeedOf(b);
      cached = sa !== sb ? sa > sb : random ? random() < 0.5 : true;
    }
    return cached;
  };
}

/**
 * 감미로운꿀(lowersOpponentEvasionOnEntry) 등장 효과 — 시작·교체·메가·트레이스 복사가 같은 본문을 쓴다(8.3 D3-fix-49 E8-38).
 * 포켓몬당 배틀 1회(`syrupTriggered`, 대타 앞에서도 소모), 상대가 대타를 세웠으면 효과 없음, 아니면 회피율 변화(심술꾸러기는 +1로 반전).
 */
export function applySyrupOnEntry(fighter: BattleFighterState, opponent: BattleFighterState, delta: number, pokemonName: string, opponentName: string, log: string[]): void {
  if (fighter.syrupTriggered) return;
  fighter.syrupTriggered = true;
  log.push(`${pokemonName}의 꿀에서 달콤한 향기가 나고 있다!`);
  if (opponent.substituteHp !== undefined) {
    log.push(`${opponentName}에게는 효과가 없었다!`);
    return;
  }
  const ability = abilityOf(opponent);
  if (blocksStatDrop(opponent, ability, "evasion")) {
    log.push(`${opponentName}의 ${ability!.name}! 회피율이 떨어지지 않는다!`);
    return;
  }
  // 미러아머면 꿀을 뿌린 쪽이 받는다(8.6 A5). 이미 −6이면 반사도 없다
  const reflects = !!ability?.reflectsOpponentStatDrops && opponent.accuracyStages.evasion > -6;
  if (reflects) log.push(`${opponentName}의 ${ability!.name}! 능력을 떨어뜨리는 효과를 되받아쳤다!`);
  const [target, targetName] = reflects ? [fighter, pokemonName] : [opponent, opponentName];
  const before = target.accuracyStages.evasion;
  target.accuracyStages = withAccStage(target.accuracyStages, "evasion", Math.max(-6, Math.min(6, before + abilityStageDelta(target, delta))));
  if (target.accuracyStages.evasion > before) log.push(`${targetName}의 회피율이 올라갔다!`);
  if (target.accuracyStages.evasion >= before) return;
  log.push(`${targetName}의 회피율이 떨어졌다!`);
  const reaction = abilityOf(target);
  for (const rise of applyOwnStatDropReaction(target, reaction, 1)) log.push(dropReactionText(targetName, reaction!.boostsStatOnOwnStatDrop!.stat, rise));
}

/**
 * 시작 날씨의 설정자 — 자기 특성이 날씨를 깔면 그것, 트레이스면 **복사할 상대의 날씨 특성**(복사를 날씨 판정보다 먼저 확정한다, 8.3 D3-fix-49 E8-34 R2).
 * 싱글 시작에서 복사한 날씨는 상대가 까는 날씨와 같으므로, 달라지는 건 날씨의 주인(= 날씨 바위 판정 대상)뿐이고 Showdown은 먼저 처리된 쪽이 주인이다.
 */
function weatherSetterOf(fighter: BattleFighterState, opponent: BattleFighterState): Ability | undefined {
  const own = fighter.effectiveAbilityId ? getAbility(fighter.effectiveAbilityId) : undefined;
  if (own?.setsWeather) return own;
  if (own?.copiesOpponentAbilityOnEntry && opponent.effectiveAbilityId && !isUncopyableAbility(opponent.effectiveAbilityId)) {
    const copied = getAbility(opponent.effectiveAbilityId);
    if (copied?.setsWeather) return copied;
  }
  return undefined;
}

function startItemOf(fighter: BattleFighterState): ReturnType<typeof getItem> {
  return abilityOf(fighter)?.disablesOwnItemEffects || !fighter.currentItemId ? undefined : getItem(fighter.currentItemId);
}

/**
 * 사용자가 날씨를 직접 고르지 않았을 때, 양쪽 특성(가뭄/잔비/모래날림 등 setsWeather)을 확인해서
 * 배틀 시작과 동시에 날씨를 자동으로 바꾼다.
 *
 * 양쪽 다 날씨 특성이면 실효 스피드가 빠른 쪽부터 순서대로 발동한다(사용자 확인) — "우선권"이
 * 있는 게 아니라 그냥 둘 다 발동하는데, 날씨 기술/특성은 이미 **다른** 날씨가 있으면 덮어쓰는
 * 규칙이라, 나중에(=스피드가 느린 쪽이) 발동하는 쪽의 날씨가 결국 최종적으로 남는다. 로그에도 두
 * 특성이 순서대로 발동하는 걸 그대로 보여준다. 같은 날씨 특성끼리면 두 번째는 아무 일도 없다.
 *
 * 챔피언스는 특성으로 걸리든 사용자가 수동으로 고르든 날씨에 5턴 카운트다운이 있다(사용자 확인 —
 * 본가와 달리 날씨 특성이 무제한 지속이 아님). 그래서 여기서도 기술로 걸 때(resolveAction의
 * Move.setsWeather 처리)와 똑같이 WEATHER_DURATION(+바위 보너스)을 turnsRemaining으로 채운다.
 */
function resolveEntryWeather(
  aSlot: EvaluatorSlot,
  aFighter: BattleFighterState,
  bSlot: EvaluatorSlot,
  bFighter: BattleFighterState,
  manualWeather: WeatherKind | undefined,
  aFirst: () => boolean,
): { weather: WeatherKind | undefined; weatherTurnsRemaining: number | undefined; announcements: string[] } {
  if (manualWeather) {
    return {
      weather: manualWeather,
      weatherTurnsRemaining: WEATHER_DURATION + weatherRockBonus(manualWeather, aSlot, bSlot),
      announcements: [],
    };
  }

  const aAbility = weatherSetterOf(aFighter, bFighter);
  const bAbility = weatherSetterOf(bFighter, aFighter);
  if (!aAbility?.setsWeather && !bAbility?.setsWeather) {
    return { weather: manualWeather, weatherTurnsRemaining: undefined, announcements: [] };
  }

  const announce = (slot: EvaluatorSlot, ability: Ability, weather: WeatherKind) => {
    const pokemonName = getPokemon(slot.pokemonId)?.name ?? "포켓몬";
    return `${pokemonName}의 ${ability.name}! 날씨가 ${weather}${roEuro(weather)} 바뀌었다!`;
  };

  if (aAbility?.setsWeather && bAbility?.setsWeather) {
    // 둘 다 날씨 특성 보유: 스피드가 빠른 쪽부터 순서대로 발동하고, 나중에(느린 쪽이) 발동하는
    // 날씨가 덮어써서 최종적으로 남는다.
    const aFaster = aFirst();
    const [firstSlot, firstAbility, firstFighter] = aFaster ? ([aSlot, aAbility, aFighter] as const) : ([bSlot, bAbility, bFighter] as const);
    const [secondSlot, secondAbility, secondFighter] = aFaster ? ([bSlot, bAbility, bFighter] as const) : ([aSlot, aAbility, aFighter] as const);
    // 같은 날씨 특성끼리면 두 번째는 이미 같은 날씨라 아무 일도 없다(발동 문구·턴 재충전 없음 — 본가 규칙).
    // 지속 턴 보너스도 먼저 발동한 쪽의 바위만 본다.
    if (firstAbility.setsWeather === secondAbility.setsWeather) {
      const weather = firstAbility.setsWeather!;
      return {
        weather,
        weatherTurnsRemaining: WEATHER_DURATION + weatherRockBonusOfItem(weather, startItemOf(firstFighter)),
        announcements: [announce(firstSlot, firstAbility, weather)],
      };
    }
    const weather = secondAbility.setsWeather!;
    return {
      weather,
      // 최종 날씨는 나중에 발동한 쪽의 것 — 그쪽의 유효 도구만 본다(8.3 D3-fix-26)
      weatherTurnsRemaining: WEATHER_DURATION + weatherRockBonusOfItem(weather, startItemOf(secondFighter)),
      announcements: [
        announce(firstSlot, firstAbility, firstAbility.setsWeather!),
        announce(secondSlot, secondAbility, weather),
      ],
    };
  }

  const aWins = !!aAbility?.setsWeather;
  const winnerSlot = aWins ? aSlot : bSlot;
  const winnerFighter = aWins ? aFighter : bFighter;
  const winnerAbility = (aWins ? aAbility : bAbility)!;
  const weather = winnerAbility.setsWeather!;

  return {
    weather,
    weatherTurnsRemaining: WEATHER_DURATION + weatherRockBonusOfItem(weather, startItemOf(winnerFighter)),
    announcements: [announce(winnerSlot, winnerAbility, weather)],
  };
}

/**
 * 풍선(Item.grantsGroundImmunity): 지닌 채로 등장하면 안내 문구를 한 번 낸다(배틀 시작·교체
 * 등장 공통). 기절 중이면 호출하지 않는다.
 */
export function balloonEntryAnnouncement(fighter: BattleFighterState): string | undefined {
  const item = fighter.currentItemId ? getItem(fighter.currentItemId) : undefined;
  if (!item?.grantsGroundImmunity) return undefined;
  const name = getPokemon(fighter.slot.pokemonId)?.name ?? "포켓몬";
  return `${name}${eunNeun(name)} ${item.name}${roEuro(item.name)} 인해 공중에 떠있다!`;
}

/** 변신할 수 없는가(Showdown pokemon.transformInto, 8.3 D3-fix-119): 상대 기절·상대 일루전 위장 중·상대 대타·상대나 자신이 이미 변신. 괴짜(시작·교체 등장)·변신 기술·AI가 같이 쓴다 */
export function transformBlocked(self: BattleFighterState, target: BattleFighterState): boolean {
  return isFainted(target) || !!target.illusionAs || target.substituteHp !== undefined || !!target.transformed || !!self.transformed;
}

/** 변신 원복(Showdown clearVolatile → baseSpecies·baseMoveSlots, 8.3 D3-fix-119): 실능·기술 PP·변신 표지를 변신 전으로. 타입·특성은 performSwitch의 기존 원복이 맡는다 */
export function revertTransform(f: BattleFighterState): void {
  if (!f.transformed || !f.preTransform) return;
  f.realStats = f.preTransform.realStats;
  f.remainingPp = { ...f.preTransform.remainingPp }; // 복제된 상태끼리 preTransform을 공유하므로 복사
  f.preTransform = f.transformed = f.transformedWeightKg = f.transformedIntoPokemonId = f.transformedIntoMegaStone = undefined;
}

/**
 * 변신(Move.transformsIntoTarget)·괴짜(Ability.transformsIntoOpponentOnEntry) 공통 처리 —
 * self를 target으로 변신시킨다. 타입·5실능(HP 제외)·특성·능력 랭크(급소율 포함)·기술 목록을
 * target 것으로 복사하고, 복사한 기술의 PP는 각 min(5, 원래 최대 PP)로 채운다. 현재 HP·maxHp·
 * 주 상태이상은 유지. slot.pokemonId(종 자체)는 바꾸지 않는다 — 종별타입 기술 정도만 원본 종 기준으로 남고,
 * 몸무게는 transformedWeightKg로 대상 것을 복사한다(Showdown weighthg, 8.3 D3-fix-96). transformedIntoPokemonId만
 * 따로 세워서 BattleBoard가 이름은 그대로 두고 스프라이트·타입 배지만 대상 종으로 보여준다.
 */
export function applyTransform(self: BattleFighterState, target: BattleFighterState): void {
  self.preTransform = { realStats: self.realStats, remainingPp: self.remainingPp };
  self.types = [...target.types];
  self.realStats = {
    ...self.realStats,
    atk: target.realStats.atk,
    def: target.realStats.def,
    spa: target.realStats.spa,
    spd: target.realStats.spd,
    spe: target.realStats.spe,
  };
  setEffectiveAbility(self, target.effectiveAbilityId);
  self.stages = dropGains(target.stages);
  self.accuracyStages = { ...target.accuracyStages };
  self.critStage = target.critStage;
  self.remainingPp = Object.fromEntries(
    Object.keys(target.remainingPp).map((id) => [id, Math.min(5, getMove(id)?.pp ?? 5)]),
  );
  self.transformed = true;
  self.transformedWeightKg = fighterWeightKg(target);
  // target이 이미 변신 중이면(메타몽 vs 메타몽처럼) target이 지금 보이는 모습을 그대로 물려받는다.
  self.transformedIntoPokemonId = target.transformedIntoPokemonId ?? target.slot.pokemonId;
  // target이 변신 시점에 메가진화 상태였으면 그 메가스톤까지 그대로 복제(이미지 표시용).
  self.transformedIntoMegaStone = target.hasMegaEvolved
    ? (target.transformedIntoMegaStone ?? target.megaStone)
    : undefined;
}

/**
 * 위협(상대 공격 하락)·일렉트릭메이커(필드 설치)·트레이스(상대 특성 복사)·괴짜(상대로 변신) —
 * 배틀 시작과 동시에 발동하는 특성을 한 번에 처리한다. 가뭄류(날씨)와 같은 이유로 실효 스피드가
 * 빠른 쪽부터 순서대로 적용한다. fighterA/fighterB는 이 함수 안에서 직접 변형된다(랭크 반영,
 * 특성 교체, 변신). 두 쪽 다 트레이스면 먼저 발동하는 쪽이 상대의 "원래" 특성을 복사하고, 나중
 * 쪽은 그 시점에 이미 바뀐 상대 특성을 복사한다(본가와 동일한 순서 의존성).
 */
function resolveEntryAbilityEffects(
  aSlot: EvaluatorSlot,
  aFighter: BattleFighterState,
  bSlot: EvaluatorSlot,
  bFighter: BattleFighterState,
  aFirst: () => boolean,
): { field: FieldKind | undefined; fieldTurnsRemaining: number | undefined; announcements: string[] } {
  const aAbility = aFighter.effectiveAbilityId ? getAbility(aFighter.effectiveAbilityId) : undefined;
  const bAbility = bFighter.effectiveAbilityId ? getAbility(bFighter.effectiveAbilityId) : undefined;
  if (
    ![aAbility, bAbility].some((x) => x?.boostsStatOnEntry || x?.downloadBoostOnEntry || x?.slowStart) &&
    !aAbility?.lowersOpponentStatOnEntry &&
    !bAbility?.lowersOpponentStatOnEntry &&
    !aAbility?.setsFieldOnEntry &&
    !bAbility?.setsFieldOnEntry &&
    !aAbility?.copiesOpponentAbilityOnEntry &&
    !bAbility?.copiesOpponentAbilityOnEntry &&
    !aAbility?.revealsOpponentItemOnEntry &&
    !bAbility?.revealsOpponentItemOnEntry &&
    !aAbility?.transformsIntoOpponentOnEntry &&
    !bAbility?.transformsIntoOpponentOnEntry &&
    !aAbility?.negatesWeather &&
    !bAbility?.negatesWeather &&
    !aAbility?.revealsThreateningMovesOnEntry &&
    !bAbility?.revealsThreateningMovesOnEntry &&
    !aAbility?.revealsStrongestOpponentMoveOnEntry &&
    !bAbility?.revealsStrongestOpponentMoveOnEntry &&
    !aAbility?.clearsAllScreensOnEntry &&
    !bAbility?.clearsAllScreensOnEntry &&
    !aAbility?.lowersOpponentEvasionOnEntry &&
    !bAbility?.lowersOpponentEvasionOnEntry
  ) {
    return { field: undefined, fieldTurnsRemaining: undefined, announcements: [] };
  }

  const aFaster = aFirst();
  const order = aFaster
    ? [
        { slot: aSlot, fighter: aFighter, ability: aAbility, opponent: bFighter, opponentSlot: bSlot },
        { slot: bSlot, fighter: bFighter, ability: bAbility, opponent: aFighter, opponentSlot: aSlot },
      ]
    : [
        { slot: bSlot, fighter: bFighter, ability: bAbility, opponent: aFighter, opponentSlot: aSlot },
        { slot: aSlot, fighter: aFighter, ability: aAbility, opponent: bFighter, opponentSlot: bSlot },
      ];

  let field: FieldKind | undefined;
  let fieldTurnsRemaining: number | undefined;
  const announcements: string[] = [];

  // 배리어프리(Screen Cleaner)의 스크린 제거는 배틀 시작 시점엔 스크린이 없어 무의미하다.
  // 교체로 등장할 때는 applyEntryAbilityOnSwitchIn이 편(side) 스크린을 지운다(§6-3).

  // 한 특성의 등장 효과 — 트레이스가 복사한 특성도 같은 본문으로 한 번 더 돌린다(8.3 D3-fix-49 E8-34). 날씨는 resolveEntryWeather가 따로 끝냈다.
  const runEntry = ({ slot, fighter, ability, opponent, opponentSlot }: { slot: EvaluatorSlot; fighter: BattleFighterState; ability: Ability; opponent: BattleFighterState; opponentSlot: EvaluatorSlot }) => {
    const pokemonName = getPokemon(slot.pokemonId)?.name ?? "포켓몬";

    if (ability.lowersOpponentStatOnEntry) {
      applyIntimidateWithReaction(opponent, fighter, ability, announcements);
    }
    applyEntrySelfBoost(fighter, opponent, ability, false, pokemonName, announcements);
    // 감미로운꿀(포챔스판): 등장 시 상대의 회피율을 1랭크 떨어뜨린다(위협의 회피율 버전).
    if (ability.lowersOpponentEvasionOnEntry !== undefined) {
      applySyrupOnEntry(fighter, opponent, ability.lowersOpponentEvasionOnEntry, pokemonName, getPokemon(opponentSlot.pokemonId)?.name ?? "상대", announcements);
    }
    if (ability.setsFieldOnEntry) {
      if (field === ability.setsFieldOnEntry) {
        announcements.push(`${pokemonName}의 ${ability.name}! 하지만 이미 같은 필드가 있어 실패했다!`);
      } else {
        field = ability.setsFieldOnEntry;
        // 그라운드코트: 필드를 편 쪽이 이 도구를 지녔으면 지속시간이 늘어난다(기본 5턴 + 3 = 8턴).
        const fighterItem = fighter.currentItemId ? getItem(fighter.currentItemId) : undefined;
        fieldTurnsRemaining = FIELD_DURATION + (fighterItem?.fieldDurationBonus ?? 0);
        announcements.push(`${pokemonName}의 ${ability.name}! ${FIELD_ENTRY_ANNOUNCEMENT[field]}`);
      }
    }
    // 괴짜(Imposter): 등장하자마자 상대로 변신한다(변신 기술과 같은 처리). 메타몽 전용.
    if (ability.transformsIntoOpponentOnEntry && !transformBlocked(fighter, opponent)) {
      applyTransform(fighter, opponent);
      const opponentName = getPokemon(opponentSlot.pokemonId)?.name ?? "상대";
      announcements.push(
        `${pokemonName}의 ${ability.name}! ${pokemonName}${eunNeun(pokemonName)} ${opponentName}${roEuro(opponentName)} 변신했다!`,
      );
      // 복사한 특성의 시작 효과(Showdown transformInto → setAbility(isTransform) → onStart, 8.3 D3-fix-116 S34). 트레이스와 같은 자리
      const copied = fighter.effectiveAbilityId ? getAbility(fighter.effectiveAbilityId) : undefined;
      if (copied) runEntry({ slot, fighter, ability: copied, opponent, opponentSlot });
    }
    // 날씨부정(에어록/날씨부정): 등장하자마자 두 줄로 알린다. 실제 날씨 무시 처리는 activeWeather가 담당.
    if (ability.negatesWeather) {
      announcements.push(`${pokemonName}의 ${ability.name}!`);
      announcements.push(`날씨의 영향이 없어졌다!`);
    }
    // 위험예지: 상대가 지닌 기술 중 자신에게 효과가 굉장한(상성 > 1) 기술이나 일격필살기(tags "일격")가
    // 하나라도 있으면 한 줄로 알린다. 배틀 수치 영향 없음(통찰과 같은 정보 표시 훅).
    if (ability.revealsThreateningMovesOnEntry) {
      const threatened = Object.keys(opponent.remainingPp).some((mid) => {
        const m = getMove(mid);
        if (!m) return false;
        if ((m.tags ?? []).includes("일격")) return true;
        return !!m.type && getEffectiveness(m.type, fighter.types) > 1;
      });
      if (threatened) {
        announcements.push(`${pokemonName}${eunNeun(pokemonName)} 몸을 떨었다!`);
      }
    }
    // 예지몽: 상대가 지닌 기술 중 가장 위력이 높은 것을 한 줄로 알린다(통찰 패턴, 정보 표시 전용).
    if (ability.revealsStrongestOpponentMoveOnEntry) {
      let best: Move | undefined;
      for (const mid of Object.keys(opponent.remainingPp)) {
        const m = getMove(mid);
        if (!m) continue;
        if (!best || (m.power ?? 0) > (best.power ?? 0)) best = m;
      }
      if (best) {
        const opponentName = getPokemon(opponentSlot.pokemonId)?.name ?? "상대";
        announcements.push(
          `${pokemonName}${eunNeun(pokemonName)} ${opponentName}의 ${best.name}${eulReul(best.name)} 간파했다!`,
        );
      }
    }
    // 통찰: 상대가 도구를 지녔을 때만 두 줄로 알린다. 배틀 수치 영향 없음(정보 표시 전용).
    if (ability.revealsOpponentItemOnEntry && opponent.currentItemId) {
      const revealedItem = getItem(opponent.currentItemId);
      if (revealedItem) {
        announcements.push(`${pokemonName}의 ${ability.name}!`);
        announcements.push(
          `${pokemonName}${eunNeun(pokemonName)} ${revealedItem.name}${eulReul(revealedItem.name)} 통찰했다!`,
        );
      }
    }
  };

  for (const entry of order) {
    if (!entry.ability) continue;
    runEntry({ ...entry, ability: entry.ability });
    // 트레이스: 상대의 현재 특성을 복사하고, 복사한 특성의 등장 효과를 같은 자리에서 한 번 더 돌린다
    if (entry.ability.copiesOpponentAbilityOnEntry && entry.opponent.effectiveAbilityId && !isUncopyableAbility(entry.opponent.effectiveAbilityId)) {
      const copiedAbility = getAbility(entry.opponent.effectiveAbilityId);
      setEffectiveAbility(entry.fighter, entry.opponent.effectiveAbilityId);
      const pokemonName = getPokemon(entry.slot.pokemonId)?.name ?? "포켓몬";
      const opponentName = getPokemon(entry.opponentSlot.pokemonId)?.name ?? "상대";
      const copiedName = copiedAbility?.name ?? "특성";
      announcements.push(`${pokemonName}의 ${entry.ability.name}! ${opponentName}의 ${copiedName}${eulReul(copiedName)} 복사했다!`);
      if (copiedAbility) runEntry({ ...entry, ability: copiedAbility });
    }
  }

  return { field, fieldTurnsRemaining, announcements };
}

/** 한 진영의 초기 구성. 배틀타워는 slots 3개, 향후 다른 포맷을 위해 길이는 고정하지 않는다. */
interface SideInit {
  slots: EvaluatorSlot[];
  /** slots와 같은 순서의 기술 목록. movesList[i]가 slots[i]의 지닌 기술. */
  movesList: Move[][];
  /** 선봉(리드) 인덱스. 생략 시 0 = 첫 슬롯이 리드. */
  leadIndex?: number;
}

/** random: 시작 등장 순서의 스피드 동률을 가를 난수(8.3 D3-fix-49 E8-37). 생략하면 동률은 a 먼저 */
export function createBattleState(init: { a: SideInit; b: SideInit; weather?: WeatherKind }, random?: () => number): BattleState {
  const leadA = init.a.leadIndex ?? 0;
  const leadB = init.b.leadIndex ?? 0;
  const partyA = init.a.slots.map((slot, i) => createFighterState(slot, init.a.movesList[i] ?? []));
  const partyB = init.b.slots.map((slot, i) => createFighterState(slot, init.b.movesList[i] ?? []));
  const aSlot = init.a.slots[leadA];
  const bSlot = init.b.slots[leadB];
  const fighterA = partyA[leadA];
  const fighterB = partyB[leadB];
  const aFirst = makeStartOrder(fighterA, fighterB, random);
  const makeSide = (party: BattleFighterState[], lead: number): BattleSide => {
    const switchOrder = party.map((_, i) => i);
    [switchOrder[0], switchOrder[lead]] = [lead, 0];
    return { party, activeIndex: lead, hazards: emptyHazardState(), screens: {}, switchOrder };
  };
  const sideA = makeSide(partyA, leadA);
  const sideB = makeSide(partyB, leadB);
  // 일루전(§6-1): 시작 특성보다 먼저 위장한다(Showdown onBeforeSwitchIn, 8.3 D3-fix-119). 변신으로 복사한 일루전은 켜지 않는다
  for (const side of [sideA, sideB]) {
    const lead = side.party[side.activeIndex];
    if (abilityOf(lead)?.illusion) lead.illusionAs = computeIllusionTarget(side);
  }
  const {
    weather: resolvedWeather,
    weatherTurnsRemaining,
    announcements: weatherAnnouncements,
  } = resolveEntryWeather(aSlot, fighterA, bSlot, fighterB, init.weather, aFirst);
  const {
    field: entryField,
    fieldTurnsRemaining,
    announcements: abilityAnnouncements,
  } = resolveEntryAbilityEffects(aSlot, fighterA, bSlot, fighterB, aFirst);

  const state: BattleState = {
    a: fighterA,
    b: fighterB,
    sideA,
    sideB,
    weather: resolvedWeather,
    weatherTurnsRemaining,
    field: entryField,
    fieldTurnsRemaining,
    turnNumber: 0,
    entryAnnouncements: [...weatherAnnouncements, ...abilityAnnouncements],
  };
  // 기분파(캐스퐁): 등장 시점의 유효 날씨(날씨부정 반영)에 맞춰 타입을 맞춰둔다.
  applyForecastForm(state.a, activeWeather(state));
  applyForecastForm(state.b, activeWeather(state));
  // 의태(메더): 등장 시점 필드에 맞춰 타입을 맞춰둔다(첫 턴 시작 훅이 안내는 따로 낸다).
  refreshMimicryTypes(state, state.entryAnnouncements);

  // 시드류: 배틀 시작 시점에 이미 필드가 깔려 있으면(등장 특성으로 방금 깔린 경우 포함) 발동.
  state.entryAnnouncements.push(...triggerTerrainSeeds(state));
  // 하양허브(8.3 D3-fix-49 E8-36): 시작 등장 처리가 모두 끝난 뒤 위협으로 내려간 능력을 즉시 복구
  finishEntryBundle(state, state.entryAnnouncements);

  // 풍선: 지니고 등장하면 공중에 떠있다는 안내를 낸다.
  for (const msg of [balloonEntryAnnouncement(state.a), balloonEntryAnnouncement(state.b)]) {
    if (msg) state.entryAnnouncements.push(msg);
  }
  // 틀깨기류(ver.2.0 — 사용자 요청): 리드가 틀깨기면 "○○○의 틀깨기!"
  for (const f of [state.a, state.b]) {
    const ability = abilityOf(f);
    if (ability?.bypassesDefensiveAbilities) state.entryAnnouncements.push(`${getPokemon(f.slot.pokemonId)?.name ?? "포켓몬"}의 ${ability.name}!`);
  }

  return state;
}

/**
 * 지닌 기술 중 PP가 남은 게 하나라도 있는지. 전부 0이면(또는 애초에 기술이 없으면) 발버둥을
 * 자동으로 써야 한다는 뜻이라, UI(BattleLogPage)가 기술 선택을 요구하지 않고 곧장 STRUGGLE_MOVE로
 * 진행하도록 이 함수로 판단한다.
 */
export function hasUsableMove(fighter: BattleFighterState): boolean {
  return Object.values(fighter.remainingPp).some((pp) => pp > 0);
}

/**
 * 배틀 중 몸무게(kg, 헤비메탈 등 특성 배율 전). 히어로폼이면 그 폼 몸무게, 아니면 슬롯 폼 기준
 * (메가진화는 실제로 선언했을 때만). 엔진 위력 계산과 AI 피해 예측이 같은 값을 쓰도록 공용으로 둔다(8.3 fix-71 R1).
 */
export function fighterWeightKg(fighter: BattleFighterState): number | undefined {
  if (fighter.transformedWeightKg !== undefined) return fighter.transformedWeightKg;
  const pk = getPokemon(fighter.slot.pokemonId);
  if (!pk) return undefined;
  if (fighter.isHeroForm && pk.heroForm?.weightKg !== undefined) return pk.heroForm.weightKg;
  return getEffectiveForm(pk, fighter.slot, { ignoreMega: !fighter.hasMegaEvolved }).weightKg;
}

export function isFainted(fighter: BattleFighterState): boolean {
  return fighter.currentHp <= 0;
}

function cloneFighter(fighter: BattleFighterState): BattleFighterState {
  return {
    ...fighter,
    stages: { ...fighter.stages },
    statStagesAtTurnStart: fighter.statStagesAtTurnStart ? { ...fighter.statStagesAtTurnStart } : undefined,
    accuracyStages: { ...fighter.accuracyStages },
    status: { ...fighter.status },
    volatile: { active: { ...fighter.volatile.active } },
    remainingPp: { ...fighter.remainingPp },
    usedMoveIds: { ...fighter.usedMoveIds },
    ownMoveTypeBoosts: { ...fighter.ownMoveTypeBoosts },
  };
}

/** 편(side) 전체를 깊은 복사한다 — 파티 슬롯 전원 + 설치물 + 스크린. runTurn이 prevState를 안 건드리게 쓴다. */
export function cloneSide(side: BattleSide): BattleSide {
  return {
    party: side.party.map(cloneFighter),
    activeIndex: side.activeIndex,
    hazards: { ...side.hazards },
    screens: { ...side.screens },
    safeguardTurnsRemaining: side.safeguardTurnsRemaining,
    tailwindTurnsRemaining: side.tailwindTurnsRemaining,
    healingWishPending: side.healingWishPending,
    wish: side.wish ? { ...side.wish } : undefined,
    futureSight: side.futureSight ? { ...side.futureSight } : undefined,
    megaUsed: side.megaUsed,
    switchOrder: side.switchOrder, // performSwitch가 새 배열로 바꿔 넣으므로 공유해도 된다
  };
}

/** 편에 활성 슬롯 말고 아직 안 쓰러진 슬롯이 하나라도 있으면 true(파티 길이 1이면 항상 false) */
export function hasLivingReserve(side: BattleSide): boolean {
  return side.party.some((f, i) => i !== side.activeIndex && !isFainted(f));
}

/** 이 편이 전멸했나 — 활성이 쓰러졌고 살아 있는 예비도 없다(8.3 D3-fix-33, Showdown `pokemonLeft` 0). 전멸하면 배틀이 그 자리에서 끝난다 */
export function isSideWiped(state: BattleState, key: FighterKey): boolean {
  return isFainted(state[key]) && !hasLivingReserve(sideOf(state, key));
}

/**
 * 드래곤테일·울부짖기류의 강제 교체가 이 대상에게 막히는지. 흡반(preventsForcedSwitch)은 기술·도구
 * 불문 강제 교체 저항, 뿌리박기(ingrain)는 땅에 붙어 밀려나지 않는다. 울부짖기의 방음(소리 차단)은
 * 기술 자체가 무효라 여기가 아니라 resolveAction 단계에서 걸러진다.
 */
export function isForcedSwitchBlocked(target: BattleFighterState, attackerAbility?: Ability): boolean {
  // 흡반·파수견은 틀깨기 공격측(울부짖기·드래곤테일 등)에 무시당한다(ver.2.0 틀깨기 목록 수정)
  if (resolveEffectiveDefenderAbility(attackerAbility, abilityOf(target))?.preventsForcedSwitch) return true;
  if (hasVolatile(target.volatile, "ingrain")) return true;
  return false;
}

/**
 * 문어굳히기(octolock)·물고버티기(jawLock)에 걸려 "자기 의지로 교체할 수 없는" 상태인지.
 * 고스트타입은 항상 예외(본가 — 도망봉인류가 안 통한다). 기절 후 강제 교체(applySwitch)는
 * 이 함수를 보지 않는다 — 어디까지나 유저가 교체를 "고를 수 있는지"만 판정한다(UI + runTurn
 * 액션 검증에서 참조). fighter가 fainted면 판정 의미가 없어 false.
 */

/** 사슬묶기가 묶을 기술 — 직전에 고른 기술이 자기 기술칸에 있고 PP가 남았으면 그 id. 발버둥은 기술칸에 없어 걸러진다(Showdown disable.onTryHit·onStart, 8.3 D3-fix-101) */
export function lastSlotMoveId(fighter: BattleFighterState): string | undefined {
  const id = fighter.lastMoveId;
  return id && (fighter.remainingPp[id] ?? 0) > 0 ? id : undefined;
}

/** 앙코르가 걸 기술 — 위 조건 + failsEncore가 아님(Showdown encore.onStart) */
export function encorableMoveId(fighter: BattleFighterState): string | undefined {
  const id = lastSlotMoveId(fighter);
  return id && !getMove(id)?.failsEncore ? id : undefined;
}

/**
 * 구애류 잠금으로 지금 쓸 수 있는 유일한 기술 id. 지금 지닌 도구(서투름이면 무효)가 구애류가 아니거나 아직 잠기지
 * 않았으면 null. 화면(턴 진행 버튼)과 배틀 AI가 같은 판정을 쓴다.
 */
export function choiceLockedMoveOf(fighter: BattleFighterState, state?: BattleState): string | null {
  if (!fighter.choiceLockedMoveId || !fighter.currentItemId) return null;
  // 매직룸(트랙 M4) 중엔 구애류도 효과가 없어 잠기지 않는다(잠금 기록은 남아 룸이 끝나면 다시 적용)
  if (abilityOf(fighter)?.disablesOwnItemEffects || state?.magicRoomTurnsRemaining !== undefined) return null;
  return getItem(fighter.currentItemId)?.locksFirstMoveUsed ? fighter.choiceLockedMoveId : null;
}

/** 돌격조끼로 변화기를 고를 수 없는가(서투름·매직룸이면 아니다) — choiceLockedMoveOf와 같은 자리·같은 조건. 선택만 막는다(부른 기술은 안 막음) */
export function blocksStatusMovesOf(fighter: BattleFighterState, state?: BattleState): boolean {
  if (!fighter.currentItemId || abilityOf(fighter)?.disablesOwnItemEffects || state?.magicRoomTurnsRemaining !== undefined) return false;
  return !!getItem(fighter.currentItemId)?.blocksStatusMoves;
}

/** 순풍 지속 턴(쓴 턴 포함) */
export const TAILWIND_DURATION = 4;

/** 특상·다운로드·슬로스타트의 등장(획득) 처리 — 시작·교체·메가·스킬스왑 등이 같은 본문을 쓴다 */
export function applyEntrySelfBoost(self: BattleFighterState, opponent: BattleFighterState, ability: Ability, wonderRoom: boolean, name: string, log: string[]): void {
  if (ability.slowStart) log.push(`${name}${eunNeun(name)} 컨디션이 좋아지지 않는다!`);
  let boost = ability.boostsStatOnEntry;
  if (ability.downloadBoostOnEntry && !isFainted(opponent)) {
    // 상대 랭크만 반영(도구·특성 제외). 원더룸은 실수치는 그대로 두고 랭크만 서로 바꿔 곱한다(Showdown getStat unmodified)
    const { def, spd } = opponent.realStats;
    const { stages } = opponent;
    const higherDef = applyRankStage(def, wonderRoom ? stages.spd : stages.def) >= applyRankStage(spd, wonderRoom ? stages.def : stages.spd);
    boost = { stat: higherDef ? "spa" : "atk", delta: 1 };
  }
  if (!boost) return;
  const before = self.stages[boost.stat];
  self.stages = applyStageDelta(self.stages, boost.stat, boost.delta);
  const label = STAT_LABELS[boost.stat];
  log.push(`${name}의 ${ability.name}! ${name}의 ${label}${iGa(label)} ${self.stages[boost.stat] > before ? "올라갔다" : "더 이상 올라가지 않는다"}!`);
}

/** 유대변화: 공격기로 상대를 쓰러뜨렸을 때 배틀당 1회. 마지막 상대·함께 기절·변신으로 얻은 특성은 미발동 */
export function applyBattleBond(state: BattleState, key: FighterKey): boolean {
  const fighter = state[key];
  const stats = abilityOf(fighter)?.boostsStatsOnKoOnce;
  if (!stats || fighter.bondTriggered || fighter.transformed || isFainted(fighter) || !hasLivingReserve(sideOf(state, opponentKey(key)))) return false;
  fighter.bondTriggered = true;
  for (const stat of stats) fighter.stages = applyStageDelta(fighter.stages, stat, 1);
  return true;
}

/** 변색: 공격기에 맞은 뒤 그 기술의 타입이 된다. 타입 없는 기술·기절·이미 가진 타입(덧붙은 타입 포함)이면 그대로 */
export function applyColorChange(target: BattleFighterState, type: PokemonType | null): boolean {
  if (!type || isFainted(target) || !abilityOf(target)?.changesTypeWhenHit || target.types.includes(type)) return false;
  target.types = [type];
  target.addedType = undefined;
  return true;
}
