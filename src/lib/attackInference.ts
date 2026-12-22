import type { Move } from "../types/move";
import type { StatStages } from "../types/battleStats";
import type { WeatherKind } from "../types/weather";
import type { FieldKind } from "../types/field";
import type { StatusCondition } from "../types/status";
import { ABILITIES, ITEMS, getAbility, getPokemon } from "./data";
import type { Ability } from "../types/ability";
import type { Item } from "../types/item";
import { getEffectiveForm } from "./pokemonForm";
import { burnDamageMultiplier, ignoresBurnAttackPenalty, statusedAttackBoost } from "./statusConditions";
import { damageRollSet, type RollSet } from "./damageFormula";
import { evaluateSlotMatchup, type EvaluatorSlot } from "./matchupEvaluator";
import { computeRealStats, MAX_ABILITY_POINTS_PER_STAT, MAX_ABILITY_POINTS_TOTAL } from "./statCalculator";
import { EMPTY_ABILITY_POINTS } from "../types/party";
import { rollMatchOf, TOTAL_POINTS, TopLists, type CandidateLists } from "./candidateCards";
import { mixRollSets, statCandidates } from "./latentOpponent";
import { computeDamage } from "./battlePower";
import {
  emptyRange,
  finishRange,
  growRange,
  inferenceUnsupportedReason,
  multiHitError,
  multiHitRange,
  buildNatureCombos,
  type NatureCombo,
  diagnoseObservations,
  viewForms,
  WeightedValues,
  type CentralRange,
  type FormView,
  type NatureGroup,
  type Range,
} from "./defenseInference";

/**
 * 상대 공격(특공) 포인트·성격 역산(3.1 C2-b) — 상대가 내게 입힌 데미지(내 HP 수치 "맞기 전 → 맞은 뒤")로 상대 공격 능력을 거꾸로 좁힌다.
 * 방어 역산(defenseInference)은 상대 HP가 정수 %로만 보여 범위가 넓지만, 내 HP는 정확한 수치라 데미지 값이 그대로 나와 훨씬 좁게 나온다.
 * 내 포켓몬(방어자)은 능력·특성·도구를 전부 알고 있어서 변수는 상대 공격(물리면 공격, 특수면 특공) 포인트·성격·난수 16단계뿐이다.
 * 후보(포인트 0~32 × 성격 보정 묶음)마다 evaluateSlotMatchup으로 데미지 조각을 만들고 정수 공식(damageRollTotals)의 16단계가
 * 관측과 맞는지 본다. 관측마다 난수는 독립이라 가능도는 (맞는 난수 수 / 16)의 곱이다.
 * 상세: docs/00_기획문서/02_backlog/03_ver.3.0/01_ver.3.1/3.1-backlog.md C2-b.
 */

/** 공격(위력·공격 스탯)에 영향을 주는 특성 — 역산 화면의 "상대 공격 보정 특성 가정" 목록 */
export const ATTACK_ABILITY_CANDIDATES: Ability[] = ABILITIES.filter(
  (a) =>
    a.modifiers?.some((m) => m.scope === "offense") ||
    a.physicalAttackMultiplierWhenStatused !== undefined ||
    a.changesUserTypeToMoveType ||
    a.tradesSecondaryEffectForPower ||
    a.powerMultiplierWhenMovingLast !== undefined ||
    a.slowStart,
);

/** 공격에 영향을 주는 도구 — 생명의구슬·달인의띠·타입 강화·분류 강화·메트로놈·구애머리띠·구애안경 */
export const ATTACK_ITEM_CANDIDATES: Item[] = ITEMS.filter(
  (i) =>
    i.moveTypeMultiplier !== undefined ||
    i.moveCategoryMultiplier !== undefined ||
    i.powerMultiplier !== undefined ||
    i.superEffectiveMultiplier !== undefined ||
    i.consecutiveSameMoveMultiplier !== undefined ||
    i.attackStatMultiplierForSpecies !== undefined ||
    (i.statMultiplier !== undefined && i.statMultiplier.stat !== "spd"),
);

export interface AttackObservation {
  /** 상대가 쓴 공격 기술 */
  move: Move;
  critical: boolean;
  /** 맞기 전 내 HP 수치 */
  hpBefore: number;
  /** 맞은 직후 내 HP 수치 (턴 종료 효과가 섞이지 않은 값). 0이면 쓰러진 공격 — 데미지가 `hpBefore` 이상이라는 것만 알아 "최소 이만큼"으로 계산한다(3.6 I1-e) */
  hpAfter: number;
  /** 이 관측을 줄 때 상대가 메가진화한 상태면 그 메가폼 이름. 없으면 `attacker`의 폼. 메가폼은 공격 종족값·특성이 달라진다 */
  megaForm?: string;
  /** 다단히트 기술이 실제로 맞은 타수(3.3 V4). 타수가 하나뿐인 기술은 생략해도 된다 */
  hits?: number;
}

export interface AttackInferenceInput {
  /**
   * 상대 포켓몬의 종·폼. ability/item은 "이렇다고 가정"한 값(모르면 null — 생명의구슬·달인의띠·테크니션 등 공격 보정은 가정으로 넣는다),
   * nature/points는 무시한다(역산 대상). 관측에 메가폼 태그(`megaForm`)가 하나라도 있으면 메가스톤을 들고 있었던 것이라 모든 관측에서
   * 도구 가정을 끄고, 태그가 붙은 관측은 그 메가폼의 특성으로 계산한다.
   */
  attacker: EvaluatorSlot;
  /** 내 포켓몬 — 능력(포인트·성격)·특성·도구를 전부 알고 있는 방어자 */
  defender: EvaluatorSlot;
  observations: AttackObservation[];
  /** 상대 공격 랭크 */
  attackerStages?: StatStages;
  /** 상대의 주 상태이상 (화상이면 물리 공격 반감, 근성·객기는 예외) */
  attackerStatus?: StatusCondition | null;
  /** 내 랭크 */
  defenderStages?: StatStages;
  weather?: WeatherKind;
  field?: FieldKind;
  screen?: "reflect" | "lightScreen" | "auroraVeil";
  /** 후보로 볼 성격 id 목록 — 방어 역산이 이미 걸러낸 성격을 넘겨 같은 상대의 성격을 공유한다. 생략하면 전부 */
  natureIds?: readonly string[];
  /** 공격+특공 포인트 합의 상한 — 방어 쪽(HP+방어+특방)이 이미 쓴 최소 포인트를 뺀 값(포인트 예산). 생략하면 66 */
  maxPointsSum?: number;
  /** 공격+특공 포인트 합의 하한(3.3 V5) — 합계 66을 다 쓴다는 전제에서 다른 쪽 최대치를 뺀 값. 관측하지 않은 쪽은 남는 포인트를 흡수할 수 있어 그만큼 낮춰 적용한다. 생략하면 0 */
  minPointsSum?: number;
  /** 다른 쪽 관측(방어·스피드)에 쓰인 메가폼 이름 — 이 쪽에 메가 태그가 없어도 메가 전·후를 나란히 보이려고 받는다(3.1 L1-b) */
  viewMegaForms?: readonly string[];
  /** 상대 스피드 실수치(랭크·도구 반영 전, 8.2 I1) — 알면 고정한다. 자이로볼·일렉트릭볼은 위력이 양측 스피드로 정해진다. 비우면 가능한 값 전체를 평균낸다 */
  opponentSpeed?: number;
  /** 평균낼 때 후보를 이 범위 안으로 좁힌다 — 같은 상대의 스피드 역산 결과(`inferCombined`가 채운다). 직접 입력이 있으면 쓰지 않는다 */
  opponentSpeedRange?: Range;
}

export interface AttackInferenceResult {
  status: "ok" | "contradiction" | "invalid";
  /** invalid 사유(관측마다). 없으면 null */
  observationErrors: (string | null)[];
  /** 각 관측 하나만으로도 가능한 후보가 있는가 (invalid면 false) */
  singleFeasible: boolean[];
  /** contradiction일 때, 이 관측 하나를 빼면 가능해지는 관측 번호(0부터) */
  culprits: number[];
  /** 전체 후보 수·관측과 맞는 후보 수(관측이 쓰는 쪽 스탯만 센다) */
  total: number;
  feasible: number;
  /** 공격·특공 포인트 가능 범위(그 스탯을 쓰는 관측이 없으면 null) */
  atk: Range | null;
  spa: Range | null;
  /** 남은 후보 전체에서 본 공격+특공 포인트 합의 범위 — 성격 묶음마다 가능한 쌍이 달라 스탯별 범위를 더한 것보다 좁다(3.6 I1-d) */
  sums: Range | null;
  /** 가능도 가중 중심 구간(10%~90%)과 중앙값 */
  atkCentral: CentralRange | null;
  spaCentral: CentralRange | null;
  /** 상대 공격·특공 실수치 범위(참고용) */
  realAtk: Range | null;
  realSpa: Range | null;
  /** 공격·특공 보정 묶음별 가능 여부·가능도 가중 비율 — 방어 역산의 성격 묶음과 같은 모양 */
  groups: NatureGroup[];
  /** 메가 전·후 실수치 나란히 보기(3.1 L1-b) — 메가 태그가 없으면 빈 배열 */
  formViews: FormView[];
  /** 구체적인 후보 카드(3.6 I2) — 남은 SP 순·가능도 순 상위 목록. 후보가 없거나 카드를 만들지 않은 호출이면 null */
  candidates: CandidateLists | null;
}

type AttackKey = "atk" | "spa";

interface PreparedObservation {
  /** 이 관측이 읽는 상대 공격 스탯. 셸암즈는 분류가 (공격, 특공) 쌍으로 정해져 "pair"(8.2 I1) */
  key: AttackKey | "pair";
  /**
   * 셸암즈(8.2 I1): 물리 분포는 공격 포인트, 특수 분포는 특공 포인트에만 달려 있어 따로 만들고, 쌍마다 엔진 규칙(실능·랭크로 낸
   * 물리/특수 데미지 비교, 동점 50%)으로 어느 쪽을 쓸지 정한다. `rolls`는 쓰지 않는다
   */
  pair?: {
    phys: (natureId: string, atkPoints: number) => RollSet | null;
    spec: (natureId: string, spaPoints: number) => RollSet | null;
    categoryOf: (natureId: string, atkPoints: number, spaPoints: number) => "physical" | "special" | "tie";
  };
  /** 셸암즈 관측 시점 폼의 공격·특공 종족값(결과의 실수치 범위 표시용) */
  pairBase?: { atk: number; spa: number };
  /** 이 관측 시점 폼의 공격·특공 종족값(결과의 실수치 범위 표시용) */
  baseStat: number;
  /** 내 최대 HP(데미지 %를 낼 때 쓴다) */
  maxHp: number;
  /** 이 관측에서 받은 데미지. 쓰러진 공격(`ko`)이면 최소 데미지 */
  damage: number;
  /** 쓰러진 공격 — 정확한 데미지를 몰라 `damage` 이상이면 맞는다 */
  ko: boolean;
  /** 후보(성격·포인트)로 상대 슬롯을 만들어 이 관측의 16단계 난수 데미지를 낸다. 계산할 수 없으면 null */
  rolls: (natureId: string, points: number) => RollSet | null;
  /** 쓰러진 다단히트(8.2 I1): 마지막 한 타를 뺀 (타수-1)타의 난수. "직전 타까지는 안 쓰러졌다"는 조건을 건다 */
  prevRolls?: (natureId: string, points: number) => RollSet | null;
}

/** 이 관측이 읽는 상대 공격 스탯 — 물리는 공격, 특수는 특공 */
const attackKeyOf = (move: Move): AttackKey => (move.category === "special" ? "spa" : "atk");

/** 스피드·HP 등 상대의 다른 스탯으로 위력이 정해져 공격 포인트만으로는 계산할 수 없는 기술을 거른다 */
export function attackInferenceUnsupportedReason(move: Move): string | null {
  // 고정 데미지(8.2 I1)는 공격 스탯과 무관해 후보를 거르지 못하지만, 관측이 맞는지(고정 값과 같은지)는 확인한다
  if (move.fixedDamage !== undefined) return null;
  // 속임수(8.2 I1): 맞는 쪽(내) 공격 스탯으로 데미지가 정해져 상대 공격은 거르지 못한다 — 관측이 맞는지만 본다
  if (move.usesTargetAttackStat) return move.power === null ? "위력이 상황에 따라 달라지는 기술은 아직 지원하지 않아요" : null;
  const base = inferenceUnsupportedReason(move);
  if (base) return base;
  // 자이로볼·일렉트릭볼은 위력이 null이어도 상대 스피드(입력 또는 후보 평균)로 평가기가 위력을 낸다(8.2 I1)
  if (move.power === null && !move.gyroBallPower && !move.electroBallPower) return "위력이 상황에 따라 달라지는 기술은 아직 지원하지 않아요";
  return null;
}

function emptyResult(status: AttackInferenceResult["status"], n: number): AttackInferenceResult {
  return {
    status,
    observationErrors: Array(n).fill(null),
    singleFeasible: Array(n).fill(false),
    culprits: [],
    total: 0,
    feasible: 0,
    atk: null,
    spa: null,
    sums: null,
    atkCentral: null,
    spaCentral: null,
    realAtk: null,
    realSpa: null,
    groups: [],
    formViews: [],
    candidates: null,
  };
}

/** 관측마다 내 HP·상성·특성 상태를 확인하고, 후보로 데미지 난수를 내는 함수를 만든다. 실패하면 사유 문자열 */
function prepareObservations(input: AttackInferenceInput): { prepared: PreparedObservation[]; errors: (string | null)[] } {
  const { attacker, defender, observations, attackerStages, attackerStatus, defenderStages, weather, field, screen, opponentSpeed } = input;
  const prepared: PreparedObservation[] = [];
  const errors: (string | null)[] = [];
  const myPokemon = getPokemon(defender.pokemonId);
  const myMaxHp = myPokemon ? computeRealStats(getEffectiveForm(myPokemon, defender).baseStats, defender.points, defender.nature).hp : 0;
  const attackerPokemon = getPokemon(attacker.pokemonId);
  // 메가 전·후를 섞은 관측이면 메가스톤 보유 → 공격 보정 도구 가정을 모든 관측에서 끈다
  const hasMega = observations.some((o) => o.megaForm);
  const baseAttacker: EvaluatorSlot = { ...attacker, item: hasMega ? null : attacker.item };
  let itemConsumed = false;

  observations.forEach((obs) => {
    const unsupported = attackInferenceUnsupportedReason(obs.move);
    if (unsupported) {
      errors.push(unsupported);
      return;
    }
    const mega = obs.megaForm ? attackerPokemon?.megaEvolutions?.find((m) => m.form === obs.megaForm) : undefined;
    if (obs.megaForm && !mega) {
      errors.push("이 포켓몬에게 없는 메가폼이에요");
      return;
    }
    const attackerAtHit: EvaluatorSlot = mega ? { ...baseAttacker, activeMegaForm: mega.form, ability: mega.ability } : baseAttacker;
    const probe: EvaluatorSlot = { ...attackerAtHit, nature: null, points: { ...EMPTY_ABILITY_POINTS } };
    if (!(Number.isInteger(obs.hpBefore) && Number.isInteger(obs.hpAfter)) || obs.hpBefore < 1 || obs.hpAfter < 0) {
      errors.push("HP는 1 이상의 정수여야 해요");
      return;
    }
    if (obs.hpBefore > myMaxHp) {
      errors.push(`맞기 전 HP가 내 최대 HP(${myMaxHp})보다 클 수 없어요`);
      return;
    }
    if (obs.hpAfter >= obs.hpBefore) {
      errors.push("맞은 뒤 HP가 맞기 전 HP보다 작아야 해요");
      return;
    }
    const hitsError = multiHitError(obs.move, obs.hits, obs.hpAfter === 0);
    if (hitsError) {
      errors.push(hitsError);
      return;
    }
    if (obs.move.fixedDamage !== undefined) {
      const fixed = obs.move.fixedDamage;
      prepared.push({
        key: attackKeyOf(obs.move),
        baseStat: getEffectiveForm(attackerPokemon!, attackerAtHit).baseStats[attackKeyOf(obs.move)],
        maxHp: myMaxHp,
        damage: obs.hpBefore - obs.hpAfter,
        ko: obs.hpAfter === 0,
        rolls: () => ({ values: [fixed] }),
      });
      errors.push(null);
      return;
    }
    const options = {
      // undefined 키가 있으면 평가기의 스프레드가 스피드를 지우므로 입력했을 때만 담는다
      attackerRealStatsOverride: opponentSpeed !== undefined ? { spe: opponentSpeed } : undefined,
      multiHitCount: multiHitRange(obs.move) ? (obs.hits ?? multiHitRange(obs.move)!.min) : undefined,
      attackerStages,
      defenderStages,
      weather,
      field,
      screen,
      critical: obs.critical,
      // 멀티스케일 등: 내 HP가 가득 찼을 때의 첫 피격
      defenderHpIsFull: obs.hpBefore >= myMaxHp,
      defenderItemConsumed: itemConsumed,
      attackerStatus: attackerStatus ?? null,
      // 근성류 상승은 공격 스탯 단계(8.3 D3-fix-97), 화상 ×0.5는 최종 단계(2.4 B3) — 방어 역산과 같은 처리
      extraAttackStatMultiplier: statusedAttackBoost(
        attackerStatus ?? null,
        obs.move.category,
        attackerAtHit.ability ? getAbility(attackerAtHit.ability)?.physicalAttackMultiplierWhenStatused : undefined,
      ),
      finalOffenseMultiplier: burnDamageMultiplier(attackerStatus ?? null, obs.move.category, ignoresBurnAttackPenalty(attackerAtHit.ability ?? undefined, obs.move.id)),
    };
    // 모르는 상대 스피드(8.2 I1): 자이로볼·일렉트릭볼은 후보 스피드마다 위력이 달라진다. 위력(데미지 조각)이 같은 후보끼리 접어 대표 스피드 하나와 가중치만 남긴다
    const baseStats = getEffectiveForm(attackerPokemon!, attackerAtHit).baseStats;
    const speedCands = (obs.move.gyroBallPower || obs.move.electroBallPower) && opponentSpeed === undefined ? statCandidates(baseStats.spe, input.opponentSpeedRange) : null;
    const withSpeed = (spe: number) => ({ ...options, attackerRealStatsOverride: { spe }, skipVerdict: true });
    const res = evaluateSlotMatchup(probe, obs.move, defender, speedCands ? withSpeed(speedCands[0].value) : { ...options, skipVerdict: true });
    if (!res || !res.damageParts) {
      errors.push("이 기술로는 데미지를 계산할 수 없어요");
      return;
    }
    if (res.damageParts.typeEffectiveness === 0) {
      errors.push("내게 효과가 없는 기술이에요 (타입 면역)");
      return;
    }
    if (res.berryBulkMultiplier > 1) itemConsumed = true;
    if (obs.move.targetItemPowerMultiplier && !getAbility(defender.ability ?? "")?.preventsItemLoss) itemConsumed = true;
    if (obs.move.dynamicCategoryByHigherDamage) {
      // 셸암즈(8.2 I1): 분류를 평가기가 다시 정하지 않게 물리/특수 기술로 고정하고, 화상·근성류 보정도 분류별로 다시 구한다
      const asCategory = (category: "physical" | "special"): Move => ({ ...obs.move, category, makesContact: category === "physical", dynamicCategoryByHigherDamage: undefined });
      const optionsFor = (move: Move) => ({
        ...options,
        extraAttackStatMultiplier: statusedAttackBoost(attackerStatus ?? null, move.category, attackerAtHit.ability ? getAbility(attackerAtHit.ability)?.physicalAttackMultiplierWhenStatused : undefined),
        finalOffenseMultiplier: burnDamageMultiplier(attackerStatus ?? null, move.category, ignoresBurnAttackPenalty(attackerAtHit.ability ?? undefined, move.id)),
        skipVerdict: true,
      });
      const memoOf = (category: "physical" | "special", statKey: "atk" | "spa") => {
        const move = asCategory(category);
        const cache = new Map<string, RollSet | null>();
        return (natureId: string, points: number) => {
          const k = `${natureId}|${points}`;
          if (!cache.has(k)) {
            const slot: EvaluatorSlot = { ...attackerAtHit, nature: natureId, points: { ...EMPTY_ABILITY_POINTS, [statKey]: points } };
            const r = evaluateSlotMatchup(slot, move, defender, optionsFor(move));
            cache.set(k, r?.damageParts ? damageRollSet(r.damageParts, r.defenseStat) : null);
          }
          return cache.get(k)!;
        };
      };
      const myPokemon = getPokemon(defender.pokemonId)!;
      const myForm = getEffectiveForm(myPokemon, defender);
      const myReal = computeRealStats(myForm.baseStats, defender.points, defender.nature);
      const oppForm = getEffectiveForm(attackerPokemon!, attackerAtHit);
      const stages = { attackerStages, defenderStages };
      const catMemo = new Map<string, "physical" | "special" | "tie">();
      const categoryOf = (natureId: string, a: number, s: number) => {
        const k = `${natureId}|${a}|${s}`;
        let cat = catMemo.get(k);
        if (!cat) {
          const oppReal = computeRealStats(oppForm.baseStats, { ...EMPTY_ABILITY_POINTS, atk: a, spa: s }, natureId);
          const phys = computeDamage(oppReal, myReal, oppForm.types, asCategory("physical"), stages)?.damage ?? 0;
          const special = computeDamage(oppReal, myReal, oppForm.types, asCategory("special"), stages)?.damage ?? 0;
          catMemo.set(k, (cat = phys > special ? "physical" : special > phys ? "special" : "tie"));
        }
        return cat;
      };
      prepared.push({
        key: "pair",
        baseStat: oppForm.baseStats.atk,
        pairBase: { atk: oppForm.baseStats.atk, spa: oppForm.baseStats.spa },
        maxHp: myMaxHp,
        damage: obs.hpBefore - obs.hpAfter,
        ko: obs.hpAfter === 0,
        rolls: () => null,
        pair: { phys: memoOf("physical", "atk"), spec: memoOf("special", "spa"), categoryOf },
      });
      errors.push(null);
      return;
    }
    const memo = new Map<string, RollSet | null>();
    let speedAlts: { speed: number; weight: number }[] | undefined;
    if (speedCands) {
      const byParts = new Map<string, { speed: number; weight: number }>();
      for (const c of speedCands) {
        const parts = evaluateSlotMatchup(probe, obs.move, defender, withSpeed(c.value))?.damageParts;
        if (!parts) continue;
        const key = JSON.stringify(parts);
        const found = byParts.get(key);
        if (found) found.weight += c.weight;
        else byParts.set(key, { speed: c.value, weight: c.weight });
      }
      speedAlts = [...byParts.values()];
    }
    // 쓰러진 다단히트: n타째에 쓰러졌으니 n-1타까지의 합계는 맞기 전 HP 미만이어야 한다. 1타째면 조건이 없다
    const nHits = options.multiHitCount;
    const koMulti = obs.hpAfter === 0 && multiHitRange(obs.move) && nHits !== undefined && nHits >= 2;
    const prevMemo = new Map<string, RollSet | null>();
    prepared.push({
      key: attackKeyOf(obs.move),
      baseStat: baseStats[attackKeyOf(obs.move)],
      maxHp: myMaxHp,
      damage: obs.hpBefore - obs.hpAfter,
      ko: obs.hpAfter === 0,
      rolls: (natureId, points) => {
        const memoKey = `${natureId}|${points}`;
        if (memo.has(memoKey)) return memo.get(memoKey)!;
        const slot: EvaluatorSlot = { ...attackerAtHit, nature: natureId, points: { ...EMPTY_ABILITY_POINTS, [attackKeyOf(obs.move)]: points } };
        const rollsAt = (opts: typeof options & { skipVerdict: boolean }) => {
          const r = evaluateSlotMatchup(slot, obs.move, defender, opts);
          return r?.damageParts ? damageRollSet(r.damageParts, r.defenseStat) : null;
        };
        let rolls: RollSet | null;
        if (speedAlts) {
          const sets = speedAlts.map((a) => ({ rolls: rollsAt(withSpeed(a.speed)), weight: a.weight }));
          rolls = sets.every((s) => s.rolls) ? mixRollSets(sets as { rolls: RollSet; weight: number }[]) : null;
        } else rolls = rollsAt({ ...options, skipVerdict: true });
        memo.set(memoKey, rolls);
        return rolls;
      },
      prevRolls: koMulti
        ? (natureId, points) => {
            const memoKey = `${natureId}|${points}`;
            if (prevMemo.has(memoKey)) return prevMemo.get(memoKey)!;
            const slot: EvaluatorSlot = { ...attackerAtHit, nature: natureId, points: { ...EMPTY_ABILITY_POINTS, [attackKeyOf(obs.move)]: points } };
            const r = evaluateSlotMatchup(slot, obs.move, defender, { ...options, multiHitCount: nHits! - 1, skipVerdict: true });
            const rolls = r?.damageParts ? damageRollSet(r.damageParts, r.defenseStat) : null;
            prevMemo.set(memoKey, rolls);
            return rolls;
          }
        : undefined,
    });
    errors.push(null);
  });
  return { prepared, errors };
}

/** 데미지 분포가 이 관측(받은 데미지)과 맞을 확률 */
function hitProbability(o: PreparedObservation, rolls: RollSet): number {
  let p = 0;
  rolls.values.forEach((d, k) => {
    if (o.ko ? d >= o.damage : d === o.damage) p += rolls.probs ? rolls.probs[k] : 1 / rolls.values.length;
  });
  return p;
}

/** 셸암즈 쌍 (공격 a, 특공 s)가 쌍 관측 전체와 맞는 가능도(8.2 I1). 쌍 관측이 없으면 1 */
function pairLikelihood(pairObs: PreparedObservation[], combo: NatureCombo, a: number, s: number): number {
  let likelihood = 1;
  for (const o of pairObs) {
    const { phys, spec, categoryOf } = o.pair!;
    const cat = categoryOf(combo.repNatureId, a, s);
    const p = phys(combo.repNatureId, a);
    const q = spec(combo.repNatureId, s);
    if (!p || !q) return 0;
    const hit = cat === "physical" ? hitProbability(o, p) : cat === "special" ? hitProbability(o, q) : (hitProbability(o, p) + hitProbability(o, q)) / 2;
    if (hit <= 1e-12) return 0;
    likelihood *= hit;
  }
  return likelihood;
}

/** 후보(성격 묶음 c, 이 스탯 포인트 p)가 이 스탯을 쓰는 관측 전체와 얼마나 맞는지(가능도, 0~1). 0이면 불가능 */
function sideLikelihood(prepared: PreparedObservation[], key: AttackKey, combo: NatureCombo, points: number): number {
  let likelihood = 1;
  for (const o of prepared) {
    if (o.key !== key) continue;
    const rolls = o.rolls(combo.repNatureId, points);
    if (!rolls) return 0;
    const matches = (r: RollSet, test: (d: number) => boolean) => {
      let p = 0;
      r.values.forEach((d, k) => {
        if (test(d)) p += r.probs ? r.probs[k] : 1 / r.values.length;
      });
      return p;
    };
    let hit = matches(rolls, (d) => (o.ko ? d >= o.damage : d === o.damage));
    if (o.prevRolls) {
      const prev = o.prevRolls(combo.repNatureId, points);
      if (!prev) return 0;
      // n타 합계가 쓰러뜨리고(≥HP) n-1타 합계는 못 쓰러뜨린(<HP) 경우만 — 앞쪽 확률을 빼면 된다(n-1타로 쓰러뜨렸으면 n타도 쓰러뜨린다)
      hit -= matches(prev, (d) => d >= o.damage);
    }
    if (hit <= 1e-12) return 0;
    likelihood *= hit;
  }
  return likelihood;
}

/** 이 스탯을 쓰는 관측 전체에서 후보 데미지 범위의 중앙(%)과 관측한 데미지(%)의 차이를 더한다(3.6 I2). 스탯 하나의 후보 안에서만 정해져 공격·특공 쌍에서는 단순 합이다 */
function sideCenterGap(prepared: PreparedObservation[], key: AttackKey, combo: NatureCombo, points: number): number {
  let gap = 0;
  for (const o of prepared) {
    if (o.key !== key) continue;
    const rolls = o.rolls(combo.repNatureId, points);
    if (!rolls) continue;
    const center = (Math.min(...rolls.values) + Math.max(...rolls.values)) / 2;
    gap += Math.abs(((center - o.damage) * 100) / o.maxHp);
  }
  return gap;
}

function runCandidates(input: AttackInferenceInput, prepared: PreparedObservation[], detailed = false): AttackInferenceResult {
  const n = prepared.length;
  const pokemon = getPokemon(input.attacker.pokemonId);
  if (!pokemon) return emptyResult("invalid", n);
  // 실수치 범위(표시용)는 그 스탯을 쓴 마지막 관측(현재 폼)의 종족값 기준
  const baseOf = (key: AttackKey) => {
    const o = prepared.findLast((x) => x.key === key || x.key === "pair");
    return (o?.key === "pair" ? o.pairBase?.[key] : o?.baseStat) ?? getEffectiveForm(pokemon, input.attacker).baseStats[key];
  };
  const useAtk = prepared.some((o) => o.key === "atk" || o.key === "pair");
  const useSpa = prepared.some((o) => o.key === "spa" || o.key === "pair");
  const combos = buildNatureCombos("atk", useAtk, "spa", useSpa, input.natureIds ? new Set(input.natureIds) : undefined);
  const maxSum = Math.min(MAX_ABILITY_POINTS_TOTAL, input.maxPointsSum ?? MAX_ABILITY_POINTS_TOTAL);
  const minSum = (input.minPointsSum ?? 0) - MAX_ABILITY_POINTS_PER_STAT * (Number(!useAtk) + Number(!useSpa));
  const groups: NatureGroup[] = combos.map((c) => ({ id: c.key, label: c.label, natureNames: c.natureNames, feasible: 0, total: 0, weight: 0 }));
  const pointRange = Array.from({ length: MAX_ABILITY_POINTS_PER_STAT + 1 }, (_, p) => p);
  const [atkRange, spaRange, realAtk, realSpa, sumRange] = Array.from({ length: 5 }, emptyRange);
  const grow = growRange;
  // 메가 전·후 표시(3.1 L1-b): 폼마다 같은 후보를 그 폼의 종족값으로 환산한 실수치 범위
  const formAcc = viewForms(pokemon, input.attacker, input.observations.map((o) => o.megaForm), input.viewMegaForms).map((f) => ({
    f,
    atk: emptyRange(),
    spa: emptyRange(),
  }));
  const atkW = new WeightedValues();
  const spaW = new WeightedValues();
  let total = 0;
  let feasible = 0;
  let totalWeight = 0;
  // 구체적인 후보 카드용 상위 목록(3.6 I2) — 카드를 만드는 detailed일 때만
  const top = detailed ? new TopLists<[number, number, number]>() : null;

  combos.forEach((combo, c) => {
    // 관측이 쓰는 쪽만 센다 — 안 쓰는 쪽은 한 칸(=그냥 통과)
    const atkCandidates = useAtk ? pointRange : [0];
    const spaCandidates = useSpa ? pointRange : [0];
    total += atkCandidates.length * spaCandidates.length;
    groups[c].total += atkCandidates.length * spaCandidates.length;
    const atkL = atkCandidates.map((p) => (useAtk ? sideLikelihood(prepared, "atk", combo, p) : 1));
    const spaL = spaCandidates.map((p) => (useSpa ? sideLikelihood(prepared, "spa", combo, p) : 1));
    // 후보 카드의 "범위 중앙" 정렬용 — 카드를 만들 때만(가능도가 0인 칸은 쓰이지 않아 건너뛴다)
    const atkGap = top ? atkCandidates.map((p, i) => (useAtk && atkL[i] > 0 ? sideCenterGap(prepared, "atk", combo, p) : 0)) : [];
    const spaGap = top ? spaCandidates.map((p, j) => (useSpa && spaL[j] > 0 ? sideCenterGap(prepared, "spa", combo, p) : 0)) : [];
    // 공격+특공 포인트 합이 상한을 넘는 쌍은 뺀다(포인트 예산). 한 가지만 쓰는 관측이면 그 포인트 하나가 상한 이하여야 한다
    const atkWeight = new Float64Array(atkCandidates.length);
    const spaWeight = new Float64Array(spaCandidates.length);
    let comboWeight = 0;
    let okPairs = 0;
    const pairObs = prepared.filter((o) => o.pair);
    atkCandidates.forEach((a, i) => {
      if (atkL[i] <= 0) return;
      spaCandidates.forEach((b, j) => {
        if (spaL[j] <= 0 || a + b > maxSum || a + b < minSum) return;
        const pairL = pairLikelihood(pairObs, combo, a, b);
        if (pairL <= 0) return;
        const w = atkL[i] * spaL[j] * pairL;
        okPairs++;
        top?.add(TOTAL_POINTS - (a + b), w, atkGap[i] + spaGap[j], () => [a, b, c]);
        grow(sumRange, a + b);
        comboWeight += w;
        atkWeight[i] += w;
        spaWeight[j] += w;
        if (useAtk) {
          grow(atkRange, a);
          grow(realAtk, Math.floor((baseOf("atk") + 20 + a) * combo.multA));
          for (const x of formAcc) grow(x.atk, Math.floor((x.f.baseStats.atk + 20 + a) * combo.multA));
        }
        if (useSpa) {
          grow(spaRange, b);
          grow(realSpa, Math.floor((baseOf("spa") + 20 + b) * combo.multB));
          for (const x of formAcc) grow(x.spa, Math.floor((x.f.baseStats.spa + 20 + b) * combo.multB));
        }
      });
    });
    if (okPairs === 0) return;
    feasible += okPairs;
    groups[c].feasible += okPairs;
    totalWeight += comboWeight;
    groups[c].weight += comboWeight;
    if (useAtk) atkCandidates.forEach((p, i) => atkWeight[i] > 0 && atkW.add(p, atkWeight[i]));
    if (useSpa) spaCandidates.forEach((p, j) => spaWeight[j] > 0 && spaW.add(p, spaWeight[j]));
  });

  if (totalWeight > 0) for (const g of groups) g.weight /= totalWeight;
  const buildCard = ([a, b, c]: [number, number, number], spare: number, likelihood: number, gap: number) => {
    const combo = combos[c];
    const rollSets = prepared.map((o) => {
      if (!o.pair) return o.rolls(combo.repNatureId, o.key === "atk" ? a : b)!;
      const cat = o.pair.categoryOf(combo.repNatureId, a, b);
      const p = o.pair.phys(combo.repNatureId, a)!;
      const q = o.pair.spec(combo.repNatureId, b)!;
      return cat === "physical" ? p : cat === "special" ? q : mixRollSets([{ rolls: p, weight: 0.5 }, { rolls: q, weight: 0.5 }]);
    });
    return {
      natureLabel: combo.label,
      natureNames: combo.natureNames,
      points: [...(useAtk ? [{ label: "공격", value: a }] : []), ...(useSpa ? [{ label: "특공", value: b }] : [])],
      spare,
      likelihood,
      rollMatch: rollMatchOf(likelihood, n, rollSets[0].values.length, !rollSets[0].probs),
      damagePercent: rollSets.map((r, i) => ({ min: (Math.min(...r.values) * 100) / prepared[i].maxHp, max: (Math.max(...r.values) * 100) / prepared[i].maxHp })),
      centerGap: gap,
    };
  };
  const range = finishRange;
  return {
    status: feasible > 0 ? "ok" : "contradiction",
    observationErrors: Array(n).fill(null),
    singleFeasible: Array(n).fill(true),
    culprits: [],
    total,
    feasible,
    atk: useAtk ? range(atkRange) : null,
    spa: useSpa ? range(spaRange) : null,
    sums: range(sumRange),
    atkCentral: useAtk ? atkW.central() : null,
    spaCentral: useSpa ? spaW.central() : null,
    realAtk: useAtk ? range(realAtk) : null,
    realSpa: useSpa ? range(realSpa) : null,
    groups,
    candidates: top && feasible > 0 ? top.toCards(buildCard) : null,
    formViews: formAcc.map((x) => ({
      form: x.f.form,
      label: x.f.label,
      real: { atk: useAtk ? (range(x.atk) ?? undefined) : undefined, spa: useSpa ? (range(x.spa) ?? undefined) : undefined },
    })),
  };
}

/**
 * 관측 전체와 맞는 상대 공격(특공) 포인트·성격 묶음을 좁힌다. 관측이 없으면 null.
 * 관측 사이에 내 HP가 회복하지 않았다고 가정한다(관측마다 맞기 전 HP를 직접 받으므로 사실상 상관없다).
 */
export function inferAttack(input: AttackInferenceInput, diagnostics = true): AttackInferenceResult | null {
  const total = input.observations.length;
  if (total === 0) return null;
  const { prepared, errors } = prepareObservations(input);
  if (errors.some((e) => e !== null)) return { ...emptyResult("invalid", total), observationErrors: errors };
  const result = runCandidates(input, prepared, true);
  result.observationErrors = errors;
  if (total > 1 && diagnostics) diagnoseObservations(result, prepared, (subset) => runCandidates(input, subset));
  return result;
}
