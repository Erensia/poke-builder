import type { Move } from "../types/move";
import type { Ability } from "../types/ability";
import type { Item } from "../types/item";
import type { StatStages } from "../types/battleStats";
import type { WeatherKind } from "../types/weather";
import type { FieldKind } from "../types/field";
import type { StatusCondition } from "../types/status";
import { ABILITIES, ITEMS, NATURES, getAbility, getPokemon } from "./data";
import { getEffectiveForm } from "./pokemonForm";
import { burnDamageMultiplier, ignoresBurnAttackPenalty, statusedAttackBoost } from "./statusConditions";
import { damageRollSet, type RollSet } from "./damageFormula";
import { evaluateSlotMatchup, type EvaluatorSlot, type DamageParts } from "./matchupEvaluator";
import { getEffectiveness } from "./typeEffectiveness";
import { EMPTY_ABILITY_POINTS } from "../types/party";
import { computeRealStats, MAX_ABILITY_POINTS_PER_STAT, MAX_ABILITY_POINTS_TOTAL } from "./statCalculator";
import { computeDamage } from "./battlePower";
import type { BaseStats } from "../types/stats";
import type { Pokemon } from "../types/pokemon";
import { rollMatchOf, TOTAL_POINTS, TopLists, type CandidateLists } from "./candidateCards";
import { mixRollSets, statCandidates } from "./latentOpponent";

/**
 * 상대 실능치 역산(ver.2.1 C) — 상대의 HP·방어(특방) 능력 포인트와 성격을 "내가 입힌 데미지 %"로 거꾸로 좁힌다.
 *
 * 게임은 상대 HP를 정수 %(100~0)로만 보여 준다. 후보(HP 포인트 × 방어 포인트 × 특방 포인트 × 성격)마다
 * 관측을 순서대로 재생해서(난수 16단계를 전부 시험) 화면 %와 하나라도 맞는 후보만 남긴다.
 * 데미지는 배틀 엔진(computeDamage)과 같은 정수 공식으로 낸다.
 * 상세: docs/00_기획문서/02_backlog/02_ver.2.0/01_ver.2.1/2.1-backlog.md C.
 */

/**
 * 화면 %를 HP에서 만드는 규칙 — 내림, 단 HP가 남아 있으면 최소 1%. 사용자 실측(2026-10-05, 2.4 X1): 124/215 → 57%(올림이면 58),
 * 30/215 → 13%(올림이면 14), "HP 1이 남아도 1%". 확정되지 않았으니 이 함수 한 곳에서만 바꾼다.
 */
export function displayPercent(hp: number, maxHp: number): number {
  if (hp <= 0) return 0;
  return Math.min(100, Math.max(1, Math.floor((hp * 100) / maxHp)));
}

/** 턴 종료 HP 변화(3.7 A4) — 최대 HP의 n/16을 버림한 값을 더한다(+ 회복, − 피해). 독은 1/8 = 2/16 */
export const END_TURN_EFFECTS = [
  { id: "leftovers", label: "먹다남은음식", sixteenths: 1 },
  { id: "grassy", label: "그래스필드", sixteenths: 1 },
  { id: "poison", label: "독", sixteenths: -2 },
  { id: "leechSeed", label: "씨뿌리기", sixteenths: -2 },
  { id: "curse", label: "저주", sixteenths: -4 },
  { id: "burn", label: "화상", sixteenths: -1 },
  { id: "sandstorm", label: "모래바람", sixteenths: -1 },
  // 자뭉열매는 턴 종료 효과가 아니라 맞은 직후 먹는다 — 화면의 "맞은 뒤 %"에 회복이 이미 섞여 있다는 표시(4.0 F2). 16분율 값은 쓰지 않는다
  { id: "sitrus", label: "자뭉열매 발동", sixteenths: 0 },
] as const;

/** 도구가 있어야 일어나는 효과 — 메가진화하는 포켓몬은 메가스톤을 들고 있어 쓸 수 없다 */
export const ITEM_END_TURN_IDS: readonly string[] = ["leftovers", "sitrus"];

/** 자뭉열매: 맞은 뒤 HP가 최대 HP 1/2 이하면 1회 최대 HP ÷ 이 값만큼 회복(숙성이면 2배) */
const SITRUS_DENOMINATOR = ITEMS.find((i) => i.id === "자뭉열매")?.healsBelowHalfHpDenominator ?? 4;

/** 맹독은 경과 턴 n에 따라 n/16 — id를 `toxic<n>`(1~15)으로 쓴다 */
export const TOXIC_ID = /^toxic([1-9]|1[0-5])$/;

export interface InferenceObservation {
  move: Move;
  critical: boolean;
  /** 맞기 전 화면 % (정수) */
  before: number;
  /** 맞은 뒤 화면 % (정수) */
  after: number;
  /**
   * 이 관측을 맞을 때 상대가 메가진화한 상태면 그 메가폼 이름(`MegaEvolution.form`). 없으면 `InferenceInput.defender`의 폼(2.5 L1).
   * 메가진화는 HP 종족값·포인트·성격이 그대로라, 같은 배분 후보가 관측마다 그 폼의 방어·특방 종족값으로 검사된다.
   */
  megaForm?: string;
  /** 다단히트 기술이 실제로 맞은 타수(3.3 V4). 타수가 하나뿐인 기술은 생략해도 된다 */
  hits?: number;
  /** 맞은 뒤 다음 관측 전까지 일어난 턴 종료 효과(`END_TURN_EFFECTS`의 id). 마지막 관측에서는 쓰지 않는다 */
  endTurn?: readonly string[];
}

export interface InferenceInput {
  /** 내 포켓몬 (포켓몬·특성·도구·성격·포인트). 기술은 관측마다 따로 받는다 */
  attacker: EvaluatorSlot;
  /**
   * 상대 포켓몬의 종·폼. ability/item은 "이렇다고 가정"한 값(모르면 null), nature/points는 무시한다(역산 대상).
   * 관측에 메가폼 태그(`megaForm`)가 하나라도 있으면 메가스톤을 들고 있었던 것이라 모든 관측에서 도구 가정을 끄고,
   * 태그가 붙은 관측은 그 메가폼의 특성으로 계산한다.
   */
  defender: EvaluatorSlot;
  observations: InferenceObservation[];
  attackerStages?: StatStages;
  /** 내 포켓몬의 주 상태이상 (화상이면 물리 공격 반감, 근성·객기는 예외) */
  attackerStatus?: StatusCondition | null;
  defenderStages?: StatStages;
  weather?: WeatherKind;
  field?: FieldKind;
  screen?: "reflect" | "lightScreen" | "auroraVeil";
  /** 화면 % 판정 여유(±%). 0 = 정확히 일치, 1 = ±1% 허용 */
  tolerance?: number;
  /** 상대 스피드 실수치(랭크·도구 반영 전, 8.2 I1) — 알면 고정한다. 자이로볼·일렉트릭볼은 위력이 양측 스피드로 정해진다. 비우면 가능한 값 전체를 평균낸다 */
  opponentSpeed?: number;
  /** 상대 공격 실수치(랭크 반영 전, 8.2 I1) — 알면 고정한다. 속임수는 상대(맞는 쪽)의 공격 스탯으로 데미지가 정해진다. 비우면 가능한 값 전체를 평균낸다 */
  opponentAttack?: number;
  /** 평균낼 때 후보를 이 범위 안으로 좁힌다 — 같은 상대의 스피드·공격 역산 결과(`inferCombined`가 채운다). 직접 입력이 있으면 쓰지 않는다 */
  opponentSpeedRange?: Range;
  opponentAttackRange?: Range;
  /** 후보로 볼 성격 id 목록 — 공격 역산이 이미 걸러낸 성격을 넘겨 같은 상대의 성격을 공유한다(3.1 C2-b). 생략하면 전부 */
  natureIds?: readonly string[];
  /** HP+방어+특방 포인트 합의 상한 — 공격·특공 쪽에 이미 쓴 최소 포인트를 뺀 값(3.1 C2-b 포인트 예산). 생략하면 66 */
  maxPointsSum?: number;
  /** HP+방어+특방 포인트 합의 하한 — 합계 66을 다 쓴다는 전제에서 다른 쪽이 최대로 쓸 수 있는 포인트를 뺀 값(3.3 V5). 관측하지 않은 방어·특방은 남는 포인트를 흡수할 수 있어 그만큼 낮춰 적용한다. 생략하면 0 */
  minPointsSum?: number;
  /** 다른 쪽 관측(공격·스피드)에 쓰인 메가폼 이름 — 이 쪽에 메가 태그가 없어도 메가 전·후를 나란히 보이려고 받는다(3.1 L1-b) */
  viewMegaForms?: readonly string[];
}

export interface NatureGroup {
  id: string;
  label: string;
  natureNames: string[];
  feasible: number;
  total: number;
  /** 가능도 가중 비율(0~1, 전체 합 1) — 이 성격 묶음이 얼마나 그럴듯한지 */
  weight: number;
}

export interface Range {
  min: number;
  max: number;
}

/** 가능도 가중 중심 구간(10%~90%)과 중앙값 — 가능한 후보의 양 끝(Range)보다 훨씬 좁다 */
export interface CentralRange {
  lo: number;
  median: number;
  hi: number;
}

/** 내구 지수(실제 HP × 방어/특방 실수치) — 데미지 %가 실제로 알려 주는 값. support는 가능한 후보 전체의 양 끝 */
export interface BulkEstimate {
  support: Range;
  central: CentralRange;
}

/** 폼별 표시값(3.1 L1-b) — 같은 포인트·성격 후보가 그 폼의 종족값에서 낳는 실수치 범위·내구 지수. 메가 태그가 있을 때만 만든다 */
export interface FormView {
  /** 메가폼 이름(`MegaEvolution.form`), 메가 전은 "" */
  form: string;
  label: string;
  real: Partial<Record<"hp" | "def" | "spd" | "atk" | "spa" | "spe", Range>>;
  bulkPhysical?: BulkEstimate | null;
  bulkSpecial?: BulkEstimate | null;
}

interface FormBase {
  form: string;
  label: string;
  baseStats: BaseStats;
}

/**
 * 표시할 폼 목록 — 메가 태그(관측에 붙은 것 + 다른 쪽 관측이 쓴 것 `extra`)가 하나라도 있으면 [메가 전, 나온 메가폼들], 없으면 [].
 * 메가진화는 포인트·성격이 그대로라 폼마다 종족값만 바꿔 실수치를 낸다.
 */
export function viewForms(pokemon: Pokemon, slot: EvaluatorSlot, tags: (string | undefined)[], extra: readonly string[] = []): FormBase[] {
  const megas = [...new Set([...tags, ...extra].filter((t): t is string => !!t))].filter((f) => pokemon.megaEvolutions?.some((m) => m.form === f));
  if (megas.length === 0) return [];
  const statsOf = (activeMegaForm?: string) => getEffectiveForm(pokemon, { ...slot, activeMegaForm }).baseStats;
  return [
    { form: "", label: "메가 전", baseStats: statsOf() },
    ...megas.map((f) => ({ form: f, label: `메가 후 (${f.replace(/^.*?-/, "")})`, baseStats: statsOf(f) })),
  ];
}

export const emptyRange = (): Range => ({ min: Infinity, max: -Infinity });
export const growRange = (r: Range, v: number) => {
  r.min = Math.min(r.min, v);
  r.max = Math.max(r.max, v);
};
export const finishRange = (r: Range): Range | null => (r.min === Infinity ? null : r);

export interface InferenceResult {
  status: "ok" | "contradiction" | "invalid";
  /** invalid 사유(관측마다). 없으면 null */
  observationErrors: (string | null)[];
  /** 각 관측 하나만으로도 가능한 후보가 있는가 (invalid면 false) */
  singleFeasible: boolean[];
  /** contradiction일 때, 이 관측 하나를 빼면 가능해지는 관측 번호(0부터) */
  culprits: number[];
  total: number;
  feasible: number;
  hp: Range | null;
  def: Range | null;
  spd: Range | null;
  /** 남은 후보 전체에서 본 HP+방어+특방 포인트 합의 범위 — 스탯별 범위를 더한 것보다 좁다(HP·방어는 서로 보완하는 관계). 결합의 포인트 예산이 쓴다(3.6 I1-d) */
  sums: Range | null;
  groups: NatureGroup[];
  /** 남은 후보의 HP 포인트(가로 0~32) × 방어/특방 포인트(세로 0~32) 분포. 관측이 없는 쪽은 null */
  hpDefGrid: Uint8Array | null;
  hpSpdGrid: Uint8Array | null;
  /** 실제 HP 실수치·방어/특방 실수치 범위(참고용) */
  realHp: Range | null;
  realDef: Range | null;
  realSpd: Range | null;
  /**
   * 가능도 가중 결과(2.4 X1) — 난수 16단계 중 관측과 맞는 비율로 후보를 가중한다. 관측이 하나뿐이면 HP·방어가 서로 바뀌어도 같은
   * 내구라 포인트 범위가 0~32로 넓어지지만, 내구 지수와 중심 구간은 훨씬 좁다.
   */
  hpCentral: CentralRange | null;
  defCentral: CentralRange | null;
  spdCentral: CentralRange | null;
  bulkPhysical: BulkEstimate | null;
  bulkSpecial: BulkEstimate | null;
  /** 분포 격자의 가중 값(0~1, 가장 그럴듯한 칸 = 1). hpDefGrid와 같은 배치 */
  hpDefWeights: Float32Array | null;
  hpSpdWeights: Float32Array | null;
  /** 메가 전·후 실수치·내구 지수 나란히 보기(3.1 L1-b) — 메가 태그가 없으면 빈 배열 */
  formViews: FormView[];
  /** 구체적인 후보 카드(3.6 I2) — 남은 SP 순·가능도 순 상위 목록. 후보가 없거나 가중 계산을 하지 않은 호출이면 null */
  candidates: CandidateLists | null;
}

/**
 * 후보(HP·방어·특방 포인트 × 성격 묶음)별 가능도 캐시 — 결합 되풀이(`inferCombined`)처럼 **같은 관측**으로 성격·포인트 합 제한만 바꿔 여러 번 부를 때
 * 후보 하나의 가능도가 그대로라 다시 계산하지 않는다(3.6 I1-a). 관측·상대 종·가정이 바뀌면 새로 만들어야 한다.
 */
interface LikelihoodCache {
  /** [hp][def][spd][성격 묶음 칸] 가능도 — 음수는 아직 계산하지 않음 */
  values: Float64Array;
  /** 성격 묶음 key(`방어배율|특방배율`) → 칸 번호 */
  slots: Map<string, number>;
}

/** 성격 묶음은 방어·특방 보정 3×3 = 최대 9가지 */
const COMBO_SLOTS = 9;

export function createLikelihoodCache(): LikelihoodCache {
  return { values: new Float64Array(33 * 33 * 33 * COMBO_SLOTS).fill(-1), slots: new Map() };
}

/** 분포 격자 한 변 칸 수(포인트 0~32) */
export const GRID = MAX_ABILITY_POINTS_PER_STAT + 1;

/**
 * 극보정 형태인지(3.1 C2-a) — 능력 포인트를 최대(32)로 몰아 넣는 흔한 샘플 배분의 모양: 32가 두 개 이하이고, 32가 아닌 나머지는
 * 합쳐 2 이하(합계 66 = 32 + 32 + 남은 2). 어디까지나 **표시용**이라 역산 계산·가중에는 쓰지 않는다 — 극보정이 아닌 배분을 잡아내는 게
 * 역산의 가치이고, 극보정 후보가 하나도 없으면 "일반적이지 않은 배분"이라는 정보가 된다.
 */
export function isExtremePoints(values: readonly number[]): boolean {
  const rest = values.filter((v) => v !== MAX_ABILITY_POINTS_PER_STAT);
  return values.length - rest.length <= 2 && rest.reduce((sum, v) => sum + v, 0) <= 2;
}

/** 분포 격자(가로 HP × 세로 방어/특방 포인트)에서 가능한 칸 수와 그중 극보정 형태인 칸 수 */
export function countExtremeCells(grid: Uint8Array): { feasible: number; extreme: number } {
  let feasible = 0;
  let extreme = 0;
  grid.forEach((on, i) => {
    if (!on) return;
    feasible++;
    if (isExtremePoints([i % GRID, Math.floor(i / GRID)])) extreme++;
  });
  return { feasible, extreme };
}

/** 다단히트 기술의 가능한 타수 범위. 다단히트가 아니면 null (3.3 V4) */
export function multiHitRange(move: Move): Range | null {
  if (move.multiHitPowers) return { min: move.minHits ?? 1, max: Math.min(move.maxHits ?? move.multiHitPowers.length, move.multiHitPowers.length) };
  if (move.minHits !== undefined && move.maxHits !== undefined) return { min: move.minHits, max: move.maxHits };
  return null;
}

/** 다단히트 기술에 타수가 맞게 들어왔는지 — 타수가 정해진 기술(더블어택)은 생략 가능. 맞으면 null */
export function multiHitError(move: Move, hits: number | undefined, fainted = false): string | null {
  const range = multiHitRange(move);
  if (!range) return null;
  const n = hits ?? (range.min === range.max ? range.min : undefined);
  if (n === undefined) return "맞은 타수를 골라 주세요";
  // 쓰러뜨린 다단히트는 최소 타수에 못 미쳐도 멈춘다(8.2 I1) — 1타째에 쓰러졌어도 된다
  const min = fainted ? 1 : range.min;
  return Number.isInteger(n) && n >= min && n <= range.max ? null : `타수는 ${min}~${range.max}회예요`;
}

/** 고정 데미지·변화기 등은 정수 데미지 공식이 맞지 않아 역산에서 뺀다 */
export function inferenceUnsupportedReason(move: Move): string | null {
  if (move.category === "status" || move.category === null) return "데미지를 주지 않는 기술";
  return null;
}

/** 방어에 영향을 주는 특성 (역산 화면의 "상대 특성 가정" 목록) */
export const DEFENSE_ABILITY_CANDIDATES: Ability[] = ABILITIES.filter(
  (a) =>
    a.modifiers?.some((m) => m.scope === "defense") ||
    a.reducesSuperEffectiveDamageMultiplier !== undefined ||
    a.preventsCritsAgainstSelf ||
    a.doublesBerryEffect,
);

/** 방어에 영향을 주는 도구 (반감 열매·돌격조끼) */
export const DEFENSE_ITEM_CANDIDATES: Item[] = ITEMS.filter((i) => i.resistsSuperEffectiveType !== undefined || i.statMultiplier?.stat === "spd");

export function natureMult(stat: "atk" | "def" | "spa" | "spd" | "spe", increased: string | null | undefined, decreased: string | null | undefined): number {
  if (increased === stat) return 1.1;
  if (decreased === stat) return 0.9;
  return 1;
}

/** 성격 보정을 읽는 두 스탯(공격 쪽 추론은 atk·spa, 방어 쪽은 def·spd) */
type NatureStat = "atk" | "spa" | "def" | "spd";
const NATURE_STAT_LABEL: Record<NatureStat, string> = { atk: "공격", spa: "특공", def: "방어", spd: "특방" };

/** 성격 15종을 관측이 쓰는 두 스탯의 보정이 같은 것끼리 묶은 것 */
export interface NatureCombo {
  key: string;
  multA: number;
  multB: number;
  label: string;
  natureNames: string[];
  /** 이 묶음의 대표 성격(evaluateSlotMatchup 호출용) */
  repNatureId: string;
}

export function buildNatureCombos(statA: NatureStat, useA: boolean, statB: NatureStat, useB: boolean, allowed?: ReadonlySet<string>): NatureCombo[] {
  const nameA = NATURE_STAT_LABEL[statA];
  const nameB = NATURE_STAT_LABEL[statB];
  const map = new Map<string, NatureCombo>();
  for (const n of NATURES) {
    if (allowed && !allowed.has(n.id)) continue;
    const multA = useA ? natureMult(statA, n.increased, n.decreased) : 1;
    const multB = useB ? natureMult(statB, n.increased, n.decreased) : 1;
    const key = `${multA}|${multB}`;
    let combo = map.get(key);
    if (!combo) {
      const parts: string[] = [];
      if (useA) parts.push(multA > 1 ? `${nameA}↑` : multA < 1 ? `${nameA}↓` : "");
      if (useB) parts.push(multB > 1 ? `${nameB}↑` : multB < 1 ? `${nameB}↓` : "");
      const label = parts.filter(Boolean).join("·") || (useA && useB ? `${nameA}·${nameB} 보정 없음` : `${useA ? nameA : nameB} 보정 없음`);
      combo = { key, multA, multB, label, natureNames: [], repNatureId: n.id };
      map.set(key, combo);
    }
    combo.natureNames.push(n.name);
  }
  return [...map.values()];
}

function emptyResult(status: InferenceResult["status"], n: number): InferenceResult {
  return {
    status,
    observationErrors: Array(n).fill(null),
    singleFeasible: Array(n).fill(false),
    culprits: [],
    total: 0,
    feasible: 0,
    hp: null,
    def: null,
    spd: null,
    sums: null,
    groups: [],
    hpDefGrid: null,
    hpSpdGrid: null,
    realHp: null,
    realDef: null,
    realSpd: null,
    hpCentral: null,
    defCentral: null,
    spdCentral: null,
    bulkPhysical: null,
    bulkSpecial: null,
    hpDefWeights: null,
    hpSpdWeights: null,
    formViews: [],
    candidates: null,
  };
}

interface PreparedObservation {
  /** 정수 데미지 공식 조각. 고정 데미지 관측은 방어 스탯을 읽지 않아 null */
  parts: DamageParts | null;
  /** 이 관측이 읽는 방어 스탯. 고정 데미지는 null — 후보의 방어·특방과 무관하고 HP만 거른다. 셸암즈는 분류가 (방어, 특방) 쌍으로 정해져 "both"(8.2 I1) */
  key: "def" | "spd" | "both" | null;
  /** 셸암즈(8.2 I1): `parts`는 물리 조각, `spec`은 특수 조각. 분류는 엔진 규칙(실능·랭크로 낸 물리/특수 데미지 비교, 동점 50%)을 후보 (방어, 특방)에 적용해 정한다 */
  dual?: { spec: DamageParts; categoryOf: (defStat: number, spdStat: number) => "physical" | "special" | "tie" };
  /** 고정 데미지 기술의 데미지(나이트헤드·지구던지기 50) */
  fixed?: number;
  /** 쓰러진 다단히트(8.2 I1): 마지막 한 타를 뺀 (타수-1)타의 조각. "직전 타까지는 안 쓰러졌다"는 조건을 건다 */
  prevParts?: DamageParts;
  before: number;
  after: number;
  /** 턴 종료 효과의 16분율(부호 있음) 목록 */
  endTurn: number[];
  /** 자뭉열매를 맞은 직후 먹은 관측이면 회복 배수(1, 숙성 2). 아니면 0 */
  berry: number;
  /** 이 관측 시점 폼의 방어·특방 종족값 */
  baseDef: number;
  baseSpd: number;
  /** 상대 스피드·공격을 모를 때(8.2 I1): 후보 실수치마다 만든 데미지 조각과 가중치(합 1). 데미지 분포를 이 가중치로 섞는다. `parts`는 그중 하나(방어 종류 확인용) */
  alts?: { parts: DamageParts; weight: number }[];
}

export function endTurnSixteenths(ids: readonly string[] | undefined): number[] {
  return (ids ?? []).flatMap((id) => {
    const toxic = TOXIC_ID.exec(id);
    return toxic ? -Number(toxic[1]) : (END_TURN_EFFECTS.find((e) => e.id === id)?.sixteenths || []);
  });
}

/** 관측마다 evaluateSlotMatchup으로 정수 데미지 공식 조각을 구한다. 실패하면 사유 문자열. */
function prepareObservations(input: InferenceInput): { prepared: PreparedObservation[]; errors: (string | null)[] } {
  const { attacker, defender, observations, attackerStages, attackerStatus, defenderStages, weather, field, screen, opponentSpeed, opponentAttack } = input;
  // undefined 키가 있으면 평가기의 스프레드가 실수치를 지우므로 입력한 것만 담는다
  const fixedOverride = { ...(opponentSpeed !== undefined && { spe: opponentSpeed }), ...(opponentAttack !== undefined && { atk: opponentAttack }) };
  const pokemon = getPokemon(defender.pokemonId);
  // 메가 전·후를 섞은 관측이면 메가스톤 보유 → 반감 열매 가정을 모든 관측에서 끈다
  const hasMega = observations.some((o) => o.megaForm);
  const probeDefender: EvaluatorSlot = {
    ...defender,
    item: hasMega ? null : defender.item,
    nature: null,
    points: { ...EMPTY_ABILITY_POINTS },
  };
  const prepared: PreparedObservation[] = [];
  const errors: (string | null)[] = [];
  let itemConsumed = false;
  let berryEaten = false;
  observations.forEach((obs, i) => {
    const unsupported = inferenceUnsupportedReason(obs.move);
    if (unsupported) {
      errors.push(unsupported);
      return;
    }
    const mega = obs.megaForm ? pokemon?.megaEvolutions?.find((m) => m.form === obs.megaForm) : undefined;
    if (obs.megaForm && !mega) {
      errors.push("이 포켓몬에게 없는 메가폼이에요");
      return;
    }
    const slotAtHit: EvaluatorSlot = mega ? { ...probeDefender, activeMegaForm: mega.form, ability: mega.ability } : probeDefender;
    if (!(obs.before >= 0 && obs.before <= 100) || !(obs.after >= 0 && obs.after <= 100)) {
      errors.push("%는 0~100 사이 정수여야 해요");
      return;
    }
    // 메가 전·후를 섞은 관측이면 메가스톤을 들었으므로 도구 효과(먹다남은음식·자뭉열매)는 무시한다
    const endTurn = hasMega ? obs.endTurn?.filter((id) => !ITEM_END_TURN_IDS.includes(id)) : obs.endTurn;
    const berry = endTurn?.includes("sitrus") ? (getAbility(slotAtHit.ability ?? "")?.doublesBerryEffect ? 2 : 1) : 0;
    if (berry && berryEaten) {
      errors.push("자뭉열매는 한 번만 먹을 수 있어요");
      return;
    }
    if (obs.after > obs.before && !berry) {
      errors.push("맞은 뒤 %가 맞기 전 %보다 클 수 없어요");
      return;
    }
    if (berry) berryEaten = true;
    const hitsError = multiHitError(obs.move, obs.hits, obs.after === 0);
    if (hitsError) {
      errors.push(hitsError);
      return;
    }
    if (obs.move.fixedDamage !== undefined) {
      // 고정 데미지(8.2 I1): 평가기는 위력이 없어 null을 주므로 타입 면역만 직접 본다(배짱 같은 면역 무시 특성은 예외)
      const bypass = obs.move.type && attacker.ability && getAbility(attacker.ability)?.bypassesImmunityForTypes?.includes(obs.move.type);
      if (obs.move.type && !bypass && getEffectiveness(obs.move.type, getEffectiveForm(pokemon!, slotAtHit).types) === 0) {
        errors.push("상대에게 효과가 없는 기술이에요 (타입 면역)");
        return;
      }
      errors.push(null);
      const { baseStats } = getEffectiveForm(pokemon!, slotAtHit);
      prepared.push({ parts: null, key: null, fixed: obs.move.fixedDamage, before: obs.before, after: obs.after, endTurn: endTurnSixteenths(endTurn), berry, baseDef: baseStats.def, baseSpd: baseStats.spd });
      return;
    }
    // 근성류 상승은 공격 스탯 단계(8.3 D3-fix-97), 화상 ×0.5는 최종 단계(2.4 B3) — 물리/특수에 따라 달라서 셸암즈는 분류마다 다시 구한다
    const statusMultipliers = (move: Move) => ({
      extraAttackStatMultiplier: statusedAttackBoost(
        attackerStatus ?? null,
        move.category,
        attacker.ability ? getAbility(attacker.ability)?.physicalAttackMultiplierWhenStatused : undefined,
      ),
      finalOffenseMultiplier: burnDamageMultiplier(attackerStatus ?? null, move.category, ignoresBurnAttackPenalty(attacker.ability ?? undefined, move.id)),
    });
    const evalOptions = {
      multiHitCount: multiHitRange(obs.move) ? (obs.hits ?? multiHitRange(obs.move)!.min) : undefined,
      attackerStages,
      defenderStages,
      weather,
      field,
      screen,
      critical: obs.critical,
      // 멀티스케일 등: 처음 맞는 한 방만 풀피
      defenderHpIsFull: i === 0 && obs.before >= 100,
      defenderItemConsumed: itemConsumed,
      attackerStatus: attackerStatus ?? null,
      ...statusMultipliers(obs.move),
    };
    const { baseStats } = getEffectiveForm(pokemon!, slotAtHit);
    // 모르는 상대 실수치(8.2 I1): 자이로볼·일렉트릭볼은 스피드, 속임수는 공격. 직접 입력이 없으면 후보 전체로 데미지 조각을 만든다
    const latent = obs.move.usesTargetAttackStat && opponentAttack === undefined ? "atk" : (obs.move.gyroBallPower || obs.move.electroBallPower) && opponentSpeed === undefined ? "spe" : null;
    const evaluate = (override: Partial<BaseStats>, multiHitCount = evalOptions.multiHitCount, move = obs.move) =>
      evaluateSlotMatchup(attacker, move, slotAtHit, { ...evalOptions, ...statusMultipliers(move), multiHitCount, defenderRealStatsOverride: { ...fixedOverride, ...override } });
    // 셸암즈: 분류를 평가기가 다시 정하지 않게 물리/특수 기술로 고정해 두 조각을 만든다
    const asCategory = (category: "physical" | "special"): Move => ({ ...obs.move, category, makesContact: category === "physical", dynamicCategoryByHigherDamage: undefined });
    const res = obs.move.dynamicCategoryByHigherDamage ? evaluate({}, undefined, asCategory("physical")) : evaluate(latent ? { [latent]: statCandidates(baseStats[latent], latent === "spe" ? input.opponentSpeedRange : input.opponentAttackRange)[0].value } : {});
    if (!res || !res.damageParts) {
      errors.push("이 기술로는 데미지를 계산할 수 없어요");
      return;
    }
    if (res.damageParts.typeEffectiveness === 0) {
      errors.push("상대에게 효과가 없는 기술이에요 (타입 면역)");
      return;
    }
    if (res.berryBulkMultiplier > 1) itemConsumed = true;
    if (obs.move.targetItemPowerMultiplier && !getAbility(slotAtHit.ability ?? "")?.preventsItemLoss) itemConsumed = true;
    errors.push(null);
    let alts: PreparedObservation["alts"];
    if (latent) {
      // 같은 조각(위력이 같은 스피드 등)은 가중치를 합쳐 접는다
      const byKey = new Map<string, { parts: DamageParts; weight: number }>();
      for (const c of statCandidates(baseStats[latent], latent === "spe" ? input.opponentSpeedRange : input.opponentAttackRange)) {
        const parts = evaluate({ [latent]: c.value })?.damageParts;
        if (!parts) continue;
        const key = JSON.stringify(parts);
        const found = byKey.get(key);
        if (found) found.weight += c.weight;
        else byKey.set(key, { parts, weight: c.weight });
      }
      alts = [...byKey.values()];
    }
    if (obs.move.dynamicCategoryByHigherDamage) {
      const spec = evaluate({}, undefined, asCategory("special"))?.damageParts;
      const myPokemon = getPokemon(attacker.pokemonId);
      if (!spec || !myPokemon) {
        errors[errors.length - 1] = "이 기술로는 데미지를 계산할 수 없어요";
        return;
      }
      const myForm = getEffectiveForm(myPokemon, attacker);
      const myReal = computeRealStats(myForm.baseStats, attacker.points, attacker.nature);
      const stages = { attackerStages, defenderStages };
      const memo = new Map<number, "physical" | "special" | "tie">();
      const categoryOf = (defStat: number, spdStat: number) => {
        const key = defStat * 4096 + spdStat;
        let cat = memo.get(key);
        if (!cat) {
          const target = { hp: 1, atk: 1, def: defStat, spa: 1, spd: spdStat, spe: 1 };
          const phys = computeDamage(myReal, target, myForm.types, asCategory("physical"), stages)?.damage ?? 0;
          const special = computeDamage(myReal, target, myForm.types, asCategory("special"), stages)?.damage ?? 0;
          memo.set(key, (cat = phys > special ? "physical" : special > phys ? "special" : "tie"));
        }
        return cat;
      };
      prepared.push({ parts: res.damageParts, key: "both", dual: { spec, categoryOf }, before: obs.before, after: obs.after, endTurn: endTurnSixteenths(endTurn), berry, baseDef: baseStats.def, baseSpd: baseStats.spd });
      return;
    }
    // 쓰러진 다단히트: n타째에 쓰러졌으면 n-1타 합계는 HP 미만이어야 한다. 1타째면 조건이 없다
    const nHits = evalOptions.multiHitCount;
    const prevParts = obs.after === 0 && multiHitRange(obs.move) && nHits !== undefined && nHits >= 2 ? evaluate({}, nHits - 1)?.damageParts ?? undefined : undefined;
    prepared.push({ parts: res.damageParts, key: res.damageParts.defenseKey, before: obs.before, after: obs.after, endTurn: endTurnSixteenths(endTurn), berry, baseDef: baseStats.def, baseSpd: baseStats.spd, alts, prevParts });
  });
  return { prepared, errors };
}

/** 방어측 방어 스탯 D에서 16단계 난수 데미지를 낸다 (엔진 computeDamage·난수표와 같은 damageFormula 정수식). 가능도 계산이라 중복도 그대로 둔다 */
function damageRolls(parts: DamageParts, defenseRealStat: number): RollSet {
  // 타입 면역(상성 0)은 prepareObservations에서 걸러져 여기 오지 않는다
  return damageRollSet(parts, defenseRealStat);
}

// 가능도 계산용 재사용 버퍼 — 후보마다 Map을 새로 만들지 않는다. HP 실수치는 400을 넘지 않는다(종족값 255 + 75 + 32)
const HP_BUF = 1024;
let curW = new Float64Array(HP_BUF);
let curList = new Int32Array(HP_BUF);
let nextW = new Float64Array(HP_BUF);
let nextList = new Int32Array(HP_BUF);
const nextSeen = new Int32Array(HP_BUF);
let seenStamp = 0;

/** 최대 HP별 화면 % 표(`displayPercent(h, maxHp)`를 h = 0..maxHp에 미리 계산) — 가능도 계산이 같은 값을 수없이 되묻는다 */
const percentTables = new Map<number, Uint8Array>();
function percentTable(maxHp: number): Uint8Array {
  let table = percentTables.get(maxHp);
  if (!table) percentTables.set(maxHp, (table = Uint8Array.from({ length: maxHp + 1 }, (_, h) => displayPercent(h, maxHp))));
  return table;
}

/** 자뭉열매를 먹은 줄 — 맞은 뒤 HP가 1/2 이하일 때만 가능(아니면 -1)하고, 화면 %는 회복한 뒤의 HP로 만든다 */
function eatSitrus(hpHit: number, maxHp: number, mult: number): number {
  return hpHit === 0 || hpHit * 2 > maxHp ? -1 : Math.min(maxHp, hpHit + Math.floor(maxHp / SITRUS_DENOMINATOR) * mult);
}

/**
 * 후보 하나(최대 HP + 관측별 16단계 난수 데미지)가 관측 전체와 얼마나 맞는지(가능도, 0~1). 0이면 불가능.
 * 첫 관측 "맞기 전 %"에 맞는 HP는 균등하다고 보고, 매 관측마다 난수 16단계를 같은 확률(1/16)로 굴려 화면 %가 맞는 경우만 이어 간다.
 * 이어서 오는 관측은 "맞기 전 %"가 직전 결과(+ 턴 종료 효과)와 맞는 HP만 남긴다. 효과를 고르지 않으면 관측 사이 회복 없음.
 * HP별 가중치를 배열(curW)에 두고 살아 있는 HP를 처음 들어온 순서대로 목록(curList)에 둔다 — Map과 같은 순서로 더해 결과가 같다.
 */
function candidateLikelihood(maxHp: number, rolls: RollSet[], prevs: (RollSet | undefined)[], obs: PreparedObservation[], tol: number): number {
  const pct = percentTable(maxHp);
  let n = 0;
  for (let h = 1; h <= maxHp; h++) {
    if (Math.abs(pct[h] - obs[0].before) <= tol) curList[n++] = h;
  }
  if (n === 0) return 0;
  for (let j = 0; j < n; j++) curW[curList[j]] = 1 / n;
  for (let i = 0; i < obs.length; i++) {
    if (i > 0) {
      let kept = 0;
      for (let j = 0; j < n; j++) {
        const h = curList[j];
        if (Math.abs(pct[h] - obs[i].before) <= tol) curList[kept++] = h;
      }
      n = kept;
      if (n === 0) return 0;
    }
    const prev = prevs[i];
    if (prev) {
      // 쓰러진 다단히트(8.2 I1): 후보 HP h마다 "n타 합계 ≥ h"에서 "n-1타 합계 ≥ h"를 뺀다(n-1타로 쓰러졌으면 n타도 쓰러진다). 쓰러짐은 정확히 HP 0이라 여유(tol)는 쓰지 않는다
      const tail = (r: RollSet, h: number) => {
        let p = 0;
        r.values.forEach((d, k) => {
          if (d >= h) p += r.probs ? r.probs[k] : 1 / r.values.length;
        });
        return p;
      };
      let faint = 0;
      for (let j = 0; j < n; j++) faint += curW[curList[j]] * Math.max(0, tail(rolls[i], curList[j]) - tail(prev, curList[j]));
      if (faint <= 1e-12) return 0;
      nextW[0] = faint;
      nextList[0] = 0;
      [curW, nextW] = [nextW, curW];
      [curList, nextList] = [nextList, curList];
      n = 1;
      continue;
    }
    const { values, probs } = rolls[i];
    const equal = 1 / values.length;
    const { after, endTurn, berry } = obs[i];
    // 턴 종료 효과는 후보 최대 HP로 정해지는 상수 — 맞은 뒤 %를 판정한 다음 HP에 더해 이어 간다
    let delta = 0;
    for (const k of endTurn) delta += Math.sign(k) * Math.floor((maxHp * Math.abs(k)) / 16);
    seenStamp++;
    let m = 0;
    for (let j = 0; j < n; j++) {
      const h = curList[j];
      const w = curW[h];
      for (let k = 0; k < values.length; k++) {
        const h2 = berry ? eatSitrus(Math.max(0, h - values[k]), maxHp, berry) : Math.max(0, h - values[k]);
        if (h2 < 0 || Math.abs(pct[h2] - after) > tol) continue;
        const add = w * (probs ? probs[k] : equal);
        const h3 = h2 > 0 ? Math.min(maxHp, Math.max(0, h2 + delta)) : 0;
        if (nextSeen[h3] === seenStamp) nextW[h3] += add;
        else {
          nextSeen[h3] = seenStamp;
          nextW[h3] = add;
          nextList[m++] = h3;
        }
      }
    }
    if (m === 0) return 0;
    [curW, nextW] = [nextW, curW];
    [curList, nextList] = [nextList, curList];
    n = m;
  }
  let sum = 0;
  for (let j = 0; j < n; j++) sum += curW[curList[j]];
  return sum;
}

/** 값(정수)별 가중치를 쌓았다가 중심 80%(10%~90%) 구간과 중앙값을 낸다 */
export class WeightedValues {
  private readonly bins = new Map<number, number>();
  private total = 0;
  add(value: number, weight: number): void {
    this.bins.set(value, (this.bins.get(value) ?? 0) + weight);
    this.total += weight;
  }
  central(): CentralRange | null {
    if (this.total <= 0) return null;
    const keys = [...this.bins.keys()].sort((x, y) => x - y);
    const at = (q: number): number => {
      let cum = 0;
      for (const k of keys) {
        cum += this.bins.get(k)!;
        if (cum / this.total >= q - 1e-9) return k;
      }
      return keys[keys.length - 1];
    };
    return { lo: at(0.1), median: at(0.5), hi: at(0.9) };
  }
}

const realStat = (natureMult: number, baseStat: number, points: number): number => Math.floor((baseStat + 20 + points) * natureMult);

/** HP·방어·특방 포인트 배분 후보 [hp, def, spd] — 합계 maxSum(기본 66) 이하, 관측이 없는 쪽 스탯은 0 고정 */
function enumerateAllocations(useDef: boolean, useSpd: boolean, maxSum: number, minSum = 0): [number, number, number][] {
  const out: [number, number, number][] = [];
  const maxDef = useDef ? MAX_ABILITY_POINTS_PER_STAT : 0;
  const maxSpd = useSpd ? MAX_ABILITY_POINTS_PER_STAT : 0;
  for (let hp = 0; hp <= MAX_ABILITY_POINTS_PER_STAT; hp++) {
    for (let def = 0; def <= maxDef; def++) {
      for (let spd = 0; spd <= maxSpd; spd++) {
        if (hp + def + spd <= maxSum && hp + def + spd >= minSum) out.push([hp, def, spd]);
      }
    }
  }
  return out;
}

interface FormAccumulator {
  f: FormBase;
  real: { hp: Range; def: Range; spd: Range };
  phys: { w: WeightedValues; r: Range };
  spec: { w: WeightedValues; r: Range };
}

/** 후보 하나(포인트·성격)를 이 폼의 종족값으로 환산해 실수치 범위·내구 지수 가중에 더한다 */
function accumulateForm(
  a: FormAccumulator,
  [hpP, defP, spdP]: [number, number, number],
  combo: NatureCombo,
  [useDef, useSpd]: [boolean, boolean],
  likelihood: number,
): void {
  const hp = Math.floor(a.f.baseStats.hp + 75 + hpP);
  growRange(a.real.hp, hp);
  if (useDef) {
    const d = realStat(combo.multA, a.f.baseStats.def, defP);
    growRange(a.real.def, d);
    a.phys.w.add(hp * d, likelihood);
    growRange(a.phys.r, hp * d);
  }
  if (useSpd) {
    const d = realStat(combo.multB, a.f.baseStats.spd, spdP);
    growRange(a.real.spd, d);
    a.spec.w.add(hp * d, likelihood);
    growRange(a.spec.r, hp * d);
  }
}

function runCandidates(input: InferenceInput, prepared: PreparedObservation[], detailed = false, likeCache?: LikelihoodCache): InferenceResult {
  const n = prepared.length;
  const pokemon = getPokemon(input.defender.pokemonId);
  if (!pokemon) return emptyResult("invalid", n);
  // HP 종족값은 메가 전·후가 같다. 표시용 방어·특방 실수치와 내구 지수는 그 스탯을 쓴 마지막 관측(현재 폼) 기준
  const base = getEffectiveForm(pokemon, input.defender).baseStats;
  const lastDef = prepared.findLast((o) => o.key === "def" || o.key === "both");
  const lastSpd = prepared.findLast((o) => o.key === "spd" || o.key === "both");
  const tol = input.tolerance ?? 0;
  const useDef = prepared.some((o) => o.key === "def" || o.key === "both");
  const useSpd = prepared.some((o) => o.key === "spd" || o.key === "both");
  const combos = buildNatureCombos("def", useDef, "spd", useSpd, input.natureIds ? new Set(input.natureIds) : undefined);
  const groups: NatureGroup[] = combos.map((c) => ({ id: c.key, label: c.label, natureNames: c.natureNames, feasible: 0, total: 0, weight: 0 }));
  const comboSlot = combos.map((c) => {
    if (!likeCache) return 0;
    let slot = likeCache.slots.get(c.key);
    if (slot === undefined) likeCache.slots.set(c.key, (slot = likeCache.slots.size));
    return slot;
  });

  // 방어 스탯 값별 난수 데미지 캐시 (관측 번호 × 스탯 값)
  const cache = prepared.map(() => new Map<number, RollSet>());
  const rollsFor = (i: number, stat: number): RollSet => {
    let v = cache[i].get(stat);
    if (!v) {
      const o = prepared[i];
      v = o.fixed !== undefined ? { values: [o.fixed] } : o.alts ? mixRollSets(o.alts.map((a) => ({ rolls: damageRolls(a.parts, stat), weight: a.weight }))) : damageRolls(o.parts!, stat);
      cache[i].set(stat, v);
    }
    return v;
  };
  const prevCache = prepared.map(() => new Map<number, RollSet>());
  const prevRollsFor = (i: number, stat: number): RollSet | undefined => {
    const parts = prepared[i].prevParts;
    if (!parts) return undefined;
    let v = prevCache[i].get(stat);
    if (!v) prevCache[i].set(stat, (v = damageRolls(parts, stat)));
    return v;
  };
  // 셸암즈(8.2 I1): 후보 (방어, 특방)로 분류를 정해 그 쪽 분포를 돌려준다. 동점이면 50:50 혼합
  const specCache = prepared.map(() => new Map<number, RollSet>());
  const tieCache = new Map<string, RollSet>();
  const dualRolls = (i: number, defStat: number, spdStat: number): RollSet => {
    const dual = prepared[i].dual!;
    const spec = () => {
      let v = specCache[i].get(spdStat);
      if (!v) specCache[i].set(spdStat, (v = damageRolls(dual.spec, spdStat)));
      return v;
    };
    const cat = dual.categoryOf(defStat, spdStat);
    if (cat === "physical") return rollsFor(i, defStat);
    if (cat === "special") return spec();
    const key = `${i}|${defStat}|${spdStat}`;
    let v = tieCache.get(key);
    if (!v) tieCache.set(key, (v = mixRollSets([{ rolls: rollsFor(i, defStat), weight: 0.5 }, { rolls: spec(), weight: 0.5 }])));
    return v;
  };
  // 이 관측의 데미지 분포 — 일반 관측은 읽는 방어 스탯 하나로, 셸암즈는 (방어, 특방) 쌍으로 정해진다
  const rollsOf = (i: number, combo: NatureCombo, defP: number, spdP: number): RollSet =>
    prepared[i].dual
      ? dualRolls(i, realStat(combo.multA, prepared[i].baseDef, defP), realStat(combo.multB, prepared[i].baseSpd, spdP))
      : rollsFor(i, statOf(prepared[i], combo, defP, spdP));
  // 이 관측이 읽는 방어 스탯 실수치 — 고정 데미지는 방어와 무관해 0
  const statOf = (o: PreparedObservation, combo: NatureCombo, defP: number, spdP: number) =>
    o.key === "def" ? realStat(combo.multA, o.baseDef, defP) : o.key === "spd" ? realStat(combo.multB, o.baseSpd, spdP) : 0;

  const hpDefGrid = useDef ? new Uint8Array(GRID * GRID) : null;
  const hpSpdGrid = useSpd ? new Uint8Array(GRID * GRID) : null;
  // 가능도 가중 집계(detailed일 때만 — 관측 하나씩 빼 보는 보조 호출에는 필요 없다)
  const hpDefWeights = detailed && useDef ? new Float32Array(GRID * GRID) : null;
  const hpSpdWeights = detailed && useSpd ? new Float32Array(GRID * GRID) : null;
  const hpW = new WeightedValues();
  const defW = new WeightedValues();
  const spdW = new WeightedValues();
  const bulkPhysW = new WeightedValues();
  const bulkSpecW = new WeightedValues();
  const bulkPhysRange: Range = { min: Infinity, max: -Infinity };
  const bulkSpecRange: Range = { min: Infinity, max: -Infinity };
  let totalWeight = 0;
  const [hpRange, defRange, spdRange, realHp, realDef, realSpd, sumRange] = Array.from({ length: 7 }, emptyRange);
  let total = 0;
  let feasible = 0;
  // 메가 전·후 표시(3.1 L1-b): 폼마다 같은 후보를 그 폼의 종족값으로 환산해 실수치 범위·내구 지수를 따로 모은다(가중 계산을 하는 detailed일 때만)
  const forms = detailed ? viewForms(pokemon, input.defender, input.observations.map((o) => o.megaForm), input.viewMegaForms) : [];
  const formAcc: FormAccumulator[] = forms.map((f) => ({
    f,
    real: { hp: emptyRange(), def: emptyRange(), spd: emptyRange() },
    phys: { w: new WeightedValues(), r: emptyRange() },
    spec: { w: new WeightedValues(), r: emptyRange() },
  }));

  // 후보 데미지 범위의 중앙(%)과 관측한 손실 %의 차이(3.6 I2) — 방어 스탯 값별로 한 번만 계산한다
  const centers = prepared.map(() => new Float64Array(1024).fill(Number.NaN));
  const observedLoss = prepared.map((o) => o.before - o.after);
  const centerOf = (i: number, stat: number): number => {
    let v = centers[i][stat];
    if (Number.isNaN(v)) {
      const { values } = rollsFor(i, stat);
      centers[i][stat] = v = (Math.min(...values) + Math.max(...values)) / 2;
    }
    return v;
  };
  const centerGap = (combo: NatureCombo, defP: number, spdP: number, maxHp: number): number => {
    let gap = 0;
    for (let i = 0; i < n; i++) {
      const o = prepared[i];
      // 열매를 먹은 줄은 화면 %에 회복이 섞여 있어 그만큼 더한 값이 실제 손실이다
      const loss = observedLoss[i] + (o.berry ? (Math.floor(maxHp / SITRUS_DENOMINATOR) * o.berry * 100) / maxHp : 0);
      let center: number;
      if (o.dual) {
        const { values } = rollsOf(i, combo, defP, spdP);
        center = (Math.min(...values) + Math.max(...values)) / 2;
      } else center = centerOf(i, statOf(o, combo, defP, spdP));
      gap += Math.abs((center * 100) / maxHp - loss);
    }
    return gap;
  };
  // 구체적인 후보 카드용 상위 목록(3.6 I2) — 가중 계산을 하는 detailed일 때만
  const top = detailed ? new TopLists<[number, number, number, number]>() : null;
  const grow = growRange;
  const record = (hpP: number, defP: number, spdP: number, maxHp: number, defStat: number, spdStat: number) => {
    grow(hpRange, hpP);
    grow(sumRange, hpP + defP + spdP);
    grow(realHp, maxHp);
    if (hpDefGrid) {
      grow(defRange, defP);
      grow(realDef, defStat);
      hpDefGrid[defP * GRID + hpP] = 1;
    }
    if (hpSpdGrid) {
      grow(spdRange, spdP);
      grow(realSpd, spdStat);
      hpSpdGrid[spdP * GRID + hpP] = 1;
    }
  };

  for (const [hpP, defP, spdP] of enumerateAllocations(
    useDef,
    useSpd,
    Math.min(MAX_ABILITY_POINTS_TOTAL, input.maxPointsSum ?? MAX_ABILITY_POINTS_TOTAL),
    (input.minPointsSum ?? 0) - MAX_ABILITY_POINTS_PER_STAT * (Number(!useDef) + Number(!useSpd)),
  )) {
    const maxHp = Math.floor(base.hp + 75 + hpP);
    for (let c = 0; c < combos.length; c++) {
      const combo = combos[c];
      const defStat = realStat(combo.multA, lastDef?.baseDef ?? base.def, defP);
      const spdStat = realStat(combo.multB, lastSpd?.baseSpd ?? base.spd, spdP);
      total++;
      groups[c].total++;
      const cacheIdx = likeCache ? ((hpP * GRID + defP) * GRID + spdP) * COMBO_SLOTS + comboSlot[c] : -1;
      let likelihood = likeCache ? likeCache.values[cacheIdx] : -1;
      if (likelihood < 0) {
        const stats = prepared.map((o) => statOf(o, combo, defP, spdP));
        const rolls = prepared.map((_, i) => rollsOf(i, combo, defP, spdP));
        const prevs = prepared.map((_, i) => prevRollsFor(i, stats[i]));
        likelihood = candidateLikelihood(maxHp, rolls, prevs, prepared, tol);
        if (likeCache) likeCache.values[cacheIdx] = likelihood;
      }
      if (likelihood <= 0) continue;
      feasible++;
      groups[c].feasible++;
      record(hpP, defP, spdP, maxHp, defStat, spdStat);
      if (detailed) {
        top!.add(TOTAL_POINTS - (hpP + defP + spdP), likelihood, centerGap(combo, defP, spdP, maxHp), () => [hpP, defP, spdP, c]);
        totalWeight += likelihood;
        groups[c].weight += likelihood;
        hpW.add(hpP, likelihood);
        if (hpDefWeights) {
          hpDefWeights[defP * GRID + hpP] += likelihood;
          defW.add(defP, likelihood);
          const bulk = maxHp * defStat;
          bulkPhysW.add(bulk, likelihood);
          bulkPhysRange.min = Math.min(bulkPhysRange.min, bulk);
          bulkPhysRange.max = Math.max(bulkPhysRange.max, bulk);
        }
        if (hpSpdWeights) {
          hpSpdWeights[spdP * GRID + hpP] += likelihood;
          spdW.add(spdP, likelihood);
          const bulk = maxHp * spdStat;
          bulkSpecW.add(bulk, likelihood);
          bulkSpecRange.min = Math.min(bulkSpecRange.min, bulk);
          bulkSpecRange.max = Math.max(bulkSpecRange.max, bulk);
        }
        for (const a of formAcc) accumulateForm(a, [hpP, defP, spdP], combo, [useDef, useSpd], likelihood);
      }
    }
  }

  const buildCard = ([hpP, defP, spdP, c]: [number, number, number, number], spare: number, likelihood: number, gap: number) => {
    const combo = combos[c];
    const maxHp = Math.floor(base.hp + 75 + hpP);
    const rollSets = prepared.map((_, i) => rollsOf(i, combo, defP, spdP));
    return {
      natureLabel: combo.label,
      natureNames: combo.natureNames,
      points: [{ label: "HP", value: hpP }, ...(useDef ? [{ label: "방어", value: defP }] : []), ...(useSpd ? [{ label: "특방", value: spdP }] : [])],
      spare,
      likelihood,
      rollMatch: rollMatchOf(likelihood, n, rollSets[0].values.length, !rollSets[0].probs),
      damagePercent: rollSets.map((r) => ({ min: (Math.min(...r.values) * 100) / maxHp, max: (Math.max(...r.values) * 100) / maxHp })),
      centerGap: gap,
    };
  };
  const range = (r: Range): Range | null => (r.min === Infinity ? null : r);
  const normalize = (w: Float32Array | null): Float32Array | null => {
    if (!w) return null;
    let max = 0;
    for (const v of w) max = Math.max(max, v);
    if (max > 0) for (let i = 0; i < w.length; i++) w[i] /= max;
    return w;
  };
  const bulkOf = (w: WeightedValues, r: Range): BulkEstimate | null => {
    const central = w.central();
    return central && r.min !== Infinity ? { support: r, central } : null;
  };
  if (totalWeight > 0) for (const g of groups) g.weight /= totalWeight;
  return {
    status: feasible > 0 ? "ok" : "contradiction",
    observationErrors: Array(n).fill(null),
    singleFeasible: Array(n).fill(true),
    culprits: [],
    total,
    feasible,
    hp: range(hpRange),
    def: useDef ? range(defRange) : null,
    spd: useSpd ? range(spdRange) : null,
    sums: range(sumRange),
    groups,
    hpDefGrid,
    hpSpdGrid,
    realHp: range(realHp),
    realDef: useDef ? range(realDef) : null,
    realSpd: useSpd ? range(realSpd) : null,
    hpCentral: hpW.central(),
    defCentral: useDef ? defW.central() : null,
    spdCentral: useSpd ? spdW.central() : null,
    bulkPhysical: useDef ? bulkOf(bulkPhysW, bulkPhysRange) : null,
    bulkSpecial: useSpd ? bulkOf(bulkSpecW, bulkSpecRange) : null,
    hpDefWeights: normalize(hpDefWeights),
    hpSpdWeights: normalize(hpSpdWeights),
    candidates: top && feasible > 0 ? top.toCards(buildCard) : null,
    formViews: formAcc.map((a) => ({
      form: a.f.form,
      label: a.f.label,
      real: {
        hp: finishRange(a.real.hp) ?? undefined,
        def: useDef ? (finishRange(a.real.def) ?? undefined) : undefined,
        spd: useSpd ? (finishRange(a.real.spd) ?? undefined) : undefined,
      },
      bulkPhysical: useDef ? bulkOf(a.phys.w, a.phys.r) : null,
      bulkSpecial: useSpd ? bulkOf(a.spec.w, a.spec.r) : null,
    })),
  };
}

/** 관측 하나씩만 봤을 때 가능한지(singleFeasible) + 모순이면 어느 관측을 빼면 풀리는지(culprits)를 result에 채운다 — 추론 3종 공통 */
export function diagnoseObservations<P>(
  result: { status: string; singleFeasible: boolean[]; culprits: number[] },
  prepared: P[],
  run: (subset: P[]) => { status: string },
): void {
  result.singleFeasible = prepared.map((o) => run([o]).status === "ok");
  if (result.status === "contradiction") {
    result.culprits = prepared.map((_, skip) => skip).filter((skip) => run(prepared.filter((__, i) => i !== skip)).status === "ok");
  }
}

/**
 * 관측 전체와 맞는 상대 배분 후보를 좁힌다. 관측이 없으면 null.
 * 관측 사이에 상대가 회복하지 않았다고 가정한다(먹다남은음식·재생력 등은 2차).
 */
export function inferDefense(input: InferenceInput, diagnostics = true, cache?: LikelihoodCache): InferenceResult | null {
  const total = input.observations.length;
  if (total === 0) return null;
  const { prepared, errors } = prepareObservations(input);
  if (errors.some((e) => e !== null)) {
    return { ...emptyResult("invalid", total), observationErrors: errors };
  }
  const result = runCandidates(input, prepared, true, cache);
  result.observationErrors = errors;

  if (total > 1 && diagnostics) diagnoseObservations(result, prepared, (subset) => runCandidates(input, subset));
  return result;
}
