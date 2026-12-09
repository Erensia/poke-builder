import { type FighterKey, type TurnAction } from "@/types/battle";
import { STRUGGLE_MOVE, opponentKey, type BattleState } from "../state";
import { forcedLockedAction } from "../lockedAction";
import { decide, DEFAULT_DECISION_PARAMS, DEFAULT_OPPONENT_MODEL, isHardOverride, scoreOption, type DecisionParams, type MistakeParams, type ScoredOption } from "./decision";
import { choosableMoves, evaluateOptions, type AiOption, type EvaluateOptions } from "./evaluator";
import { withThreatModel, withThreatOverride, type ThreatModelParams } from "./opponentMoveModel";
import { attachSwitchRead, levelOneDistribution, type LevelOneDistribution } from "./levelOne";
import { calibrateDistribution, type OpponentMemory } from "./opponentMemory";
import { getMove } from "@/lib/data";
import { paramsFor } from "./decision";
import { DEFAULT_SEARCH_PARAMS, searchDecide, type SearchPolicy, type SearchResult } from "./search";

/** 관측용 상대 분포(learn.observe)를 만들 때 쓰는 기본 파라미터 — 학습 기록이 앱 AI의 예측과 같은 기준으로 쌓이게 한다 */
const { search: _s, opponentModel: _om, mistake: _m, learn: _l, ...OBSERVE_PARAMS } = DEFAULT_DECISION_PARAMS;

/** 교착 교체 억제(ver.3.3 E1): 내 공격기가 전부 처치 불가(c=∞)면 교체 점수에서 마진을 뺀다 — 능력치 하락·랭크 초기화 이득만 보고 교체 왕복하는 것을 막는다. 지금 자리에서 확정 처치(1타)를 맞을 수 있으면 면제 */
function applyStalemateMargin(options: AiOption[], margin: number): AiOption[] {
  if (margin <= 0) return options;
  const attacks = options.filter((o) => o.optionType === "move" && o.move?.category !== "status");
  if (attacks.length === 0 || attacks.some((o) => Number.isFinite(o.hitsToKill.expected))) return options;
  if (options.some((o) => o.optionType === "move" && o.hitsToBeKilled.worstCase.count === 1)) return options;
  return options.map((o) => (o.optionType === "switch" ? { ...o, switchPenalty: margin } : o));
}

export { chooseAiSelection } from "./teamSelect";

export type { AiOption } from "./evaluator";
export type { DecisionParams, ScoredOption } from "./decision";

/** decision-layer §5: 배틀 시작 시 1회 U(0,1)에서 뽑아 그 배틀 동안 계속 쓴다(매 턴 재추첨 금지) */
export function sampleRiskAversion(random: () => number = Math.random): number {
  return random();
}

/** 결정 파라미터 중 상대 기술 모델 튜닝값(§2-2) */
function threatModelOf(params: DecisionParams): ThreatModelParams {
  return {
    statusWeight: params.threatStatusWeight,
    sharpness: params.threatSharpness,
    strictWaste: params.threatStrictWaste,
    statusThreat: params.threatStatusThreat,
  };
}

interface AiDecision {
  action: TurnAction;
  chosen?: AiOption;
  /** 디버그·튜닝용 — 모든 옵션의 평가값과 점수 */
  scored: ScoredOption[];
  /** 탐색 오라클(params.search)일 때: 평가식만으로 골랐을 선택과 롤아웃한 후보별 값 */
  baseChosen?: AiOption;
  searchValues?: { option: AiOption; value: number }[];
  /** 상대 모델이 켜져 있으면: 보정 전(원래) 상대 행동 분포 — 상대가 실제로 고른 행동과 짝지어 학습 기록에 쓴다(1-C) */
  opponentDistribution?: LevelOneDistribution;
}

interface ChooseAiOptions extends EvaluateOptions {
  decisionParams?: Partial<DecisionParams>;
  /**
   * 상대 패턴 학습(ver.2.0 1-C): 누적본 + 이번 대전 세션을 합친 기록. 상대 모델(opponentModel)이 켜져 있으면 추론 분포를 이것으로
   * 보정한다(교체 확률·변화기 확률·그 종의 기술별 습관).
   */
  opponentMemory?: OpponentMemory;
  /** 실수 모델(params.mistake)의 난수 — 시뮬레이터가 판마다 시드 고정 난수를 넘겨 재현성을 얻는다. 기본 Math.random */
  rng?: () => number;
}

/** 실수 모델: 확정 처치가 아니고 탐색이 꺼진 판단에서, 확률 rate로 "최선 − margin 이내" 차선책 중 하나를 균등 선택. 후보가 없으면 원래 선택 */
function applyMistake(chosen: AiOption, scored: ScoredOption[], mistake: MistakeParams, rng: () => number): AiOption {
  if (!mistake.hardOverride && isHardOverride(chosen)) return chosen;
  const best = Math.max(...scored.map((s) => s.score));
  if (!Number.isFinite(best)) return chosen;
  const alts = scored.filter((s) => s.option !== chosen && Number.isFinite(s.score) && best - s.score <= mistake.margin);
  return alts.length > 0 && rng() < mistake.rate ? alts[Math.floor(rng() * alts.length)].option : chosen;
}

/**
 * 배틀 AI(완전 정보): key 편의 이번 턴 행동을 고른다.
 * riskAversion은 sampleRiskAversion()으로 배틀 시작 시 한 번 뽑아 둔 값을 넘긴다.
 */
export function chooseAiAction(
  state: BattleState,
  key: FighterKey,
  riskAversion: number,
  options: ChooseAiOptions = {},
): AiDecision {
  // 난동·모으기 2턴째·반동 턴(ver.1.9 A1): 엔진이 정해진 행동으로 바꿔 쓰므로 고를 것이 없다
  const forced = forcedLockedAction(state[key]);
  if (forced) return { action: forced, scored: [] };
  const params = paramsFor(options.decisionParams);
  let rawDistribution: LevelOneDistribution | undefined;
  let observed: LevelOneDistribution | undefined;
  // 점수 계산(파티 대면표는 이때 계산됨)도 같은 상대 기술 모델로
  const decision: (Partial<SearchResult> & { chosen: AiOption; scored: ScoredOption[] }) | null = withThreatModel(threatModelOf(params), () => {
    // 탐색·상대 모델을 뺀 파라미터 — 상대 쪽 추론(재귀 한 단계)과 오라클 롤아웃 안의 지금 AI가 쓴다
    const { search: _search, opponentModel: _opponentModel, mistake: _mistake, learn: _learn, ...plainParams } = params;
    // 상대 모델 ver2(1-B): 상대 행동 분포를 먼저 추론하고(이때 덮어쓰기 없음 — 상대는 나를 고정 규칙으로 본다), 지금 대면의 평가·채점을
    // 그 분포로. 꺼져 있어도 undefined로 명시해 바깥(오라클 롤아웃 등)의 덮어쓰기가 새지 않게 한다.
    rawDistribution = params.opponentModel
      ? withThreatOverride(undefined, () => levelOneDistribution(state, key, plainParams, params.opponentModel!))
      : undefined;
    // 5.0 R3: 상대 모델이 없는 프로필도 learn.observe면 관측용 분포만 계산한다(기본 파라미터로 — 판단에는 쓰지 않는다)
    observed =
      !rawDistribution && params.learn?.observe
        ? withThreatOverride(undefined, () => levelOneDistribution(state, key, OBSERVE_PARAMS, DEFAULT_OPPONENT_MODEL))
        : undefined;
    // 1-C: 이 상대에게서 배운 성향으로 보정(기록이 없으면 교체 확률만 사전값 0.15배로 — 교체 읽기가 거의 안 켜진다)
    const opponent = state[opponentKey(key)];
    const dist =
      rawDistribution && options.opponentMemory
        ? calibrateDistribution(rawDistribution, options.opponentMemory, opponent.slot.pokemonId, statusMoveIdsOf(rawDistribution), params.learn?.use)
        : rawDistribution;
    const override = dist
      ? { opponentSlot: state[opponentKey(key)].slot, targetSlot: state[key].slot, weights: dist.moveWeights, alpha: params.opponentModel!.alpha }
      : undefined;
    return withThreatOverride(override, () => {
      let evaluated = evaluateOptions(state, key, options);
      evaluated = applyStalemateMargin(evaluated, params.stalemateSwitchMargin);
      if (dist) evaluated = attachSwitchRead(state, key, evaluated, dist, params.opponentModel!);
      if (!params.search) return decide(evaluated, riskAversion, params);
      const search = { ...DEFAULT_SEARCH_PARAMS, ...params.search };
      return searchDecide(
        { state, key, riskAversion, params: plainParams, search, policy: searchPolicy(riskAversion, plainParams), opponent: dist },
        evaluated,
      );
    });
  });
  if (!decision) {
    const [failing] = choosableMoves(state, state[key], state[opponentKey(key)], options.legalMoveIds);
    return { action: { kind: "move", move: failing ?? STRUGGLE_MOVE }, scored: [] };
  }
  const { scored } = decision;
  const chosen = params.mistake && !params.search ? applyMistake(decision.chosen, scored, params.mistake, options.rng ?? Math.random) : decision.chosen;
  const action: TurnAction =
    chosen.optionType === "switch"
      ? { kind: "switch", toIndex: chosen.toIndex! }
      : { kind: "move", move: chosen.move!, mega: chosen.mega };
  const base: AiDecision = { action, chosen, scored, ...((rawDistribution ?? observed) && { opponentDistribution: rawDistribution ?? observed }) };
  return decision.baseChosen ? { ...base, baseChosen: decision.baseChosen, searchValues: decision.values } : base;
}

/** 분포 안 기술 중 변화기 id */
export function statusMoveIdsOf(dist: LevelOneDistribution): Set<string> {
  return new Set([...dist.moveWeights.keys()].filter((id) => getMove(id)?.category === "status"));
}

/** 탐색 오라클이 롤아웃 안에서 쓰는 지금 AI(탐색 없음) — 기절·유턴류 교체와 depth 2의 두 번째 턴 행동 */
function searchPolicy(riskAversion: number, decisionParams: DecisionParams): SearchPolicy {
  return {
    forcedSwitch: (st, k) => chooseAiForcedSwitch(st, k, riskAversion, decisionParams),
    action: (st, k) => chooseAiAction(st, k, riskAversion, { decisionParams }).action,
  };
}

/**
 * 기절 후 강제 교체: 교체 후보만 비교한다. 이번 턴 교체 템포 손실이 없으므로 템포 페널티를 뺀 점수로 고른다.
 * 후보가 없으면 undefined.
 */
export function chooseAiForcedSwitch(
  state: BattleState,
  key: FighterKey,
  riskAversion: number,
  decisionParams?: Partial<DecisionParams>,
): number | undefined {
  const params = paramsFor(decisionParams);
  return withThreatModel(threatModelOf(params), () => {
    const switches = evaluateOptions(state, key).filter((o) => o.optionType === "switch");
    if (switches.length === 0) return undefined;
    const best = switches
      .map((option) => ({ option, score: scoreOption({ ...option, optionType: "move" }, riskAversion, params) }))
      .reduce((a, b) => (b.score > a.score ? b : a));
    return best.option.toIndex;
  });
}
