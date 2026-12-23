import { type Move } from "@/types/move";
import { type ActionLogEntry, type FighterKey, type MegaEvolutionLogEntry, type SwitchLogEntry, type TurnAction, type TurnResult } from "@/types/battle";
import { getAbility, getItem, getMove, getPokemon } from "@/lib/data";
import { eunNeun } from "@/lib/josa";
import { hasVolatile } from "@/lib/volatileConditions";
import { compareTurnOrder } from "@/lib/turnOrder";
import { buildTurnOrderActor, itemsSuppressedByRoom, orderBySpeed, quickFirstChances } from "./turnOrderInputs";
import { STRUGGLE_MOVE, SWITCH_PASS_MOVE_ID, activeWeather, applyForecastForm, cloneSide, consumeItem, hasLivingReserve, isFainted, isForcedSwitchBlocked, isSideWiped, opponentKey, sideOf, type BattleState } from "./state";
import { applyMegaEvolution, finishEntryBundle, forceRandomSwitch, hazardField, isTrappedFromSwitching, performSwitch, runEntryEffects, settleMirrorHerb } from "./switching";
import { resolveAction } from "./resolveAction";
import { actionFailed } from "./moveFailure";
import { finishTurn } from "./finishTurn";
import { refreshUproar, updateRampage } from "./rampage";
import { forcedLockedAction } from "./lockedAction";

export interface RunTurnOutcome {
  /** 이번 턴 결과가 반영된 새 BattleState. prevState는 변형하지 않는다 */
  nextState: BattleState;
  result: TurnResult;
  /**
   * 턴 종료 시 활성 슬롯이 기절해 있어 다음 runTurn 전에 교체가 필요한 편(Phase 8 §3).
   * 호출부는 applySwitch로 교체를 확정한 뒤 다음 턴을 진행해야 한다. 남은 슬롯이 없으면 그
   * 편은 이미 패배(result.winner)라 여기 안 실린다. 파티 길이 1이면 항상 undefined.
   */
  forcedSwitch?: { a?: boolean; b?: boolean };
}

/**
 * runTurn / resumeTurn이 유턴류 자체 교체(§7-2) 앞에서 멈췄을 때 돌려주는 결과. 호출부는
 * partialResult(사용측 기술 데미지까지)를 로그·보드에 반영하고, 교체 슬롯을 고르게 한 뒤
 * resumeTurn(_ctx, toIndex)로 이어간다 — 그래야 상대 행동·턴 종료가 새로 나온 포켓몬 기준으로
 * 처리된다. _ctx는 불투명 컨텍스트(직렬화하지 말 것 — random·Move 객체를 물고 있다).
 */
export interface RunTurnPaused {
  awaitingSelfSwitch: {
    side: FighterKey;
    passBaton: boolean;
    emergencyExit?: boolean;
    /** 탈출버튼처럼 도구가 강제 교체를 일으켰으면 그 도구 이름(UI 패널 문구용) */
    ejectItemName?: string;
  };
  nextState: BattleState;
  partialResult: TurnResult;
  _ctx: RunTurnContext;
}

/** 교체 슬롯을 고르기를 기다리는 한 건 — 유턴류 자체 교체·위기회피·탈출버튼 */
interface PendingChoice {
  side: FighterKey;
  passBaton: boolean;
  passSubstitute?: boolean;
  returnsToTrainer?: boolean;
  emergencyExit?: boolean;
  ejectItemName?: string;
}

/** runActionPhase ↔ resumeTurn ↔ finishTurn이 나눠 쓰는 턴 처리 상태. runTurn 밖에서 만들지 말 것. */
export interface RunTurnContext {
  state: BattleState;
  order: [FighterKey, FighterKey];
  moves: Record<FighterKey, Move>;
  random: () => number;
  didSwitch: Record<FighterKey, boolean>;
  /** 지휘로 다음에 끼울 행동(8.3 D3-fix-117) — 루프가 order의 다음 차례보다 먼저 꺼낸다. 교체 대기로 멈췄다 이어가도 ctx에 남아 순서가 유지된다 */
  instructedNext?: { key: FighterKey; move: Move };
  turnStartAnnouncements: string[];
  megaEvolutions: MegaEvolutionLogEntry[];
  actions: ActionLogEntry[];
  switches: SwitchLogEntry[];
  /** 다음에 처리할 order 인덱스(pause 후 resume 시작점) */
  actionIdx: number;
  selfDestructComboKey: FighterKey | undefined;
  /** passSubstitute: 꼬리자르기 — 세운 대타만 새로 나온 포켓몬에게 인계(랭크 등은 인계 안 함) */
  pendingPivot: PendingChoice | undefined;
  /** 8.3 A7: 한 행동 뒤 교체 선택이 둘 이상일 때 pendingPivot 뒤에 기다리는 선택들(공격자 → 방어측 순) */
  pivotQueue: PendingChoice[];
  /** 받은 선택들 — 대기열이 비면 한꺼번에 실행한다(동시 교체는 스피드순) */
  choicesMade: { pivot: PendingChoice; toIndex: number }[];
}

/**
 * 한 턴을 진행시킨다. prevState는 변형하지 않고, 복사본에 적용한 새 상태를 nextState로 돌려준다.
 * 각 편의 액션은 기술(move) 또는 교체(switch) — 교체는 항상 그 턴 기술보다 먼저 처리한다.
 * 우선도 → 실효 스피드(마비 0.5배 포함) → 동속 랜덤 순으로 순서를 정하고,
 * 먼저 움직인 쪽이 상대를 쓰러뜨리면 나중 쪽은 행동하지 않는다.
 * 마지막에 양쪽 다 살아있으면 상태이상 매턴 데미지를 적용한다.
 */
export function runTurn(
  prevState: BattleState,
  actionA: TurnAction,
  actionB: TurnAction,
  random: () => number = Math.random,
): RunTurnOutcome | RunTurnPaused {
  const sideA = cloneSide(prevState.sideA);
  const sideB = cloneSide(prevState.sideB);
  const state: BattleState = {
    // a/b는 각 편의 활성 파이터를 가리키는 포인터 — cloneSide가 만든 새 배열의 요소를 물린다.
    a: sideA.party[sideA.activeIndex],
    b: sideB.party[sideB.activeIndex],
    sideA,
    sideB,
    weather: prevState.weather,
    weatherTurnsRemaining: prevState.weatherTurnsRemaining,
    field: prevState.field,
    fieldTurnsRemaining: prevState.fieldTurnsRemaining,
    trickRoomTurnsRemaining: prevState.trickRoomTurnsRemaining,
    // 흉내쟁이(트랙 M2): 배틀에서 직전에 나온 기술은 턴·교체를 넘어 이어진다
    lastMoveUsedId: prevState.lastMoveUsedId,
    wonderRoomTurnsRemaining: prevState.wonderRoomTurnsRemaining,
    magicRoomTurnsRemaining: prevState.magicRoomTurnsRemaining,
    gravityTurnsRemaining: prevState.gravityTurnsRemaining,
    fairyLockTurnsRemaining: prevState.fairyLockTurnsRemaining,
    turnNumber: prevState.turnNumber + 1,
    entryAnnouncements: prevState.entryAnnouncements,
  };

  // 난동·모으기 2턴째·반동 턴(ver.1.9): 입력(다른 기술·교체)과 무관하게 정해진 행동 — 교체 불가
  actionA = forcedLockedAction(state.a) ?? actionA;
  actionB = forcedLockedAction(state.b) ?? actionB;
  refreshUproar(state);

  // 등장 표지는 매 턴 시작 시 전 슬롯에서 지운다. enteredThisTurn(모든 등장 — 그 턴 EOT 가속·잠복·도발 보정이 읽는다)과
  // switchedInThisTurn(자발 교체 — AI 맞교체 판정용)은 아래 교체 선처리·performSwitch가 다시 세운다.
  for (const s of [state.sideA, state.sideB]) {
    for (const f of s.party) {
      f.switchedInThisTurn = undefined;
      f.enteredThisTurn = undefined;
      f.encoreForcedMoveId = undefined;
    }
  }

  // ── 교체 액션 선처리(Phase 8 §3): 항상 그 턴 기술보다 먼저 ──
  // 양쪽 다 교체면 스피드 빠른 쪽부터(순수 교체라 결과엔 영향 없지만 로그 순서 일관성).
  const switches: SwitchLogEntry[] = [];
  const didSwitch: Record<FighterKey, boolean> = { a: false, b: false };
  // 8.3 D3-fix-11(E3-16): 양쪽이 모두 자발 교체할 때만 순서가 의미 있다 — 등장 효과(날씨·설치물)의 순서가 달라진다. Showdown `getActionSpeed`(랭크·보정 반영,
  // 트릭룸이면 반전, 동속은 무작위). 한쪽만 교체하면 비교하지 않는다(난수 소비 최소화).
  const switchOrder: FighterKey[] = actionA.kind === "switch" && actionB.kind === "switch" ? orderBySpeed(state, random, ["a", "b"]) : ["a", "b"];
  for (const key of switchOrder) {
    const action = key === "a" ? actionA : actionB;
    if (action.kind !== "switch") continue;
    const side = sideOf(state, key);
    const fromIndex = side.activeIndex;
    const outgoing = side.party[fromIndex];
    // 문어굳히기/물고버티기에 걸린 채로 자발적 교체가 넘어오면(UI가 막지만 방어적으로) 무시한다.
    if (isTrappedFromSwitching(outgoing, state)) continue;
    const entryMessages: string[] = [];
    const hazards = performSwitch(state, key, action.toIndex, entryMessages);
    if (side.activeIndex !== fromIndex) {
      didSwitch[key] = true;
      const inFighter = side.party[action.toIndex];
      switches.push({
        side: key,
        fromIndex,
        toIndex: action.toIndex,
        outPokemonId: outgoing.slot.pokemonId,
        inPokemonId: inFighter.illusionAs ?? inFighter.slot.pokemonId, // 일루전 위장 반영(§6-1)
        entryMessages,
        ...hazardField(hazards),
      });
    }
  }

  // 교체한 쪽은 이번 턴 행동하지 않는다. 아래 로직은 전부 Move 객체를 전제하므로, 교체 액션은
  // 절대 실행되지 않는 무해한 센티넬로 대체한다(순서 계산의 우선도만 0으로 참여).
  // 접촉 표시는 물려받지 않는다(8.6 A1) — 실행되지 않는 합성 기술이지만 로그에 남는 경우가 있다
  const SWITCH_PASS_MOVE: Move = { ...STRUGGLE_MOVE, makesContact: undefined, id: SWITCH_PASS_MOVE_ID, name: "교체", category: "status", power: null };
  const moveA: Move = actionA.kind === "move" ? actionA.move : SWITCH_PASS_MOVE;
  const moveB: Move = actionB.kind === "move" ? actionB.move : SWITCH_PASS_MOVE;

  // 방어류(방어/판별/버티기/킹실드)는 "이번 턴 한정" 효과라 매 턴 시작 시 항상 지운다 —
  // 지난 턴에 세운 게 이번 턴까지 남아있으면 안 된다. 연속 성공 스트릭(protectStreak)은
  // 반대로 배틀 끝까지 유지되는 값이라 여기서 건드리지 않는다.
  state.a.activeProtect = undefined;
  state.b.activeProtect = undefined;
  // 풀죽음(flinch)도 "이번 턴 한정" 효과라 매 턴 시작 시 항상 지운다. 원래는 걸린 포켓몬이
  // 자기 행동을 개시할 때(resolveAction) consumeVolatileTurn으로 소모되는데, 그 턴에 교체로
  // 나왔거나(§8 — didSwitch면 resolveAction 자체를 안 탐) 이미 행동을 마친 뒤 뒤늦게 걸리면
  // (풀죽음을 건 쪽이 상대보다 느려서) 소모 경로를 안 타 다음 턴까지 남는 버그가 있었다
  // (§4-4, 2026-09-10 발견). 여기서 무조건 지우면 정상 소모된 경우는 이미 없는 값 재확인이라
  // 안전하고, 위 누락 케이스만 실제로 고쳐진다. recharge는 원래 다음 턴까지 지속돼야 하는
  // 효과라 여기서 건드리지 않는다.
  for (const f of [state.a, state.b]) {
    if (hasVolatile(f.volatile, "flinch")) {
      const active = { ...f.volatile.active };
      delete active.flinch;
      f.volatile = { active };
    }
  }
  // 송전: "이번 턴 한정" 타입 강제도 매 턴 시작 시 지운다(지난 턴 송전이 이번 턴까지 남으면 안 됨).
  state.a.moveTypeOverrideThisTurn = undefined;
  state.b.moveTypeOverrideThisTurn = undefined;
  // 미러코트/카운터/앙갚음/메탈버스트용 — 이번 턴 받은 카테고리별 데미지 누적기를 0으로 초기화한다(F-1).
  state.a.damageTakenThisTurn = { physical: 0, special: 0 };
  state.b.damageTakenThisTurn = { physical: 0, special: 0 };
  state.a.focusPunch = state.b.focusPunch = undefined;
  if (state.turnNumber !== 1) state.a.usedItemThisTurn = state.b.usedItemThisTurn = false; // Showdown `turn !== 1` — 배틀 시작 소비(시드 등)는 1턴 말에 줍힌다
  // 질투의불꽃용 — 이번 턴이 시작된 시점의 랭크를 스냅샷해 둔다(턴 중 랭크가 올랐는지 판정).
  state.a.statStagesAtTurnStart = { ...state.a.stages };
  state.b.statStagesAtTurnStart = { ...state.b.stages };
  // 승부굳히기(ver.1.9): 이번 턴이 시작된 시점의 HP — 대상이 이번 턴 이미 데미지를 입었는지(출처 무관) 판정
  state.a.hpAtTurnStart = state.a.currentHp;
  state.b.hpAtTurnStart = state.b.currentHp;
  // 트집(8.3 D3-fix-62): 턴 시작에 이미 걸려 있던 트집만 이번 행동을 막는다(같은 턴에 건 트집은 상대가 이미 고른 기술을 막지 않는다)
  state.a.tormentedAtTurnStart = hasVolatile(state.a.volatile, "torment");
  state.b.tormentedAtTurnStart = hasVolatile(state.b.volatile, "torment");

  // 기분파(캐스퐁): 턴 시작 시점의 유효 날씨(날씨부정 반영)에 맞춰 타입을 다시 맞춘다.
  applyForecastForm(state.a, activeWeather(state));
  applyForecastForm(state.b, activeWeather(state));

  // 의태는 필드가 바뀌는 자리에서 바로 맞춘다(refreshMimicryTypes, 8.3 D3-fix-116 S35) — 턴 시작에 다시 맞추면 물붓기·미러타입이 덮인다
  const turnStartAnnouncements: string[] = [];
  const megaEvolutions: MegaEvolutionLogEntry[] = [];

  // 메가진화 선언(§4): 턴 순서를 계산하기 전에 처리한다 — 메가폼의 스피드가 이번 턴 행동
  // 순서에 반영된다(본가 규칙). 교체한 쪽은 이번 턴 행동을 안 하므로 메가진화도 없다.
  // 8.3 D3-fix-11(E3-13): 양쪽이 모두 메가진화할 때만 순서를 정한다 — 메가진화 전 상태의 보정 반영 스피드순(트릭룸이면 먼저 행동하는 쪽부터, 동속은 난수). 한쪽만이면 비교하지 않는다.
  const megaDeclared = (k: FighterKey) => {
    const act = k === "a" ? actionA : actionB;
    return act.kind === "move" && !!act.mega && !didSwitch[k];
  };
  for (const key of megaDeclared("a") && megaDeclared("b") ? orderBySpeed(state, random, ["a", "b"]) : (["a", "b"] as const)) {
    const action = key === "a" ? actionA : actionB;
    if (action.kind === "move" && action.mega && !didSwitch[key]) {
      if (applyMegaEvolution(state, key, turnStartAnnouncements)) {
        // 구조화 정보(8.3 B1): 화면 연출이 상태 비교로 추측하지 않도록 누가 어떤 폼으로 바뀌었는지 남긴다
        const pokemon = getPokemon(state[key].slot.pokemonId);
        const mega = pokemon?.megaEvolutions?.find((m) => m.megaStone === state[key].megaStone);
        if (mega) megaEvolutions.push({ side: key, pokemonId: state[key].slot.pokemonId, megaForm: mega.form });
      }
    }
  }

  // 스피드(마비·구애스카프/검은철구·엽록소류·곡예)와 우선도(그래스슬라이더류·짓궂은마음·질풍날개)는
  // 배틀 AI의 speed_order 예측과 공유하는 turnOrderInputs에서 조립한다(턴 시작 시점 기준).
  const actorA = buildTurnOrderActor(state, state.a, moveA);
  const actorB = buildTurnOrderActor(state, state.b, moveB);

  // 트릭룸 판정은 이번 턴이 시작된 시점(=아직 이번 턴 행동을 하나도 반영하지 않은 상태)의 값을
  // 쓴다 — 이번 턴에 트릭룸을 새로 걸어도 그 즉시 같은 턴의 순서 계산에는 영향을 주지 않는다
  // (본가 규칙: 순서는 행동 전에 이미 정해짐).
  const trickRoomActive = state.trickRoomTurnsRemaining !== undefined;

  // 선제공격손톱: 실제 우선도가 같을 때만 끼어든다(더 높은 우선도는 이 효과와 무관하게 항상 이김).
  // 양쪽 다 발동하면(둘 다 이 도구를 지녔고 둘 다 확률에 성공) 서로 상쇄되어 정상적인 스피드
  // 비교로 넘어간다 — 어느 한쪽만 발동했을 때만 그쪽이 확정으로 먼저 움직인다.
  const priorityTied = actorA.move.priority === actorB.move.priority;
  // 퀵드로(ver.1.9 A5)도 같은 축 — 도구·특성 확률을 각각 굴려 하나라도 성공하면 발동
  const quickFirst = (fighter: typeof state.a, move: Move) => quickFirstChances(state, fighter, move).some((c) => random() * 100 < c);
  const aQuickClaw = priorityTied && quickFirst(state.a, moveA);
  const bQuickClaw = priorityTied && quickFirst(state.b, moveB);
  const quickClawWinner: FighterKey | undefined =
    aQuickClaw && !bQuickClaw ? "a" : bQuickClaw && !aQuickClaw ? "b" : undefined;

  // 시간벌기 + 선공 발동(8.3 D3-fix-11 E3-14): 손톱·퀵드로가 성공한 쪽은 Showdown에서 이벤트 전달값이 +0.1로 덮어써져 시간벌기 감점이 사라진다.
  // 양쪽 성공으로 상쇄돼 스피드 비교로 넘어갈 때는 성공한 쪽의 movesLast를 지워 스피드만 비교한다.
  const cmpA = aQuickClaw ? { ...actorA, movesLast: undefined } : actorA;
  const cmpB = bQuickClaw ? { ...actorB, movesLast: undefined } : actorB;
  const firstIsA = quickClawWinner
    ? quickClawWinner === "a"
    : compareTurnOrder(cmpA, cmpB, random, trickRoomActive) === 0;

  const order: [FighterKey, FighterKey] = firstIsA ? ["a", "b"] : ["b", "a"];
  const moves: Record<FighterKey, Move> = { a: moveA, b: moveB };

  // 부리캐논·힘껏펀치(정신 집중류): 이 기술을 고른 턴 시작 시 "…은(는) 부리를 가열시켰다!"를 알린다. 빠른 쪽부터(Showdown priorityChargeMove), 일루전이면 위장한 이름으로.
  for (const key of order) {
    const mv = moves[key];
    if (isFainted(state[key]) || didSwitch[key]) continue;
    if (mv.losesFocusWhenHit) state[key].focusPunch = "focusing";
    if (mv.turnStartUserAnnouncement) {
      const nm = getPokemon(state[key].illusionAs ?? state[key].slot.pokemonId)?.name ?? "포켓몬";
      turnStartAnnouncements.push(`${nm}${eunNeun(nm)} ${mv.turnStartUserAnnouncement}`);
    }
  }

  // 이번 턴 처리 컨텍스트. 유턴류 자체 교체(§7-2)로 턴 중간에 멈췄다가 resumeTurn으로 이어갈 때
  // 그대로 넘겨받는다. 직렬화하지 않고 JS 메모리에만 들고 다닌다(random·Move 객체 포함).
  const ctx: RunTurnContext = {
    state,
    order,
    moves,
    random,
    didSwitch,
    turnStartAnnouncements,
    megaEvolutions,
    actions: [],
    switches,
    actionIdx: 0,
    selfDestructComboKey: undefined,
    pendingPivot: undefined,
    pivotQueue: [],
    choicesMade: [],
  };
  return runActionPhase(ctx);
}

/** 교체 슬롯을 고르러 행동 루프를 멈춘 결과 — 호출부가 교체를 확정한 뒤 resumeTurn으로 이어간다 */
function pauseForSwitch(ctx: RunTurnContext, awaitingSelfSwitch: RunTurnPaused["awaitingSelfSwitch"]): RunTurnPaused {
  const { state, order, switches, actions } = ctx;
  return {
    awaitingSelfSwitch,
    nextState: state,
    partialResult: {
      turnNumber: state.turnNumber,
      order,
      actions: [...actions],
      endOfTurn: [],
      winner: undefined,
      expiredScreens: [],
      expiredSafeguard: [],
      turnStartAnnouncements: ctx.turnStartAnnouncements,
      megaEvolutions: ctx.megaEvolutions.length > 0 ? ctx.megaEvolutions : undefined,
      switches: [...switches],
      activePokemonIds: { a: state.a.slot.pokemonId, b: state.b.slot.pokemonId },
    },
    _ctx: ctx,
  };
}

/** 선택 한 건을 기다리며 멈춘다 — pendingPivot에 올리고 UI·AI가 읽는 awaitingSelfSwitch 모양으로 돌려준다 */
function pauseForChoice(ctx: RunTurnContext, choice: PendingChoice): RunTurnPaused {
  ctx.pendingPivot = choice;
  return pauseForSwitch(ctx, {
    side: choice.side,
    passBaton: choice.passBaton,
    emergencyExit: choice.emergencyExit,
    ejectItemName: choice.ejectItemName,
  });
}

/**
 * 유턴·볼트체인지·배턴터치·썰렁개그·꼬리자르기: 사용측이 교체 슬롯을 골라야 하는지 판정한다(8.3 A7 — 멈추는 일은 호출부가 대기열로).
 * 레드카드로 이미 끌려 나갔으면(didSwitch) 자체 교체는 취소된다(Showdown: 플래그를 가진 포켓몬이 사라짐).
 */
function selfPivotChoice(ctx: RunTurnContext, key: FighterKey, action: ActionLogEntry): PendingChoice | undefined {
  const { state } = ctx;
  const mv0 = action.move;
  // 막말내뱉기가 매직미러로 반사되면 교체하는 쪽은 반사한 쪽이다(Showdown: 반사한 쪽이 같은 기술을 새로 쓴다).
  if (mv0.selfSwitchIfStatLowered && action.bouncedMoveName) {
    const opp = opponentKey(key);
    if (
      !ctx.didSwitch[opp] &&
      !action.blockedReason &&
      (action.targetStatChanged || action.targetMirrorArmor) &&
      !isFainted(state[opp]) &&
      hasLivingReserve(sideOf(state, opp))
    ) {
      ctx.didSwitch[opp] = true; // 아직 행동 전이면 그 행동은 사라진다(탈출버튼과 같은 처리)
      return { side: opp, passBaton: false };
    }
    return undefined;
  }
  if (ctx.didSwitch[key]) return undefined;
  // 유턴·볼트체인지·배턴터치(§7-2): 명중해서 효과를 줬고 사용측이 살아 있고 교대 슬롯이 있으면
  // — 여기서 멈춘다. 상대 행동·턴 종료 처리는 교체가 확정된 뒤에(resumeTurn) 새 포켓몬 기준으로
  // 이어진다. 유턴·볼트체인지는 데미지 기술이라 완전 무효(0배)·방어류 차단·특성 흡수로 효과가
  // 전혀 없었으면 교체도 안 한다(본가 규칙 — 땅타입에 볼트체인지가 무효면 교체 안 함). 배턴터치는
  // 상대를 전혀 공격하지 않는 순수 자가효과라 이 타입/특성 상호작용 전부가 무의미하다 — 고스트
  // 상대에게 썼다고(노말타입 대 고스트 0배) 교체가 막히면 안 된다(2.3 B1 버그 수정, 사용자 확인
  // — "교체 UI 미표시·턴 종료"는 이 typeEffectiveness===0 오탐이 원인이었다). 탈(hitNegatedByAbilityName)은
  // 데미지만 막을 뿐 기술은 명중했으므로 교체를 막지 않는다(탈 따라큐에 유턴 → 교체 UI 미표시 버그 수정).
  const mv = action.move;
  if (
    (mv.selfSwitchAfterDamage || mv.passesStatsOnSelfSwitch) &&
    !action.blockedReason &&
    action.hit &&
    (mv.passesStatsOnSelfSwitch ||
      (action.typeEffectiveness !== 0 &&
        !action.blockedByProtectMoveName &&
        !action.abilityAbsorbAbilityName)) &&
    !isFainted(state[key]) &&
    hasLivingReserve(sideOf(state, key))
  ) {
    return { side: key, passBaton: !!mv.passesStatsOnSelfSwitch };
  }

  // 썰렁개그(Move.selfSwitchAfterUse): 기술을 쓰기만 했으면(행동불능 등으로 못 쓴 경우 제외) 날씨 설정
  // 성공 여부와 무관하게 교체한다 — 이미 눈이라 실패해도 교체(사용자 확인). 유턴류와 달리 효과 실패가
  // 교체를 막지 않는다.
  if (mv.selfSwitchAfterUse && !action.blockedReason && !isFainted(state[key]) && hasLivingReserve(sideOf(state, key))) {
    return { side: key, passBaton: false, returnsToTrainer: true };
  }

  // 막말내뱉기(Move.selfSwitchIfStatLowered): 상대 랭크가 실제로 떨어졌거나(opponentStatDrops) 미러아머로 반사됐을 때만 교체. 매직미러 반사는 위에서 처리.
  if (
    mv.selfSwitchIfStatLowered &&
    !action.blockedReason &&
    (action.targetStatChanged || action.targetMirrorArmor) &&
    !isFainted(state[key]) &&
    hasLivingReserve(sideOf(state, key))
  ) {
    return { side: key, passBaton: false };
  }

  // 꼬리자르기(§4-1): 대타 세팅이 성공했으면(HP·대타·예비 조건 통과) 유턴류처럼 여기서 멈추고
  // 교체 슬롯을 받는다. 세운 대타는 새로 나온 포켓몬이 이어받는다(passSubstitute). 실패했으면
  // action.shedTailSucceeded가 false라 이 블록은 건너뛴다.
  if (
    action.shedTailSucceeded &&
    !isFainted(state[key]) &&
    hasLivingReserve(sideOf(state, key))
  ) {
    return { side: key, passBaton: false, passSubstitute: true };
  }
  return undefined;
}

/**
 * 레드카드·탈출버튼 공통(8.3 A4-b): 이번 행동이 방어측 본체에 닿았는가 — Showdown의 AfterMoveSecondary 대상 판정.
 * 데미지량은 보지 않는다(탈이 벗겨지는 적중도 맞은 것). 빗나감·행동불능·타입 면역·방어/대타가 막음·대타가 깎임·흡수 특성 무효·상태 기술은 제외,
 * 우격다짐이 추가효과를 위력으로 바꾼 행동(sheerForceAbilityName)이어도 발동한다 — 포챔스는 `AfterMoveSecondary`를 우격다짐이 억제하지 않는다(champions `scripts.ts` 424행, 8.3 D3-fix-43·E8-09). 홀더 생존·예비 등 편 상태 조건은 호출부에서 본다.
 * ponytail: 미래예지 경로(finishTurn.applyFutureSight)는 입력 형태가 달라 같은 조건을 따로 쓴다 — 세 번째 호출처가 생기면 공용 함수로 뽑는다.
 */
function hitReachedBody(action: ActionLogEntry): boolean {
  return (
    action.hit &&
    action.move.category !== "status" &&
    !action.blockedReason &&
    !action.counterFailed &&
    action.typeEffectiveness !== 0 &&
    !action.blockedByProtectMoveName &&
    !action.blockedBySubstituteMoveName &&
    (!action.hitSubstitute || !!action.bodyHitAfterSubstitute) &&
    !action.abilityAbsorbAbilityName &&
    !action.soundproofBlockedByAbilityName &&
    !action.bouncedMoveName
  );
}

/** 레드카드(Item.forcesAttackerSwitchOnHit): 맞은 방어측의 카드로 공격자를 무작위 예비와 강제 교체 */
function applyRedCard(ctx: RunTurnContext, key: FighterKey, action: ActionLogEntry): void {
  const { state } = ctx;
  const oppKey = opponentKey(key);
  // 레드카드(Item.forcesAttackerSwitchOnHit): 데미지를 받은 방어측(홀더)이 이 도구를 지녔으면
  // 공격자(key)를 무작위 예비 포켓몬으로 강제 교체시키고 카드를 소모한다. 드래곤테일과 같은
  // 방향(무작위·pause 없음)이지만 대상이 반대다 — 여기선 "공격자"가 밀려난다. 홀더가 이 피격으로
  // 기절했으면(카드를 쓸 수 없어) 발동하지 않는다. 도구는 "데미지를 받는 순간" 발동하는
  // 효과라 드래곤테일 등 기술 자체의 강제 교체(아래 블록)보다 먼저 판정한다.
  {
    const holder = state[oppKey];
    const holderAbility = holder.effectiveAbilityId ? getAbility(holder.effectiveAbilityId) : undefined;
    const holderItem = holderAbility?.disablesOwnItemEffects || itemsSuppressedByRoom(state)
      ? undefined
      : holder.currentItemId
        ? getItem(holder.currentItemId)
        : undefined;
    // 8.3 A4-b(Showdown): 데미지량이 아니라 "맞았는가"로 판정한다(탈이 벗겨지는 적중 포함). 카드는 먼저 소모하고, 공격자가
    // 뿌리박기·흡반이면 교체만 하지 않는다. 생명의구슬 반동은 끌려 나갈 때 hitResolution이 건너뛴다(같은 조건).
    if (
      holderItem?.forcesAttackerSwitchOnHit &&
      hitReachedBody(action) &&
      !isFainted(holder) &&
      !isFainted(state[key]) &&
      !ctx.didSwitch[key] &&
      hasLivingReserve(sideOf(state, key))
    ) {
      consumeItem(holder);
      if (!isForcedSwitchBlocked(state[key])) {
        forceRandomSwitch(ctx.state, ctx.random, ctx.switches, key, { redCardItemName: holderItem.name });
        ctx.didSwitch[key] = true;
      }
    }
  }
}

/** 드래곤테일류 강제 교체 — 상대를 끌어내면 true */
function forceTargetSwitch(ctx: RunTurnContext, key: FighterKey, action: ActionLogEntry): boolean {
  const { state } = ctx;
  const mv = action.move;
  const oppKey = opponentKey(key);
  // 매직미러로 반사된 강제 교체는 같은 기술을 사용자에게 다시 쓴 것이라 끌려 나가는 쪽이 사용자다(Showdown `reflectable`, 8.3 D3-fix-44·E8-10).
  const bounced = !!action.bouncedMoveName;
  const targetKey = bounced ? key : oppKey;
  const sourceKey = bounced ? oppKey : key;
  const abilityOfFighter = (f: (typeof state)[FighterKey]) => (f.effectiveAbilityId ? getAbility(f.effectiveAbilityId) : undefined);
  let oppForcedOut = false;
  // 드래곤테일·배대뒤치기·울부짖기·날려버리기: 명중해서(빗나감·행동불능·방어·대타·방음·매직미러·
  // 특성 무효 제외) 상대에게 살아있는 예비가 있고 흡반·뿌리박기로 저항하지 않으면 — 상대를 무작위
  // 예비 포켓몬으로 강제 교체한다. 데미지 기술은 데미지를 이미 준 뒤이고 타입 면역(0배)이면 발동
  // 안 한다. 유저 선택이 없는 엔진 내부 처리라 pendingPivot 같은 일시정지 없이 여기서 즉시 끝낸다.
  // 레드카드로 이미 이번 피격에 교체가 확정됐으면(didSwitch[oppKey]는 없지만 방향이 반대라
  // 무관 — 레드카드는 key를, 이 블록은 oppKey를 움직인다) 그대로 진행해도 안전하다.
  if (
    mv.forcesTargetSwitch &&
    !action.blockedReason &&
    action.hit &&
    (mv.category === "status" || action.typeEffectiveness !== 0) &&
    !action.fainted &&
    !action.blockedByProtectMoveName &&
    !action.blockedBySubstituteMoveName &&
    // 대타를 맞힌 데미지 기술은 본체에 닿지 않아 끌어내지 못한다(Showdown spreadMoveHit HIT_SUBSTITUTE → targets[i] = null, 8.3 D3-fix-93·E10-16).
    // 단 부자유친·연속기가 대타를 깬 뒤 본체 타가 이어졌으면 그 타가 끌어낸다(8.3 D3-fix-115).
    (!action.hitSubstitute || !!action.bodyHitAfterSubstitute) &&
    !action.hitNegatedByAbilityName &&
    !action.abilityAbsorbAbilityName &&
    !action.goodAsGoldBlockedByAbilityName && // 황금몸은 울부짖기·날려버리기도 막는다(Showdown `-immune`, 8.3 D3-fix-47 시험 15)
    !action.soundproofBlockedByAbilityName &&
    // 반사된 소리 기술(울부짖기)은 원래 사용자의 방음이 막는다(Showdown 방음 `onTryHit`의 target = 사용자, fix-44 Q1).
    !(bounced && (mv.classification ?? []).includes("소리") && abilityOfFighter(state[targetKey])?.blocksSound) &&
    !isFainted(state[targetKey]) &&
    hasLivingReserve(sideOf(state, targetKey)) &&
    !isForcedSwitchBlocked(state[targetKey], abilityOfFighter(state[sourceKey]))
  ) {
    forceRandomSwitch(ctx.state, ctx.random, ctx.switches, targetKey);
    // 아직 안 움직였다면 이번 턴 행동을 못 하게 막는다(끌려나온 포켓몬). 우선도 -6이라 대개
    // 상대는 이미 움직인 뒤라 이 플래그는 무해하게 무시된다.
    ctx.didSwitch[targetKey] = true;
    oppForcedOut = !bounced; // 반사되면 방어측(매직미러)은 그대로라 위기회피·탈출버튼 가드(oppForcedOut)에 걸리지 않는다
  }
  return oppForcedOut;
}

/** 위기회피(8.3 A7): 방어측이 물러나야 하는지 판정한다. 유턴 사용자를 취소하지 않는다(Showdown champions) — 호출부가 대기열에 함께 올린다 */
function emergencyExitChoice(ctx: RunTurnContext, key: FighterKey, action: ActionLogEntry, oppForcedOut: boolean): PendingChoice | undefined {
  const { state } = ctx;
  const oppKey = opponentKey(key);
  // 위기회피(Emergency Exit): 이번 공격으로 방어측 HP가 절반 이하로 떨어졌고 방어측에 살아있는
  // 예비가 있으면 — 도망봉인·뿌리박기여도(Showdown은 canSwitch만 본다, 8.3 A4-b) 유턴류와 같은 pause 흐름으로 방어측을 물러나게
  // 한다. 우격다짐이 추가효과를 위력으로 바꾼 행동이어도 발동한다(포챔스 `EmergencyExit`는 우격다짐이 억제하지 않는다 — fix-43·E8-09. 유저가 나올 포켓몬을 고른다). 드래곤테일 등으로 이번 피격에 이미 교체됐으면(oppForcedOut) 스킵.
  // didSwitch[oppKey]는 턴 시작 자발 교체로도 서므로(그 턴 행동 생략용) 이 가드엔 쓰면 안 된다.
  if (
    action.triggersDefenderEmergencyExit &&
    !isFainted(state[oppKey]) &&
    !oppForcedOut &&
    hasLivingReserve(sideOf(state, oppKey))
  ) {
    ctx.didSwitch[oppKey] = true;
    return { side: oppKey, passBaton: false, emergencyExit: true };
  }
  return undefined;
}


/**
 * 탈출버튼(8.3 A7): 방어측 도구가 발동하는지 판정한다. Showdown 순서는 탈출버튼 → 레드카드 → 위기회피라 위기회피보다 먼저 부르고,
 * 발동하면 위기회피는 평가하지 않는다. 유턴 사용자의 교체는 취소하지 않는다.
 */
function ejectButtonChoice(ctx: RunTurnContext, key: FighterKey, action: ActionLogEntry, oppForcedOut: boolean): PendingChoice | undefined {
  const { state } = ctx;
  const oppKey = opponentKey(key);
  // 탈출버튼(Item.exitsFieldOnHit): 데미지를 받은 방어측(홀더)이 이 도구를 지녔으면 HP 문턱
  // 없이(위기회피와 달리) 곧바로 물러난다 — 유턴류·위기회피와 같은 pause 흐름. 이미 다른
  // 강제 교체가 확정됐으면(드래곤테일·위기회피) oppForcedOut으로 걸러진다.
  {
    const holder = state[oppKey];
    const holderAbility = holder.effectiveAbilityId ? getAbility(holder.effectiveAbilityId) : undefined;
    const holderItem = holderAbility?.disablesOwnItemEffects || itemsSuppressedByRoom(state)
      ? undefined
      : holder.currentItemId
        ? getItem(holder.currentItemId)
        : undefined;
    if (
      holderItem?.exitsFieldOnHit &&
      hitReachedBody(action) && // 8.3 A4-b: 데미지량이 아니라 "맞았는가"(탈 적중 포함), 뿌리박기·그림자밟기에도 발동(Showdown)
      !isFainted(holder) &&
      !oppForcedOut &&
      hasLivingReserve(sideOf(state, oppKey))
    ) {
      ctx.didSwitch[oppKey] = true;
      consumeItem(holder);
      return { side: oppKey, passBaton: false, ejectItemName: holderItem.name };
    }
  }
  return undefined;
}

/**
 * 앙코르(8.3 D3-fix-5, Showdown champions `encore.condition.onStart`): 앙코르가 걸린 그 행동에서, 상대가 이번 턴에 이미 고른 기술이 아직 실행 전이면 앙코르 기술로 바꾼다.
 * 상대가 이미 행동했거나(`order` 순서), 교체를 골랐거나, 충전 2턴째·난동·반동처럼 잠긴 행동이면 바꾸지 않는다(`queue.willMove`가 못 잡는 경우와 결과가 같다 — 반동은 Showdown도 교체하지만
 * `mustrecharge`가 행동을 막는다). 멘탈허브는 걸리는 순간 앙코르를 치료·소모해 `setEncoreMoveName`이 비므로 자연히 빠지고, 매직미러로 반사돼 사용자에게 걸린 경우는 상대에게 앙코르가 없어 빠진다.
 * 행동 순서는 원래 선택 기준을 유지한다(남은 행동이 하나라 Showdown `changeAction`의 재정렬과 결과가 같다). PP는 `resolveAction`이 `c.move` 기준으로 깎아 앙코르 기술에서 소모된다.
 * ponytail: 앙코르 기술의 PP가 0이면 바꾸지 않는다 — Showdown은 PP 0이면 앙코르 자체가 실패하는데 엔진의 `encoreSetFailed`는 그 조건이 없어(백로그 E-영역), 0 PP 기술을 공짜로 실행하지 않으려는 안전 가드다.
 * `ctx.actionIdx`는 `nextActor`가 이미 증가시킨 값이라 현재 행동자는 `order.indexOf(opp) < actionIdx`에 걸리지 않는다.
 */
function overrideEncoredPending(ctx: RunTurnContext, key: FighterKey, action: ActionLogEntry): void {
  if (!action.setEncoreMoveName) return;
  const opp = opponentKey(key);
  const encoredId = ctx.state[opp].volatile.active.encore?.moveId;
  if (!encoredId || ctx.didSwitch[opp] || isFainted(ctx.state[opp])) return;
  if (ctx.order.indexOf(opp) < ctx.actionIdx) return;
  if (ctx.moves[opp].id === encoredId || forcedLockedAction(ctx.state[opp])) return;
  const move = getMove(encoredId);
  if (!move) return;
  ctx.moves[opp] = move;
  ctx.state[opp].encoreForcedMoveId = encoredId;
}

/**
 * 한 편이 이번 턴에 하는 행동을 스피드 순서대로 처리하는 루프. 유턴·볼트체인지·배턴터치가
 * 명중해서 효과를 줬고 사용측에 교대 슬롯이 있으면, 그 자리에서 멈추고 RunTurnPaused를 돌려준다
 * (호출부가 교체 슬롯을 고른 뒤 resumeTurn으로 이어간다 — 그래야 상대 행동·턴 종료 처리가 새로
 * 나온 포켓몬 기준으로 이뤄진다). 그 외에는 루프를 끝까지 돌리고 finishTurn을 호출한다.
 */
function runActionPhase(ctx: RunTurnContext): RunTurnOutcome | RunTurnPaused {
  const { state, order, moves, random, actions } = ctx;

  // 지휘로 끼운 행동이 있으면 order의 다음 차례보다 먼저 꺼낸다(8.3 D3-fix-117, Showdown queue.prioritizeAction). order는 TurnResult.order로 나가므로 건드리지 않는다
  const nextActor = (): { key: FighterKey; move: Move; instructed: boolean } | undefined => {
    const n = ctx.instructedNext;
    if (n) {
      ctx.instructedNext = undefined;
      return { ...n, instructed: true };
    }
    if (ctx.actionIdx >= order.length) return undefined;
    const key = order[ctx.actionIdx++];
    return { key, move: moves[key], instructed: false };
  };
  for (let next = nextActor(); next; next = nextActor()) {
    const key = next.key;
    if (ctx.didSwitch[key]) continue; // 이번 턴 교체한 쪽은 행동하지 않는다(교체가 곧 그 턴 행동)
    if (isFainted(state[key])) continue; // 이미 쓰러진 쪽은 행동 못 함
    // 상대가 이미 쓰러져 있어도(이번 턴 반동·교체 직후 설치물 등) 계속 진행한다 — 자기 대상·필드 기술(칼춤·스텔스록 등)은 실행되고,
    // 쓰러진 상대를 노리는 기술은 resolveAction이 "실패"로 처리한다. 대체는 턴 끝(Showdown gen 9 checkFainted, 8.3 D3-fix-55).
    // 포커스렌즈 판정용 — 이번 턴 order 기준으로 상대보다 늦게 움직이는 쪽인지
    // 끼운 행동은 지휘를 쓴 쪽이 이미 움직인 뒤라 늘 나중(Showdown queue.willMove). 방어류만 남은 행동 여부(actionsRemain)를 따로 본다(D5)
    const movesSecond = next.instructed ? { actionsRemain: ctx.actionIdx < order.length } : order[1] === key;
    const action = resolveAction(state, key, next.move, random, movesSecond, moves[opponentKey(key)]);
    if (next.instructed) action.instructed = true;
    if (action.instructedMoveId) ctx.instructedNext = { key: opponentKey(key), move: getMove(action.instructedMoveId)! };
    actions.push(action);
    // 8.6 A2: 메트로놈 연속 기록 — 행동 직후에 적는다(finishTurn은 위장 중인 조로아크의 행동을 못 찾는다)
    state[key].streakBroken = action.blockedReason !== undefined || action.blockedByProtectMoveName !== undefined || actionFailed(action);
    overrideEncoredPending(ctx, key, action);
    // 난동(ver.1.9): 시작·이어가기·끝나면 혼란 / 소란이면 잠든 포켓몬 깨움
    updateRampage(state, key, action, random);
    refreshUproar(state, action);
    // 흉내허브 체크포인트(행동 끝) — 레드카드·교체 판정보다 앞이다. 약점보험이 쌓은 문구도 여기서 이 행동에 붙인다
    const itemLines: string[] = [];
    settleMirrorHerb(state, itemLines);
    if (itemLines.length) action.itemTriggerLines = itemLines;

    // 방어측 효과 판정 → 교체 선택 대기열(8.3 A7). 판정 순서는 Showdown: 탈출버튼 → 레드카드 → 위기회피. 탈출버튼과 레드카드는 한 도구라 겹치지 않아
    // 레드카드 → 드래곤테일류 → 탈출버튼 순으로 두어도 같다(탈출버튼은 드래곤테일로 이미 끌려 나갔으면 건너뛰는 기존 가드를 유지한다).
    applyRedCard(ctx, key, action);
    const oppForcedOut = forceTargetSwitch(ctx, key, action);
    const defenderExit = ejectButtonChoice(ctx, key, action, oppForcedOut) ?? emergencyExitChoice(ctx, key, action, oppForcedOut);
    const selfPivot = selfPivotChoice(ctx, key, action);
    // 자기 교체로 물러나는 쪽의 남은 행동은 버린다(Showdown runAction: !pokemon.isActive). 지휘로 다시 쓴 유턴처럼 아직 자기 차례가 남았을 때 필요하다(8.3 D3-fix-117 N1)
    if (selfPivot) ctx.didSwitch[selfPivot.side] = true;
    const choices = [selfPivot, defenderExit].filter((c): c is PendingChoice => !!c);
    if (choices.length) {
      ctx.pivotQueue = choices.slice(1);
      ctx.choicesMade = [];
      return pauseForChoice(ctx, choices[0]);
    }

    // 발버둥 반동이나 자폭류로 "상대를 쓰러뜨리면서 자신도 같이 쓰러지는" 행동 하나 안에서는
    // resolveAction이 항상 상대 데미지를 먼저 적용한 뒤에 반동/자멸을 적용하도록 순서를 지킨다
    // (위 코드 참고) — 즉 상대가 이 행동으로 먼저 쓰러진 뒤에 자신이 쓰러진 것이라 인과가 있다.
    // 예비 슬롯이 남았으면 배틀을 끝내지 않고 강제 교체로 넘겨야 하므로(§7-1), 여기선 행동
    // 루프만 끊고 승패 판정은 hasLivingReserve를 계산한 뒤 아래에서 처리한다.
    if (action.fainted && action.selfFainted) {
      ctx.selfDestructComboKey = key;
      break;
    }
    // 8.3 D3-fix-33: 한쪽이 전멸하면 배틀이 그 자리에서 끝나 남은 행동을 하지 않는다(Showdown resolveFaints → checkWin). 예비가 있으면 계속한다.
    if (isSideWiped(state, "a") || isSideWiped(state, "b")) break;
  }
  return finishTurn(ctx);
}

/** 선택 한 건을 실제 교체로 옮긴다 — 유효하지 않은 슬롯이면 아무것도 안 하고 undefined. 만든 교체 기록을 돌려준다(deferEntry면 등장 효과가 나중에 그 기록의 entryMessages·hazardTriggers를 채운다) */
function performChoice(ctx: RunTurnContext, pivot: PendingChoice, toIndex: number, deferEntry: boolean): SwitchLogEntry | undefined {
  const side = sideOf(ctx.state, pivot.side);
  if (!(toIndex >= 0 && toIndex < side.party.length && toIndex !== side.activeIndex && !isFainted(side.party[toIndex]))) return undefined;
  const fromIndex = side.activeIndex;
  const outgoing = side.party[fromIndex];
  const entryMessages: string[] = [];
  const hazards = performSwitch(ctx.state, pivot.side, toIndex, entryMessages, {
    passBaton: pivot.passBaton,
    passSubstituteOnly: pivot.passSubstitute,
    deferEntry,
  });
  const inFighter = side.party[toIndex];
  const entry: SwitchLogEntry = {
    side: pivot.side,
    fromIndex,
    toIndex,
    outPokemonId: outgoing.slot.pokemonId,
    inPokemonId: inFighter.illusionAs ?? inFighter.slot.pokemonId, // §6-1
    entryMessages, // 같은 배열 참조 — 동시 교체 2단계의 runEntryEffects가 여기에 push한다(복사하면 문구가 사라진다)
    ...hazardField(hazards),
    afterMove: true,
    shedTail: pivot.passSubstitute || undefined,
    returnsToTrainer: pivot.returnsToTrainer || undefined,
    defenderExit: pivot.emergencyExit || pivot.ejectItemName ? true : undefined,
  };
  ctx.switches.push(entry);
  return entry;
}

/** 두 편의 교체 순서 — 스피드가 빠른 쪽이 먼저, 트릭룸이면 뒤집힘, 완전 동속은 난수(Showdown 실측, 8.3 A7). 기술 우선도·선공 도구는 쓰지 않는다 */
function fasterFirst(ctx: RunTurnContext, keys: FighterKey[]): FighterKey[] {
  return orderBySpeed(ctx.state, ctx.random, keys);
}

/** 받은 선택들을 실행한다. 하나뿐이면 기존 그대로 바로 처리하고, 둘이면(8.3 A7 동시 교체) 교체를 먼저 끝낸 뒤 들어온 포켓몬의 스피드순으로 등장 효과를 처리한다 */
function executeChoices(ctx: RunTurnContext): void {
  const made = ctx.choicesMade;
  ctx.choicesMade = [];
  if (made.length === 1) {
    performChoice(ctx, made[0].pivot, made[0].toIndex, false);
    return;
  }
  // ① 교체 실행 — 나가는 포켓몬의 스피드순
  const outOrder = fasterFirst(ctx, made.map((m) => m.pivot.side));
  const entries = new Map<FighterKey, SwitchLogEntry>();
  for (const key of outOrder) {
    const m = made.find((c) => c.pivot.side === key)!;
    const entry = performChoice(ctx, m.pivot, m.toIndex, true);
    if (entry) entries.set(key, entry);
  }
  // ② 등장 효과 — 양쪽 교체가 끝난 뒤 들어온 포켓몬의 스피드순(나가는 순서와 별개)
  let lastEntry: SwitchLogEntry | undefined;
  for (const key of fasterFirst(ctx, [...entries.keys()])) {
    const entry = entries.get(key)!;
    Object.assign(entry, hazardField(runEntryEffects(ctx.state, key, entry.entryMessages, { endsBundle: false })));
    lastEntry = entry;
  }
  // 하양허브는 묶음이 모두 끝난 뒤 한 번(8.3 D3-fix-49 E8-36, Showdown `runSwitch`가 큐의 연속 등장을 한 이벤트로 묶는다)
  if (lastEntry) finishEntryBundle(ctx.state, lastEntry.entryMessages);
}

/**
 * 교체 선택이 끝난 뒤 이어서 호출한다(§7-2). 선택을 쌓고, 기다리는 선택이 더 있으면 아직 실행하지 않은 채 다음 선택으로 다시 멈춘다(8.3 A7).
 * 모두 모이면 교체를 실행하고(포켓몬 등장 파이프라인 포함), 아직 안 움직인 상대가 있으면 그 상대는 새로 나온 포켓몬을 상대하게
 * runActionPhase를 이어 돌린다. toIndex가 유효한 슬롯이 아니면 교체 없이 이어간다.
 */
export function resumeTurn(ctx: RunTurnContext, toIndex: number): RunTurnOutcome | RunTurnPaused {
  const pivot = ctx.pendingPivot;
  ctx.pendingPivot = undefined;
  if (pivot) {
    ctx.choicesMade.push({ pivot, toIndex });
    const next = ctx.pivotQueue.shift();
    if (next) return pauseForChoice(ctx, next);
    executeChoices(ctx);
  }
  return runActionPhase(ctx);
}

/**
 * finishTurn의 편(key) 1개 턴 종료 처리 1항목이 공유하는 컨텍스트(ver.1.5 §6).
 * fighterAbility/fighterItem/fighterBerriesBlocked는 매 편(key) 반복마다 한 번만 계산해서
 * 아래 apply* 함수들에 그대로 넘긴다 — 원래 finishTurn 안에서도 반복당 한 번씩만 계산되던 값이라
 * 함수로 쪼개도 계산 횟수·순서는 그대로다.
 */
