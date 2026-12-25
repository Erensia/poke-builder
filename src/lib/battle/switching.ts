import { effectiveHeldItem, itemsSuppressedByRoom } from "./turnOrderInputs";
import { isGrounded } from "./grounding";
import { type EntryHazardTrigger, type FighterKey, type HazardKind, type SwitchLogEntry } from "@/types/battle";
import { isUncopyableAbility } from "./abilityChange";
import type { Ability } from "@/types/ability";
import { BATTLE_STAT_KEYS, NEUTRAL_ACCURACY_STAGES, NEUTRAL_CRIT_STAGE, NEUTRAL_STAGES, type BattleStatKey } from "@/types/battleStats";
import { NO_STATUS_CONDITION, type StatusCondition, type VolatileCondition, type VolatileConditionState } from "@/types/status";
import { getAbility, getItem, getPokemon } from "@/lib/data";
import { eulReul, eunNeun, iGa, roEuro } from "@/lib/josa";
import { STAT_LABELS } from "@/lib/statLabels";
import { megaFormFullName } from "@/lib/pokemonForm";
import { computeRealStats } from "@/lib/statCalculator";
import { applyStageDelta, dropGains, gainsOf } from "@/lib/statStages";
import { accGainsOf, dropAccGains } from "@/lib/accuracyCrit";
import { dropReactionText } from "@/lib/battleLogText";
import { shouldTriggerWhiteHerb } from "@/lib/itemEffects";
import { inflictStatus, isImmuneToStatus } from "@/lib/statusConditions";
import { hasVolatile } from "@/lib/volatileConditions";
import { calcSpikesDamage, calcStealthRockDamage } from "./entryCost";
import { FIELD_DURATION, FIELD_ENTRY_ANNOUNCEMENT, isStatusBlockedByField } from "@/lib/fieldEffects";
import { applyEntrySelfBoost, clearNegativeStages, applySyrupOnEntry, WEATHER_DURATION, setEffectiveAbility, abilityOf, activeWeather, applyForecastForm, applyMimicryForm, refreshMimicryTypes, applyTransform, revertTransform, transformBlocked, balloonEntryAnnouncement, cloneSide, consumeItem, abilityStageDelta, hazardEntryOrder, isFainted, opponentKey, sideOf, blocksStatDrop, statusImmunitiesOf, weatherRockBonusOfItem, type BattleFighterState, type BattleSide, type BattleState, applyOwnStatDropReaction, countLoweredStats } from "./state";

export function isTrappedFromSwitching(fighter: BattleFighterState, state?: BattleState): boolean {
  if (isFainted(fighter)) return false;
  if (fighter.types.includes("고스트")) return false;
  // 도주(8.3 D3-fix-38): 모든 교체 불가를 무시한다(Showdown은 우선도 −10으로 마지막에 trapped를 푼다)
  if (abilityOf(fighter)?.ignoresSwitchTrapping) return false;
  // 아름다운허물(트랙 M6): 교체 봉쇄를 무시한다(매직룸·서투름이면 효과 없음)
  if (effectiveHeldItem(fighter, state)?.escapesTrapping) return false;
  // 페어리록(트랙 M6): 걸린 다음 턴은 모두 교체 불가
  if ((state?.fairyLockTurnsRemaining ?? 0) > 0 && state!.fairyLockTurnsRemaining! < 2) return true;
  // 그림자밟기(ver.1.9 A5): 맞은편 활성 포켓몬이 이 특성이면 교체 불가
  if (state) {
    const opposing = state.a === fighter || state.a.slot === fighter.slot ? state.b : state.b === fighter || state.b.slot === fighter.slot ? state.a : undefined;
    if (opposing && trappedByOpposingAbility(fighter, opposing)) return true;
  }
  return (
    hasVolatile(fighter.volatile, "bound") ||
    hasVolatile(fighter.volatile, "octolock") ||
    hasVolatile(fighter.volatile, "jawLock") ||
    hasVolatile(fighter.volatile, "meanLook") ||
    hasVolatile(fighter.volatile, "noRetreat") ||
    hasVolatile(fighter.volatile, "ingrain") // 뿌리박기: Showdown ingrain.onTrapPokemon(8.3 D3-fix-66). 고스트·도주·아름다운허물은 앞에서 예외
  );
}

/**
 * 그림자밟기(ver.1.9 A5): opposing이 이 특성이면 fighter는 교체할 수 없다 — 고스트·아름다운허물·같은 특성이면 예외. 파티 대면표(AI)는 맞은편을 직접 넘겨 쓴다.
 */
export function trappedByOpposingAbility(fighter: BattleFighterState, opposing: BattleFighterState): boolean {
  if (isFainted(opposing) || fighter.types.includes("고스트") || abilityOf(fighter)?.trapsOpponent || abilityOf(fighter)?.ignoresSwitchTrapping) return false;
  if (effectiveHeldItem(fighter)?.escapesTrapping) return false;
  return !!abilityOf(opposing)?.trapsOpponent;
}

const fighterName = (f: BattleFighterState): string => getPokemon(f.illusionAs ?? f.slot.pokemonId)?.name ?? "포켓몬";

/**
 * 상대발 랭크 하락 한 건의 공통 규칙(8.3 D3-fix-36, 위협·끈적끈적네트가 쓴다 — Showdown `boost()`).
 * 순서: 미러아머 반사(원천에게 같은 하락을 되돌림) → 하락 방지(`statDropBlockStatsOf`, 위협은 "atk"·네트는 "spe" 스탯만) →
 * 일반 하락(심술꾸러기 `abilityStageDelta`) → 실제로 내려갔을 때만 오기·승기 반응. 막히거나 반사되면 반응도 없다.
 * 기술 경로(`mirroredEffects.ts` blockAndReflectStatDrops)와 같은 순서·같은 문구를 쓴다(통합은 E8 후보).
 * `announce`는 막힘·반사·이미 -6일 때 결과 줄 앞에 내는 발동 줄이고, `droppedText`는 정상 하락 때 낼 한 줄(없으면 기본 문구)이다.
 * 돌려주는 값: "dropped"(내려감) · "capped"(이미 -6 등으로 변화 없음) · "rose"(심술꾸러기로 오름) · "blocked" · "reflected".
 */
export function applyOpponentStatDrop(
  target: BattleFighterState,
  source: BattleFighterState | undefined,
  stat: BattleStatKey,
  drop: number,
  log: string[],
  texts: { announce?: string; droppedText?: string } = {},
): "dropped" | "capped" | "rose" | "blocked" | "reflected" {
  const { announce, droppedText } = texts;
  const targetName = fighterName(target);
  const ability = abilityOf(target);
  const label = STAT_LABELS[stat];
  // 미러아머: 하락을 되돌린다(하락 방지 목록과 별개 필드 — statDropBlockStatsOf는 미러아머를 막는 특성으로 돌려주지 않는다)
  if (ability?.reflectsOpponentStatDrops && source && !isFainted(source) && target.stages[stat] > -6) {
    if (announce) log.push(announce);
    log.push(`${targetName}의 ${ability.name}! 능력을 떨어뜨리는 효과를 되받아쳤다!`);
    const sourceAbility = abilityOf(source);
    if (blocksStatDrop(source, sourceAbility, stat)) {
      log.push(`${fighterName(source)}의 ${sourceAbility!.name}! ${label}${iGa(label)} 떨어지지 않는다!`);
      return "reflected";
    }
    const sourceBefore = source.stages;
    source.stages = applyStageDelta(source.stages, stat, abilityStageDelta(source, -drop));
    if (source.stages[stat] < sourceBefore[stat]) {
      log.push(`${fighterName(source)}의 ${label}${iGa(label)} 떨어졌다!`);
      reactToOwnStatDrop(source, sourceBefore, log);
    }
    return "reflected";
  }
  if (blocksStatDrop(target, ability, stat)) {
    if (announce) log.push(announce);
    log.push(`${targetName}의 ${ability!.name}! ${label}${iGa(label)} 떨어지지 않는다!`);
    return "blocked";
  }
  const before = target.stages;
  target.stages = applyStageDelta(target.stages, stat, abilityStageDelta(target, -drop));
  if (target.stages[stat] === before[stat]) {
    if (announce) log.push(announce);
    log.push(`${targetName}의 ${label}${eunNeun(label)} 더 떨어지지 않는다!`);
    return "capped";
  }
  if (target.stages[stat] > before[stat]) {
    log.push(`${targetName}의 ${label}${iGa(label)} 올라갔다!`);
    return "rose";
  }
  log.push(droppedText ?? `${targetName}의 ${label}${iGa(label)} 떨어졌다!`);
  reactToOwnStatDrop(target, before, log);
  return "dropped";
}

/** 오기·승기(boostsStatOnOwnStatDrop): 상대가 낸 하락이 실제로 있었으면(변화 없음 제외) 능력치마다 지정 랭크가 오른다 — 기술 경로(mirroredEffects)와 같은 공용 규칙(state.ts applyOwnStatDropReaction) */
function reactToOwnStatDrop(fighter: BattleFighterState, before: BattleFighterState["stages"], log: string[]): void {
  const ability = abilityOf(fighter);
  const boost = ability?.boostsStatOnOwnStatDrop;
  if (!boost) return;
  // 공용 규칙(state.ts): 내려간 능력치 수만큼, 기절한 보유자 제외(8.3 D3-fix-52). 위협·끈적끈적네트·반사는 한 번에 한 능력치라 보통 1건이다.
  // 문구는 특성 이름 없는 일반 상승 문구, 발동 횟수만큼·상한이면 "더 이상 올라가지 않는다!"(8.3 D3-fix-57 R2·R3)
  for (const delta of applyOwnStatDropReaction(fighter, ability, countLoweredStats(before, fighter.stages))) {
    log.push(dropReactionText(fighterName(fighter), boost.stat, delta));
  }
}

/**
 * 위협(lowersOpponentStatOnEntry)을 opponent에게 적용하되, opponent의 특성 반응까지 처리한다.
 *  - 정신력류(immuneToIntimidate): 위협을 받지 않는다.
 *  - 파수견(guardsAgainstIntimidate): 하락을 무시하고 공격이 1랭크 오른다.
 *  - 미러아머·클리어바디류·오기·승기: 상대발 하락 공통 규칙(applyOpponentStatDrop) — 위협의 stat("atk")만 막는다(8.3 D3-fix-36).
 *  - 주눅(raisesStatWhenIntimidated): 하락이 들어간(막히거나 반사되지 않은) 위협에 스피드도 1랭크 오른다.
 * 로그 문구를 log 배열에 push한다(등장 안내 텍스트 전용 흐름이라 문구는 고정형).
 */
export function applyIntimidateWithReaction(
  opponent: BattleFighterState,
  intimidater: BattleFighterState,
  intimidateAbility: Ability,
  log: string[],
  itemsOff = false,
): void {
  // 주눅구슬(Showdown adrenalineorb.onAfterBoost): 위협이 막히거나 되받아쳐져도 발동한다. 안 되는 때 = 대타(위협 자체가 -immune) /
  // 공격이 랭크 한계라 변화량이 0(상한 처리가 막는 특성보다 먼저 — getCappedBoost → TryBoost) / 스피드가 이미 +6. 기존 반응(정신력·파수견 등의 조기 return)은 건드리지 않고 그 뒤에 처리한다.
  const stat0 = intimidateAbility.lowersOpponentStatOnEntry!;
  const room = abilityStageDelta(opponent, stat0.delta) < 0 ? opponent.stages[stat0.stat] > -6 : opponent.stages[stat0.stat] < 6;
  const orb = !itemsOff && !abilityOf(opponent)?.disablesOwnItemEffects && opponent.currentItemId ? getItem(opponent.currentItemId) : undefined;
  const orbReady = opponent.substituteHp === undefined && room && !!orb?.boostsWhenIntimidatedOnce;
  intimidateReaction(opponent, intimidater, intimidateAbility, log);
  const b = orb?.boostsWhenIntimidatedOnce;
  if (!orbReady || !b || opponent.stages[b.stat] === 6) return;
  consumeItem(opponent);
  const before = opponent.stages[b.stat];
  opponent.stages = applyStageDelta(opponent.stages, b.stat, abilityStageDelta(opponent, b.delta));
  const label = STAT_LABELS[b.stat];
  log.push(`${fighterName(opponent)}의 ${orb!.name}! ${label}${iGa(label)} ${opponent.stages[b.stat] > before ? "올라갔다" : "떨어졌다"}!`);
}

function intimidateReaction(opponent: BattleFighterState, intimidater: BattleFighterState, intimidateAbility: Ability, log: string[]): void {
  const intimidate = intimidateAbility.lowersOpponentStatOnEntry!;
  const intimidaterName = fighterName(intimidater);
  const intimidateAbilityName = intimidateAbility.name;
  const opponentName = fighterName(opponent);
  const oppAbility = opponent.effectiveAbilityId ? getAbility(opponent.effectiveAbilityId) : undefined;
  // 대타(8.3 D3-fix-49 E8-30): 대타를 세운 상대에게는 위협이 통하지 않는다 — 반응 특성(오기·승기·주눅·파수견)·미러아머·하양허브도 모두 미발동(Showdown `-immune`)
  if (opponent.substituteHp !== undefined) {
    log.push(`${intimidaterName}의 ${intimidateAbilityName}! 하지만 ${opponentName}에게는 효과가 없었다!`);
    return;
  }
  // 정신력·마이페이스·둔감·배짱(트랙 M3): 위협을 아예 받지 않는다
  if (oppAbility?.immuneToIntimidate) {
    log.push(`${intimidaterName}의 ${intimidateAbilityName}! 그러나 ${opponentName}의 ${oppAbility.name} 때문에 효과가 없었다!`);
    return;
  }
  if (oppAbility?.guardsAgainstIntimidate) {
    const before = opponent.stages[intimidate.stat];
    opponent.stages = applyStageDelta(opponent.stages, intimidate.stat, abilityStageDelta(opponent, 1));
    if (opponent.stages[intimidate.stat] !== before) {
      log.push(`${opponentName}의 ${oppAbility.name}! 위협에 아랑곳 않고 공격이 올라갔다!`);
    }
    return;
  }
  const result = applyOpponentStatDrop(opponent, intimidater, intimidate.stat, -intimidate.delta, log, {
    announce: `${intimidaterName}의 ${intimidateAbilityName}!`,
    droppedText: `${intimidaterName}의 ${intimidateAbilityName}! 상대의 공격이 떨어졌다!`,
  });
  // 주눅은 스피드만 올리므로 문구를 고정한다. 막히거나 반사된 위협에는 반응하지 않는다.
  // 공격이 이미 -6(capped)이면 주눅도 안 올린다 — Showdown rattled.onAfterBoost는 boost.atk가 있을 때만(8.5 N4 별건)
  if (result !== "blocked" && result !== "reflected" && result !== "capped" && oppAbility?.raisesStatWhenIntimidated) {
    const { stat, delta } = oppAbility.raisesStatWhenIntimidated;
    const b2 = opponent.stages[stat];
    opponent.stages = applyStageDelta(opponent.stages, stat, abilityStageDelta(opponent, delta));
    if (opponent.stages[stat] !== b2) {
      log.push(`${opponentName}의 ${oppAbility.name}! 겁을 먹어 스피드가 올라갔다!`);
    }
  }
}

/**
 * 시드류(일렉트릭시드·그래스시드→방어 +1 / 사이코시드·미스트시드→특방 +1, Item.terrainSeedBoost):
 * 지닌 포켓몬이 필드에 있는 동안 그 필드가 활성화되면(이미 나와 있는데 필드가 깔리거나, 필드가
 * 이미 있는데 등장) 1회 발동하고 소모된다. 양쪽 다 확인 — 필드는 장 전체 효과라 어느 쪽이
 * 깔아도 상대 시드도 반응한다. 호출부가 반환된 문구를 알맞은 로그(등장 안내·ActionLogEntry)에 얹는다.
 */
export function triggerTerrainSeeds(state: BattleState): string[] {
  const lines: string[] = [];
  if (!state.field) return lines;
  for (const key of ["a", "b"] as const) {
    const fighter = state[key];
    if (isFainted(fighter) || fighter.itemConsumed) continue;
    const ability = fighter.effectiveAbilityId ? getAbility(fighter.effectiveAbilityId) : undefined;
    const item = ability?.disablesOwnItemEffects || itemsSuppressedByRoom(state)
      ? undefined
      : fighter.currentItemId
        ? getItem(fighter.currentItemId)
        : undefined;
    const seed = item?.terrainSeedBoost;
    if (!seed || seed.field !== state.field) continue;
    fighter.stages = applyStageDelta(fighter.stages, seed.stat, abilityStageDelta(fighter, 1));
    const unburdenBefore = fighter.unburdenActive === true;
    consumeItem(fighter);
    const name = getPokemon(fighter.slot.pokemonId)?.name ?? "포켓몬";
    const statText = seed.stat === "def" ? "방어가" : "특수방어가";
    lines.push(`${name}의 ${item!.name}! ${statText} 올랐다!`);
    // 곡예: 플래그는 consumeItem이 켠다(8.3 D3-fix-9). 이 시드 소모는 "하나의 행동" 범위 밖(배틀 시작/교체 등장/메가진화 시 등장 특성 처리 중)이라
    // resolveAction의 전후비교가 못 잡으므로(ver.1.7 §1-2) 문구만 여기서 낸다.
    if (ability?.doublesSpeedOnItemLoss && !unburdenBefore) {
      lines.push(`${name}의 ${ability.name}! 스피드가 2배로 올랐다!`);
    }
  }
  return lines;
}

/**
 * 일루전(§6-1): 활성 조로아크가 위장할 대상 종 id. 파티 순서(switchOrder)의 뒤에서부터 스캔해
 * "자신 아님 + 안 쓰러짐"인 첫 슬롯의 종을 쓴다(본가: 마지막 포켓몬 모습). 없으면 undefined(위장 안 함).
 */
export function computeIllusionTarget(side: BattleSide): string | undefined {
  const order = side.switchOrder ?? side.party.map((_, i) => i);
  for (let n = order.length - 1; n >= 0; n--) {
    const i = order[n];
    if (i === side.activeIndex || isFainted(side.party[i])) continue;
    return side.party[i].slot.pokemonId;
  }
  return undefined;
}

/**
 * 교체로 나온 포켓몬이 상대 진영 설치물을 밟을 때의 처리(Phase 8 §6). performSwitch가 부르는 runEntryEffects의 ② 단계.
 * 설치물은 **설치한 순서대로** 하나씩 발동한다(8.3 D3-fix-41, Showdown `effectOrder` — `hazardEntryOrder`: 기록된 순서 뒤에 기록 없는 것은 스텔스록 → 압정 → 독압정 → 네트),
 * 핸들러 하나가 끝날 때마다 포켓몬이 기절했으면 뒤 설치물은 처리하지 않는다(Showdown `fieldEvent`가 기절한 보유자를 건너뜀).
 *  - 스텔스록: 접지 무관, 바위 상성 배율(매직가드가 막음)
 *  - 압정뿌리기: 접지 대상만, 층별 데미지(매직가드가 막음)
 *  - 독압정: 접지 대상만 — 독타입이면 흡수해 제거, 아니면 독·맹독 중독(강철·세이프가드·필드 차단 등은 막음)
 *  - 끈적끈적네트: 접지 대상만 — 발동 줄 + 스피드 하락(하락 방지·미러아머·오기 등은 applyOpponentStatDrop)
 * 문구를 push하는 자리마다 같은 이름의 이벤트도 기록해 돌려준다(8.3 B2) — 화면 연출이 문구 대신 이 목록을 읽는다. 문구가 나온 때와 1:1이고 순서도 같다.
 */
function applyEntryHazardsOnSwitchIn(state: BattleState, key: FighterKey, log: string[]): EntryHazardTrigger[] {
  const hits: EntryHazardTrigger[] = [];
  const self = state[key];
  if (isFainted(self)) return hits;
  const hz = sideOf(state, key).hazards;
  const selfName = getPokemon(self.slot.pokemonId)?.name ?? "포켓몬";
  const selfAbility = abilityOf(self);
  // 트랙 M4: 중력·전자부유·풍선·떨어뜨리기까지 반영한 접지 판정. 독압정·압정·네트는 접지가 아니면 아무 일도 없다(8.3 D3-fix-35)
  const selfGrounded = isGrounded(state, self, selfAbility);

  const handlers: Record<HazardKind, () => void> = {
    stealthRock: () => {
      const damage = calcStealthRockDamage(self.maxHp, self.types, selfAbility, hz);
      if (damage <= 0) return;
      self.currentHp = Math.max(0, self.currentHp - damage);
      log.push(`뾰족한 바위가 ${selfName}${eulReul(selfName)} 덮쳤다! (${damage} 데미지)`);
      hits.push("stealthRock");
    },
    spikes: () => {
      if (!selfGrounded) return;
      const damage = calcSpikesDamage(self.maxHp, self.types, selfAbility, hz, selfGrounded);
      if (damage <= 0) return;
      self.currentHp = Math.max(0, self.currentHp - damage);
      log.push(`${selfName}${eunNeun(selfName)} 압정에 상처를 입었다! (${damage} 데미지)`);
      hits.push("spikes");
    },
    toxicSpikes: () => {
      if (!selfGrounded) return;
      if (self.types.includes("독")) {
        hz.toxicSpikesLayers = 0;
        log.push(`${selfName}${eunNeun(selfName)} 독압정을 흡수했다!`);
        hits.push("toxicSpikesAbsorbed");
        return;
      }
      if (
        !self.status.condition &&
        !isImmuneToStatus(hz.toxicSpikesLayers >= 2 ? "badly-poisoned" : "poison", self.types, statusImmunitiesOf(self, selfAbility, activeWeather(state))) &&
        !isStatusBlockedByField(state.field, "poison", selfGrounded) &&
        sideOf(state, key).safeguardTurnsRemaining === undefined
      ) {
        const cond: StatusCondition = hz.toxicSpikesLayers >= 2 ? "badly-poisoned" : "poison";
        self.status = inflictStatus(self.status, cond);
        log.push(cond === "badly-poisoned" ? `${selfName}의 몸에 맹독이 퍼졌다!` : `${selfName}의 몸에 독이 퍼졌다!`);
        hits.push("toxicSpikes");
      }
    },
    // 끈적끈적네트: 접지면 발동 줄을 항상 내고(이벤트도 항상), 결과는 상대발 하락 공통 규칙(클리어바디·미러아머·오기·승기, 8.3 D3-fix-36). 원천은 상대 활성
    stickyWeb: () => {
      if (!selfGrounded) return;
      log.push(`${selfName}${eunNeun(selfName)} 끈적끈적네트에 걸렸다!`);
      hits.push("stickyWeb");
      applyOpponentStatDrop(self, state[opponentKey(key)], "spe", 1, log);
    },
  };
  for (const kind of hazardEntryOrder(hz)) {
    handlers[kind]();
    if (isFainted(self)) break;
  }
  return hits;
}

/** 설치물 발동 목록 → 교체 기록에 펼칠 필드. 발동이 없으면 키를 두지 않는다(저장 로그·`regress` 해시가 발동 없는 교체에서는 그대로) */
export const hazardField = (hits: EntryHazardTrigger[]) => (hits.length ? { hazardTriggers: hits } : {});

/** 틀깨기류 등장 안내(ver.2.0) — 배틀 시작 리드(state.ts)와 교체·메가진화 등장이 같은 문구를 쓴다 */
function moldBreakerAnnouncement(pokemonName: string, abilityName: string): string {
  return `${pokemonName}의 ${abilityName}!`;
}

/**
 * 교체로 나온 포켓몬 하나에 대해 "등장 시 특성"을 적용한다(Phase 8 §4 골격).
 * createBattleState의 resolveEntryAbilityEffects는 양쪽을 스피드 순으로 동시에 처리하는
 * 배틀 시작 전용이라, 한 마리만 등장하는 교체용으로 이 단일 버전을 따로 둔다.
 * 처리: 위협(상대 랭크 하락) · 가뭄류(날씨) · 일렉트릭메이커류(필드) · 트레이스(상대 특성 복사) ·
 * 배리어프리(양쪽 편 스크린 제거, §6-3) · 총대장(쓰러진 같은 편 수, ver.1.8). (다운로드·기분파 등은 로스터에 없거나 다른 훅에서 처리.)
 */
function applyEntryAbilityOnSwitchIn(state: BattleState, key: FighterKey, log: string[], gained = false): void {
  const self = state[key];
  const oppKey = opponentKey(key);
  const opponent = state[oppKey];
  const ability = self.effectiveAbilityId ? getAbility(self.effectiveAbilityId) : undefined;
  if (!ability || isFainted(self)) return;
  const selfName = getPokemon(self.slot.pokemonId)?.name ?? "포켓몬";

  // 배리어프리(Screen Cleaner): 등장 시 양쪽 편의 스크린을 전부 없앤다(§6-3).
  if (ability.clearsAllScreensOnEntry) {
    const hadAny =
      Object.keys(state.sideA.screens).length > 0 || Object.keys(state.sideB.screens).length > 0;
    state.sideA.screens = {};
    state.sideB.screens = {};
    if (hadAny) {
      log.push(`${selfName}의 ${ability.name}! 양쪽의 빛의장막과 리플렉터가 사라졌다!`);
    }
  }

  // 틀깨기(ver.2.0 — 사용자 요청): 등장 시 "○○○의 틀깨기!"를 알린다. 메가진화로 얻은 경우도 이 함수를 거친다.
  if (ability.bypassesDefensiveAbilities) log.push(moldBreakerAnnouncement(selfName, ability.name));

  // 총대장: 지금까지 쓰러진 같은 편 수(상한 maxCount)를 세어 둔다 — 이후 공격 위력 배율(supremeOverlordMultiplier).
  if (ability.powerBoostPerFaintedAlly) {
    const count = Math.min(
      sideOf(state, key).party.filter((member) => member !== self && isFainted(member)).length,
      ability.powerBoostPerFaintedAlly.maxCount,
    );
    self.supremeOverlordCount = count;
    if (count > 0) {
      log.push(`${selfName}의 ${ability.name}!`);
      log.push(`${selfName}${eunNeun(selfName)} 쓰러진 동료에게서 힘을 받았다!`);
    }
  }

  // 위협류 (파수견·주눅 반응 포함)
  if (ability.lowersOpponentStatOnEntry && !isFainted(opponent)) {
    applyIntimidateWithReaction(opponent, self, ability, log, state.magicRoomTurnsRemaining !== undefined);
  }
  applyEntrySelfBoost(self, opponent, ability, state.wonderRoomTurnsRemaining !== undefined, selfName, log);
  // 감미로운꿀(8.3 D3-fix-49 E8-38): 등장 시 상대 회피율 −1 — 포켓몬당 배틀 1회·대타 면역(시작 경로와 같은 본문)
  if (ability.lowersOpponentEvasionOnEntry !== undefined && !isFainted(opponent)) {
    applySyrupOnEntry(self, opponent, ability.lowersOpponentEvasionOnEntry, selfName, getPokemon(opponent.slot.pokemonId)?.name ?? "상대", log);
  }
  // 가뭄·잔비·모래날림·눈퍼뜨리기: 다른 날씨는 덮어쓰고, 이미 같은 날씨면 아무 일도 없다 — 남은 턴도
  // 다시 채우지 않고 발동 문구도 없다(본가 6세대 이후 규칙, 기술 setsWeather의 실패와 같은 축).
  if (ability.setsWeather && state.weather !== ability.setsWeather) {
    const weather = ability.setsWeather;
    state.weather = weather;
    state.weatherTurnsRemaining =
      WEATHER_DURATION + weatherRockBonusOfItem(weather, effectiveHeldItem(self, state)); // 건 쪽(들어온 포켓몬)의 유효 도구만(8.3 D3-fix-26)
    log.push(`${selfName}의 ${ability.name}! 날씨가 ${weather}${roEuro(weather)} 바뀌었다!`);
    applyForecastForm(state.a, activeWeather(state));
    applyForecastForm(state.b, activeWeather(state));
  }
  // 일렉트릭메이커류: 같은 필드가 이미 있으면 실패, 다른 필드가 있으면 날씨처럼 덮어쓴다.
  if (ability.setsFieldOnEntry) {
    if (state.field === ability.setsFieldOnEntry) {
      log.push(`${selfName}의 ${ability.name}! 하지만 이미 같은 필드가 있어 실패했다!`);
    } else {
      state.field = ability.setsFieldOnEntry;
      // 그라운드코트: 필드를 편 쪽이 이 도구를 지녔으면 지속시간이 늘어난다(기본 5턴 + 3 = 8턴).
      const selfItem = effectiveHeldItem(self, state); // 서투름·매직룸이면 불발(8.3 D3-fix-26)
      state.fieldTurnsRemaining = FIELD_DURATION + (selfItem?.fieldDurationBonus ?? 0);
      log.push(`${selfName}의 ${ability.name}! ${FIELD_ENTRY_ANNOUNCEMENT[state.field]}`);
      refreshMimicryTypes(state, log);
    }
  }
  // 트레이스: 상대의 현재 특성을 복사 — 복사한 특성의 등장 효과도 같은 처리 안에서 바로 발동한다(8.3 D3-fix-49 E8-34)
  if (ability.copiesOpponentAbilityOnEntry) traceOpponentAbility(state, key, log);
  // 괴짜(Imposter): 등장하자마자 상대로 변신한다(변신 기술과 같은 처리, state.ts의 배틀 시작
  // 버전과 동일 — 여태 배틀 시작(리드)에만 있고 교체 등장엔 빠져 있던 처리를 여기 추가).
  if (!gained && ability.transformsIntoOpponentOnEntry && !transformBlocked(self, opponent)) {
    applyTransform(self, opponent);
    const opponentName = getPokemon(opponent.slot.pokemonId)?.name ?? "상대";
    log.push(`${selfName}의 ${ability.name}! ${selfName}${eunNeun(selfName)} ${opponentName}${roEuro(opponentName)} 변신했다!`);
    applyEntryAbilityOnSwitchIn(state, key, log, true); // 복사한 특성의 시작 효과(8.3 D3-fix-116 S34)
  }
  // 스킬스왑·역할 등으로 의태를 새로 얻으면 그 자리에서 맞춘다(Showdown onStart → TerrainChange). 교체 등장은 runEntryEffects ⑤
  if (gained && ability.terrainTypeChange) refreshMimicryTypes(state, log);
}

/**
 * 트레이스(copiesOpponentAbilityOnEntry) 보유자가 상대의 복사 가능한 특성을 베끼고, 베낀 특성의 등장 효과(위협·날씨·필드·감미로운꿀 등)를 바로 발동한다.
 * 복사 대상이 없으면(상대 기절·복사 불가 특성·특성 없음) 아무것도 안 하고 false — 트레이스는 그대로 남아 대기한다(재시도는 finishEntryBundle).
 * 베낀 특성은 트레이스가 복사 불가(UNCOPYABLE)라 재귀가 한 단계에서 끝난다. (8.3 D3-fix-49 E8-34·35)
 */
function traceOpponentAbility(state: BattleState, key: FighterKey, log: string[]): boolean {
  const self = state[key];
  const opponent = state[opponentKey(key)];
  const ability = self.effectiveAbilityId ? getAbility(self.effectiveAbilityId) : undefined;
  if (!ability?.copiesOpponentAbilityOnEntry || isFainted(self) || isFainted(opponent)) return false;
  if (!opponent.effectiveAbilityId || isUncopyableAbility(opponent.effectiveAbilityId)) return false;
  const selfName = getPokemon(self.slot.pokemonId)?.name ?? "포켓몬";
  const copied = getAbility(opponent.effectiveAbilityId);
  setEffectiveAbility(self, opponent.effectiveAbilityId);
  const opponentName = getPokemon(opponent.slot.pokemonId)?.name ?? "상대";
  const copiedName = copied?.name ?? "특성";
  log.push(`${selfName}의 ${ability.name}! ${opponentName}의 ${copiedName}${eulReul(copiedName)} 복사했다!`);
  applyEntryAbilityOnSwitchIn(state, key, log);
  return true;
}

/**
 * 메가진화 선언을 처리한다(백로그 §4). 스톤을 든 활성 포켓몬을 그 자리에서 메가폼으로 바꾼다 —
 * 타입·특성·실능치를 메가폼 기준으로 교체하고 편의 megaUsed·파이터의 hasMegaEvolved를 세운다.
 * 조건(스톤 없음·이미 메가·편이 이미 씀·기절)에 안 맞으면 아무것도 안 하고 false를 돌려준다.
 *
 * 메가폼의 특성이 등장 특성(가뭄·모래날림·일렉트릭메이커·위협·트레이스 등)이면, 본가처럼
 * 메가진화 시점에 그 효과가 발동한다 — applyEntryAbilityOnSwitchIn을 그대로 재사용한다(§4 후속).
 */
export function applyMegaEvolution(state: BattleState, key: FighterKey, log: string[]): boolean {
  const side = sideOf(state, key);
  const fighter = state[key];
  if (side.megaUsed || fighter.hasMegaEvolved || !fighter.megaStone || isFainted(fighter)) return false;
  const pokemon = getPokemon(fighter.slot.pokemonId);
  const mega = pokemon?.megaEvolutions?.find((m) => m.megaStone === fighter.megaStone);
  if (!mega) return false;

  const newStats = computeRealStats(mega.baseStats, fighter.slot.points, fighter.slot.nature);
  const hpDelta = newStats.hp - fighter.maxHp; // 공식 메가폼은 HP 불변이지만 비공식 폼 대비 안전하게
  fighter.types = [...mega.types];
  setEffectiveAbility(fighter, mega.ability);
  fighter.baseTypes = [...mega.types];
  fighter.baseAbilityId = mega.ability;
  fighter.realStats = newStats;
  fighter.maxHp = newStats.hp;
  fighter.currentHp = Math.min(newStats.hp, Math.max(1, fighter.currentHp + Math.max(0, hpDelta)));
  fighter.hasMegaEvolved = true;
  // 변환자재·리베로(8.3 D3-fix-49 E8-33): 메가진화는 특성 상태를 새로 만든다 — 같은 특성이어도 1회가 다시 켜진다(Showdown setAbility)
  fighter.proteanActivatedSinceSwitchIn = undefined;
  side.megaUsed = true;

  const nm = pokemon?.name ?? "포켓몬";
  // 폼 이름은 "이어롭-메가"지만 로그엔 정식 명칭 "메가이어롭"으로. 조사도 바뀐 이름 기준으로.
  const megaName = megaFormFullName(mega);
  log.push(`${nm}${eunNeun(nm)} ${megaName}${roEuro(megaName)} 메가진화했다!`);

  // 메가폼의 등장 특성 발동(가뭄·위협·트레이스 등). 교체 등장이 아니라 그 자리에서의 발동이지만
  // 처리 내용은 동일하다 — 날씨/필드 덮어쓰기, 상대 랭크 하락, 상대 특성 복사 등.
  applyAbilityGainEntry(state, [key], log); // 하양허브 복구까지(8.3 D3-fix-49 E8-36)
  return true;
}

/**
 * 특성을 그 자리에서 새로 얻었을 때(메가진화·스킬스왑·역할·동료만들기)의 시작 효과 — Showdown setAbility/skillSwap의 singleEvent('Start').
 * keys 순서대로 등장 특성을 모두 돌린 뒤 시드·등장 묶음 끝(하양허브·트레이스 재시도)을 한 번만 돈다.
 * 스킬스왑은 Showdown처럼 상대 → 사용자 순으로 넘긴다(나중에 얻은 쪽의 날씨·필드가 남는다). 괴짜는 onSwitchIn이라 얻어도 변신하지 않는다.
 */
export function applyAbilityGainEntry(state: BattleState, keys: FighterKey[], log: string[]): void {
  for (const key of keys) applyEntryAbilityOnSwitchIn(state, key, log, true);
  log.push(...triggerTerrainSeeds(state));
  finishEntryBundle(state, log);
}

/**
 * 편(side)의 활성 슬롯을 toIndex로 바꾼다(Phase 8 §3). 물러나는 포켓몬의 "슬롯에 종속된"
 * 휘발 상태(랭크·행동방해·차지·비축·연속기 잠금 등)를 본가 규칙대로 초기화하고, 나가는 쪽에
 * 재생력·자연회복을, 새로 나온 쪽에 폼(기분파·의태)·스탠스·등장 특성(위협·날씨 등)을 적용한다.
 * state.a/state.b 포인터도 다시 문다. 발생한 안내 문구는 log 배열에 push한다.
 *
 * 설치물 발동(스텔스록 등장 데미지 등)은 §5에서 이 함수의 "등장 파이프라인" 지점에 붙는다.
 * toIndex가 현재 활성이거나 범위를 벗어나면 아무것도 안 한다.
 */
interface PerformSwitchOptions {
  /** 자기 의지로 교체했으면 true(runTurn 교체 액션, 기본값). 기절 후 강제 교체(applySwitch)면 false — 가속 발동. */
  voluntary?: boolean;
  /** 배턴터치: 물러나는 포켓몬의 랭크·급소랭크·대타·멸망카운트·일부 volatile을 새로 나온 포켓몬이 이어받는다. */
  passBaton?: boolean;
  /** 꼬리자르기: 물러나는 포켓몬이 세운 대타만 새로 나온 포켓몬에게 넘긴다(랭크 등은 안 넘김). */
  passSubstituteOnly?: boolean;
  /** true면 등장 효과(설치물·등장 특성 등)를 돌리지 않는다 — 호출자가 runEntryEffects를 따로 부른다(8.3 A7 동시 교체) */
  deferEntry?: boolean;
}

export function performSwitch(
  state: BattleState,
  key: FighterKey,
  toIndex: number,
  log: string[] = [],
  options: PerformSwitchOptions = {},
): EntryHazardTrigger[] {
  const { voluntary = true, passBaton = false, passSubstituteOnly = false, deferEntry = false } = options;
  const side = sideOf(state, key);
  if (toIndex === side.activeIndex || toIndex < 0 || toIndex >= side.party.length) return [];
  const outgoing = side.party[side.activeIndex];

  // 꼬리자르기: 리셋으로 outgoing.substituteHp가 지워지기 전에 인계값을 잡아둔다(배턴터치는 아래 baton 스냅샷에서 별도 처리).
  const carriedSubstituteHp = passSubstituteOnly ? outgoing.substituteHp : undefined;

  // ── 배턴터치: 아래에서 outgoing 상태를 초기화하기 전에 인계할 값을 미리 스냅샷 ──
  const BATON_VOLATILE_KEYS: VolatileCondition[] = [
    "confusion",
    "ingrain",
    "aquaRing",
    "leechSeed",
    "syrupCoat",
  ];
  const baton = passBaton
    ? {
        stages: { ...outgoing.stages },
        accuracyStages: { ...outgoing.accuracyStages },
        critStage: outgoing.critStage,
        substituteHp: outgoing.substituteHp,
        perishCount: outgoing.perishCount,
        volatiles: BATON_VOLATILE_KEYS.reduce<VolatileConditionState["active"]>((acc, k) => {
          const entry = outgoing.volatile.active[k];
          if (entry) acc[k] = entry;
          return acc;
        }, {}),
      }
    : undefined;

  // ── 물러나는 포켓몬: 재생력·자연회복(살아서 물러날 때만) ──
  // 별도 로그 문구는 내지 않는다(사용자 결정 2026-09-03) — 파티 트래커의 HP 바 회복·상태이상
  // 마크 소멸로만 보여준다.
  if (!isFainted(outgoing)) {
    const outAbility = outgoing.effectiveAbilityId ? getAbility(outgoing.effectiveAbilityId) : undefined;
    if (outAbility?.healsFractionOnSwitchOut && outgoing.currentHp < outgoing.maxHp) {
      const heal = Math.min(
        outgoing.maxHp - outgoing.currentHp,
        Math.max(1, Math.floor(outgoing.maxHp * outAbility.healsFractionOnSwitchOut)),
      );
      outgoing.currentHp += heal;
    }
    if (outAbility?.curesStatusOnSwitchOut && outgoing.status.condition) {
      outgoing.status = { ...NO_STATUS_CONDITION };
    }
    // 마이티체인지(돌핀맨, Showdown zerotohero.onSwitchOut): 물러나면 히어로폼이 되어 끝까지 유지된다. 기절은 이 블록을 지나지 않아 불변.
    // 실능은 새 객체로 대입한다(cloneFighter가 얕은 복사라 기존 객체를 고치면 이전 상태까지 바뀐다 — 킬가르도와 같은 방식).
    // shortcut: 현재·최대 HP는 건드리지 않는다(히어로폼도 HP 종족값이 같다), HP 종족값이 다른 폼 변화를 넣을 때 처리.
    const heroForm = getPokemon(outgoing.slot.pokemonId)?.heroForm;
    if (heroForm && outAbility?.id === "마이티체인지" && !outgoing.isHeroForm && !outgoing.transformedIntoPokemonId) {
      outgoing.realStats = computeRealStats(heroForm.baseStats, outgoing.slot.points, outgoing.slot.nature);
      outgoing.isHeroForm = true;
      outgoing.heroMessagePending = true;
    }
  }

  // ── 물러나는 포켓몬: 슬롯 종속 상태 초기화 ──
  // 맹독 카운터는 교체하면 1단계로(Showdown `tox.onSwitchIn` stage=0 — 나갈 때 되돌려도 관측 결과가 같고 AI 교체 후보도 맞는 값을 본다).
  // 위 자연회복이 상태를 먼저 지울 수 있어 여기서 상태를 다시 읽는다.
  if (outgoing.status.condition === "badly-poisoned") outgoing.status = { ...outgoing.status, turnsElapsed: 1 };
  outgoing.stages = { ...NEUTRAL_STAGES };
  outgoing.accuracyStages = { ...NEUTRAL_ACCURACY_STAGES };
  outgoing.critStage = NEUTRAL_CRIT_STAGE;
  outgoing.statStagesAtTurnStart = undefined;
  // 행동방해류(혼란·도발·앙코르·사슬묶기·씨뿌리기·헤롱헤롱·뿌리박기·아쿠아링·소금절이 등) 전부 해제 — Showdown `clearVolatile`의 `volatiles = {}`.
  // 소금절이도 예외가 아니다(8.3 D3-fix-40, 이전 "본가는 교체로 풀리지 않는다"는 근거 없는 주석 — 사용자 결정 2026-11-25: Showdown을 따른다).
  outgoing.volatile = { active: {} };
  outgoing.chargingMoveId = undefined;
  outgoing.cudChewBerryId = undefined;
  outgoing.cudChewTurnsLeft = undefined;
  outgoing.lastMoveId = undefined;
  outgoing.lastMoveStreak = undefined;
  outgoing.streakMoveId = undefined;
  outgoing.choiceLockedMoveId = undefined;
  outgoing.supremeOverlordCount = undefined;
  outgoing.stockpileCount = undefined;
  outgoing.stockpileStages = undefined;
  outgoing.perishCount = undefined;
  outgoing.destinyBondArmed = undefined;
  outgoing.glaiveRushVulnerable = undefined;
  outgoing.minimized = undefined;
  outgoing.substituteHp = undefined;
  outgoing.activeProtect = undefined;
  outgoing.protectStreak = undefined;
  outgoing.moveTypeOverrideThisTurn = undefined;
  outgoing.electroChargedForElectric = undefined;
  outgoing.damageTakenThisTurn = { physical: 0, special: 0 };
  outgoing.usedItemThisTurn = undefined; // R1: 물러나는 포켓몬의 기록 삭제(Showdown) — 안 지우면 유턴 복귀 때 지난 도구가 줍힌다
  outgoing.usedMoveIds = {};
  // 곡예(Unburden): 본가는 "도구를 잃은 뒤 교체하기 전까지"만 2배 유지 — 교체로 물러나면 해제(§8).
  outgoing.unburdenActive = undefined;
  outgoing.slowStartTurnsLeft = undefined;
  outgoing.lastMoveUsedType = undefined;
  // 일루전(§6-1): 물러나면 위장 해제 — 다시 나올 때 파티 상태에 맞춰 재계산된다.
  outgoing.illusionAs = undefined;
  // 변신은 먼저 풀어야 아래 타입·특성 원복이 적용된다(8.3 D3-fix-119)
  revertTransform(outgoing);
  // 트랙 M3: 기술·특성으로 바뀐 타입·특성은 물러나면 원래대로.
  if (!outgoing.transformed) {
    if (outgoing.baseTypes) outgoing.types = [...outgoing.baseTypes];
    if (outgoing.baseAbilityId !== undefined) setEffectiveAbility(outgoing, outgoing.baseAbilityId);
    outgoing.addedType = undefined;
    outgoing.abilitySuppressed = undefined;
  }
  outgoing.magnetRiseTurnsRemaining = undefined;
  outgoing.smackedDown = undefined;
  // 분노의주먹 카운터: 교체하면 0부터 다시 센다(8.3 D3-fix-38, Showdown champions `clearVolatile`의 `timesAttacked = 0`)
  outgoing.timesHitByMoves = undefined;
  // 타오르는불꽃 강화는 휘발 상태라 물러나면 사라진다(Showdown flashfire 조건)
  outgoing.ownMoveTypeBoosts = {};
  // 유지: currentHp · status(주 상태이상) · remainingPp · itemConsumed · currentItemId ·
  //       consumedBerryId ·
  //       disguiseBroken · hungerMode.
  //   스크린(§6-3)·희망사항(§6-2)은 편(BattleSide.screens / .wish)에 있어 교체해도 유지된다.

  // 문어굳히기/물고버티기/검은눈빛 + 헤롱헤롱·속박(8.3 D3-fix-19): 이 편이 자리를 비우면(교체·기절 후 교체 모두 이 함수를 지난다),
  // 자리를 비운 쪽이 상대에게 걸어놨던 효과가 풀린다(Showdown: attract.onUpdate는 source가 !isActive면 제거, partiallytrapped는 source 이탈이면 피해 없이 종료).
  // 싱글에서 걸린 쪽의 원천은 항상 상대 활성 포켓몬이라 원천을 따로 저장하지 않고 "상대가 떠났다"로 판정한다.
  // 물고버티기는 서로 걸어서 상대 쪽 것도 여기서 함께 풀린다(물러나는 쪽 것은 아래 volatile 초기화에서 지워진다).
  // shortcut: 더블 확장 시 헤롱헤롱·속박의 원천(source) 저장이 필요하다.
  {
    const opp = state[opponentKey(key)];
    const LEFT_WITH_SOURCE = ["octolock", "jawLock", "meanLook", "attract", "bound", "lockOn"] as const;
    if (LEFT_WITH_SOURCE.some((v) => hasVolatile(opp.volatile, v))) {
      const next = { ...opp.volatile.active };
      for (const v of LEFT_WITH_SOURCE) delete next[v];
      opp.volatile = { active: next };
    }
  }

  // ── 활성 슬롯 전환 ──
  const order = [...(side.switchOrder ?? side.party.map((_, i) => i))];
  const from = order.indexOf(side.activeIndex), to = order.indexOf(toIndex);
  [order[from], order[to]] = [order[to], order[from]];
  side.switchOrder = order;
  side.activeIndex = toIndex;
  if (key === "a") state.a = side.party[toIndex];
  else state.b = side.party[toIndex];
  const incoming = side.party[toIndex];
  // 들어오는 순간 위장 — 설치물·등장 특성(괴짜 등)보다 먼저(Showdown onBeforeSwitchIn, 8.3 D3-fix-119). 변신으로 복사한 일루전은 켜지 않는다
  if (abilityOf(incoming)?.illusion && !incoming.transformed) incoming.illusionAs = computeIllusionTarget(side);

  // switchedInThisTurn: "이번 턴 자발적 교체로 나왔다"는 AI 맞교체 판정용 표지(ai/levelOne.ts). 가속 억제는 모든 등장에 서는 enteredThisTurn이 맡는다(8.3 D3-fix-51).
  incoming.switchedInThisTurn = voluntary || undefined;
  incoming.enteredThisTurn = true;
  // 등장당 1회 판정(속이기·변환자재)은 새로 나온 포켓몬 기준으로 리셋한다.
  incoming.hasActedSinceSwitchIn = undefined;
  incoming.lastTurnMoveFailed = undefined;
  // 승부굳히기(ver.1.9): 턴 중 등장한 포켓몬은 등장 시점(설치물 피해 전) HP를 이번 턴 기준으로
  incoming.hpAtTurnStart = incoming.currentHp;
  incoming.proteanActivatedSinceSwitchIn = undefined;

  // ── 배턴터치: 스냅샷해둔 랭크·대타·volatile을 새로 나온 포켓몬에게 인계 ──
  // 등장 파이프라인(위협·설치물)보다 먼저 얹어야 위협이 인계된 공격 랭크 위에 정상 적용된다.
  if (baton) {
    incoming.stages = dropGains(baton.stages);
    incoming.accuracyStages = dropAccGains(baton.accuracyStages);
    incoming.critStage = baton.critStage;
    if (baton.substituteHp !== undefined) incoming.substituteHp = baton.substituteHp;
    if (baton.perishCount !== undefined) incoming.perishCount = baton.perishCount;
    incoming.volatile = { active: { ...incoming.volatile.active, ...baton.volatiles } };
  }

  // ── 꼬리자르기: 세운 대타만 인계 ──
  if (carriedSubstituteHp !== undefined) incoming.substituteHp = carriedSubstituteHp;

  // 킬가르도: 등장 시 항상 실드폼으로 복귀
  if (incoming.stanceChangeForms) incoming.currentStanceForm = "shield";
  // 기분파·의태 폼은 여기서 맞추지 않는다 — Showdown은 설치물·등장 특성 뒤(우선도 −1·−2)에 바꾼다(8.3 D3-fix-37, runEntryEffects ⑤·⑦)

  // ── 등장 파이프라인 (Phase 8 §4·§6) ── deferEntry면 호출자가 모든 교체를 끝낸 뒤 runEntryEffects로 따로 돌린다(8.3 A7 동시 교체)
  // 반환: 등장하며 발동한 설치물(8.3 B2). deferEntry면 아직 등장 효과를 안 돌렸으니 빈 목록 — 호출자가 runEntryEffects 반환값을 쓴다
  const hits = deferEntry ? [] : runEntryEffects(state, key, log);

  // TODO(§8): 추격(Pursuit)은 로스터에 없어 미구현 — 교체 대상을 위력 2배로 선타하는 예외.
  return hits;
}

/**
 * 교체로 나온 포켓몬의 등장 효과 — Showdown `SwitchIn` 이벤트 순서(8.3 D3-fix-37): ① 치유소원 ② 설치물 ③ 등장 특성 ④ 풍선 안내 ⑤ 의태 ⑥ 시드 ⑦ 기분파.
 * (우선도 0: 치유소원 sub 3 → 설치물 sub 4 → 특성 sub 7 → 도구 sub 8, 우선도 −1: 의태(특성) → 시드(도구), −2: 기분파.)
 * performSwitch가 보통 바로 부르고, 한 행동 뒤 양쪽이 동시에 교체할 때(8.3 A7)는 deferEntry로 교체만 먼저 끝낸 다음 들어온 포켓몬의 스피드순으로 이 함수를 따로 부른다.
 */
export function runEntryEffects(state: BattleState, key: FighterKey, log: string[] = [], options: { endsBundle?: boolean } = {}): EntryHazardTrigger[] {
  const side = sideOf(state, key);
  const incoming = side.party[side.activeIndex];
  // 1. 치유소원(트랙 M6): 이 편에 걸려 있고 회복할 것(HP 감소·상태이상)이 있을 때만 새로 나온 포켓몬을 전부 회복하고 소모한다 — 설치물보다 먼저.
  //    회복이 필요 없으면 소모되지 않고 남아 다음 교체 때 다시 본다(Showdown `healingwish.onSwitchIn`).
  if (side.healingWishPending && !isFainted(incoming) && (incoming.currentHp < incoming.maxHp || incoming.status.condition)) {
    side.healingWishPending = undefined;
    incoming.currentHp = incoming.maxHp;
    incoming.status = { ...NO_STATUS_CONDITION };
    const inName = getPokemon(incoming.illusionAs ?? incoming.slot.pokemonId)?.name ?? "포켓몬";
    log.push(`치유소원이 ${inName}${eulReul(inName)} 감쌌다! 체력과 상태이상이 모두 회복되었다!`);
  }
  // 2. 설치물 발동 — 스텔스록 등장 데미지, 압정뿌리기 스택, 독압정 중독, 끈적끈적네트 스피드 다운,
  //    독타입이면 독압정 흡수. 스텔스록·압정 데미지는 매직가드가 막는다(ability.ts:307 주석 참조 —
  //    인분은 "기술의 추가효과"만 막아 설치물엔 무관).
  const hits = applyEntryHazardsOnSwitchIn(state, key, log);
  // 3. 등장 특성 — 위협·가뭄류·필드·트레이스. 설치물로 이미 기절했으면 스킵된다(내부에서 isFainted 가드).
  applyEntryAbilityOnSwitchIn(state, key, log);
  // 3-1. 마이티체인지 재등장 안내(Showdown zerotohero.onSwitchIn -activate, 설치물 뒤). 설치물로 기절하면 내지 않는다(fix-71 R2).
  if (incoming.heroMessagePending && !isFainted(incoming)) {
    const nm = getPokemon(incoming.slot.pokemonId)?.name ?? "포켓몬";
    incoming.heroMessagePending = false;
    log.push(`${nm}의 마이티체인지!`, `${nm}${eunNeun(nm)} 변신하고 돌아왔다!`);
  }
  // 4. 풍선 — 지니고 등장하면 공중에 떠있다는 안내를 낸다.
  const balloonMsg = balloonEntryAnnouncement(incoming);
  if (balloonMsg) log.push(balloonMsg);
  // 5. 의태(메더): 필드 타입으로 바뀌면 안내한다(우선도 −1, 특성이라 시드보다 먼저). 설치물 피해는 바뀌기 전 타입으로 이미 계산됐다.
  if (!isFainted(incoming)) {
    const mimicked = applyMimicryForm(incoming, state.field);
    if (mimicked) {
      const nm = getPokemon(incoming.slot.pokemonId)?.name ?? "포켓몬";
      log.push(`${nm}${eunNeun(nm)} ${mimicked} 타입이 되었다!`);
    }
  }
  // 6. 시드류 — 이미 필드가 있으면(방금 등장 특성으로 깔린 경우 포함) 발동.
  log.push(...triggerTerrainSeeds(state));
  // 7. 기분파(캐스퐁): 등장 시점의 유효 날씨에 맞춰 타입을 맞춘다(우선도 −2, 설치물 뒤).
  if (!isFainted(incoming)) applyForecastForm(incoming, activeWeather(state));
  // 8. 등장 묶음의 끝 — 하양허브(우선도 −2). 유턴류 동시 교체 묶음은 호출자(executeChoices)가 모든 등장 뒤 한 번 부른다(endsBundle: false)
  if (options.endsBundle !== false) finishEntryBundle(state, log);
  return hits;
}

/** 상대가 오른 몫(foe·foeAcc)만큼 보유자를 올리고, 실제로 바뀐 능력치의 이름을 돌려준다 — 편승·흉내허브 공용 */
function copyFoeRises(holder: BattleFighterState, foe: Partial<Record<BattleStatKey, number>>, foeAcc: { accuracy?: number; evasion?: number }): string[] {
  const risen: string[] = [];
  for (const stat of BATTLE_STAT_KEYS) {
    if (!foe[stat]) continue;
    const before = holder.stages[stat];
    holder.stages = applyStageDelta(holder.stages, stat, abilityStageDelta(holder, foe[stat]!));
    if (holder.stages[stat] !== before) risen.push(STAT_LABELS[stat]);
  }
  for (const k of ["accuracy", "evasion"] as const) {
    if (!foeAcc[k]) continue;
    const next = Math.max(-6, Math.min(6, holder.accuracyStages[k] + abilityStageDelta(holder, foeAcc[k]!)));
    if (next !== holder.accuracyStages[k]) risen.push(k === "accuracy" ? "명중률" : "회피율");
    holder.accuracyStages = { ...holder.accuracyStages, [k]: next };
  }
  return risen;
}

/**
 * 등장 묶음(시작 = 양쪽, 유턴류 동시 교체 = 양쪽, 그 외 = 한 마리·메가진화)의 설치물·등장 특성이 **모두 끝난 뒤** 양쪽 활성 포켓몬에 한 번 부른다
 * (8.3 D3-fix-49 E8-36, Showdown 하양허브 `onAnySwitchIn` 우선도 −2). 랭크가 마이너스인 하양허브 보유자는 즉시 복구하고 소모한다 —
 * 위협·끈적끈적네트로 내려간 능력을 같은 묶음 안에서 한 번에 되돌린다. 기존 행동 끝 처리(mirroredEffects)는 그대로 둔다(이미 복구했으면 겹치지 않는다).
 */
/**
 * 편승·흉내허브 체크포인트(행동 끝·등장 묶음 끝·메가진화 끝·턴 종료 order 29): 상대가 `boost()`로 올린 몫(statStages·accuracyCrit가 누적)을 복사·소비하고
 * 양쪽 누적을 비운다(보유자가 없어도 비운다 — 안 비우면 나중에 나온 보유자가 예전 상승을 복사한다). 복사로 오른 몫은 상대 편승·허브가 세지 않는다.
 * 약점보험이 쌓아 둔 문구(fighter.itemLines)도 여기서 같이 내보낸다.
 */
export function settleMirrorHerb(state: BattleState, log: string[] = []): void {
  for (const f of [state.a, state.b]) {
    if (f.itemLines?.length) log.push(...f.itemLines);
    f.itemLines = undefined;
  }
  const gains = { a: gainsOf(state.a.stages) ?? {}, b: gainsOf(state.b.stages) ?? {} };
  const acc = { a: accGainsOf(state.a.accuracyStages) ?? {}, b: accGainsOf(state.b.accuracyStages) ?? {} };
  for (const key of ["a", "b"] as const) {
    const holder = state[key];
    const foe = gains[opponentKey(key)] as Partial<Record<BattleStatKey, number>>;
    const foeAcc = acc[opponentKey(key)] as { accuracy?: number; evasion?: number };
    if ((!Object.keys(foe).length && !Object.keys(foeAcc).length) || isFainted(holder)) continue;
    const ability = holder.effectiveAbilityId ? getAbility(holder.effectiveAbilityId) : undefined;
    if (ability?.copiesOpponentStatBoosts) {
      const risen = copyFoeRises(holder, foe, foeAcc);
      const joined = risen.join(", ");
      if (joined) log.push(`${fighterName(holder)}의 ${ability.name}! 상대의 능력 상승에 편승해서 ${joined}${iGa(joined)} 올라갔다!`);
    }
    const item = effectiveHeldItem(holder, state);
    if (!item?.copiesFoeStatRisesOnce) continue;
    consumeItem(holder);
    copyFoeRises(holder, foe, foeAcc);
    const hn = fighterName(holder);
    log.push(`${hn}${eunNeun(hn)} ${item.name}${eulReul(item.name)} 써서 상대의 능력 변화를 흉내 냈다!`);
  }
  for (const f of [state.a, state.b]) {
    if (gainsOf(f.stages)) f.stages = dropGains(f.stages);
    if (accGainsOf(f.accuracyStages)) f.accuracyStages = dropAccGains(f.accuracyStages);
  }
}

export function finishEntryBundle(state: BattleState, log: string[]): void {
  // 대기 중인 트레이스(복사할 수 없는 특성 앞에서 기다리다 상대가 바뀐 경우)를 먼저 다시 시도한다 — 복사한 위협으로 내려간 상대의 하양허브가 아래에서 같은 처리 안에 복구되도록(8.3 D3-fix-49 E8-35, 검수 R3).
  // Showdown은 매 갱신(Update)마다 재시도하지만 엔진은 등장·메가 묶음의 끝에서만 근사한다(고민씨 등 특성 변경 기술 경로는 미지원, 설계서 §4).
  for (const key of ["a", "b"] as const) traceOpponentAbility(state, key, log);
  for (const key of ["a", "b"] as const) {
    const fighter = state[key];
    if (isFainted(fighter)) continue;
    const item = effectiveHeldItem(fighter, state); // 서투름·매직룸이면 불발
    if (!shouldTriggerWhiteHerb(item, fighter.stages, fighter.accuracyStages, fighter.itemConsumed ?? false)) continue;
    const unburdenBefore = fighter.unburdenActive === true;
    clearNegativeStages(fighter);
    consumeItem(fighter);
    const name = getPokemon(fighter.slot.pokemonId)?.name ?? "포켓몬";
    log.push(`${name}의 ${item!.name}${roEuro(item!.name)} 능력치를 원래대로 되돌렸다!`);
    // 곡예: 플래그는 consumeItem이 켠다 — 이 소모는 한 행동 범위 밖이라 문구만 여기서 낸다(triggerTerrainSeeds와 같은 이유, 8.3 D3-fix-9)
    const ability = fighter.effectiveAbilityId ? getAbility(fighter.effectiveAbilityId) : undefined;
    if (ability?.doublesSpeedOnItemLoss && !unburdenBefore) log.push(`${name}의 ${ability.name}! 스피드가 2배로 올랐다!`);
  }
  settleMirrorHerb(state, log);
}

interface ApplySwitchOutcome {
  nextState: BattleState;
  /** 이 교체로 처리된 등장/퇴장 안내(재생력·자연회복·위협·날씨 등). 없으면 빈 배열 */
  entryMessages: string[];
  /** 이 교체로 등장하며 발동한 설치물(8.3 B2). 없으면 빈 배열 */
  hazardTriggers: EntryHazardTrigger[];
  /** 물러난/새로 나온 포켓몬 종 id. 강제 교체 로그 문구용 */
  outPokemonId: string;
  inPokemonId: string;
}

/**
 * 무작위 예비 포켓몬으로 즉시 강제 교체한다(유저 선택 없음) — 레드카드(공격자·미래예지 사용자)·드래곤테일류(상대) 공통.
 * voluntary=false — 강제 교체라 AI 맞교체 표지(switchedInThisTurn)는 세우지 않는다. 가속은 enteredThisTurn으로 이 턴 끝에 억제된다.
 * 호출자가 살아 있는 예비가 있음을 보장한다. extra.endOfTurn=true면 턴 종료 시점의 교체(afterMove를 세우지 않는다 — 행동 기준 렌더러가 줄을 두 번 그리거나 턴 맨 앞에 놓지 않게).
 */
export function forceRandomSwitch(
  state: BattleState,
  random: () => number,
  switches: SwitchLogEntry[],
  key: FighterKey,
  extra: { redCardItemName?: string; endOfTurn?: true } = {},
): void {
  const side = sideOf(state, key);
  const fromIndex = side.activeIndex;
  const reserveIdxs = side.party.map((_f, idx) => idx).filter((idx) => idx !== fromIndex && !isFainted(side.party[idx]));
  const toIndex = reserveIdxs[Math.floor(random() * reserveIdxs.length)];
  const outgoing = side.party[fromIndex];
  const entryMessages: string[] = [];
  const hits = performSwitch(state, key, toIndex, entryMessages, { voluntary: false });
  const inFighter = side.party[toIndex];
  switches.push({
    side: key,
    fromIndex,
    toIndex,
    outPokemonId: outgoing.illusionAs ?? outgoing.slot.pokemonId,
    inPokemonId: inFighter.illusionAs ?? inFighter.slot.pokemonId,
    entryMessages,
    ...hazardField(hits),
    ...(extra.endOfTurn ? {} : { afterMove: true }),
    forced: true,
    ...extra,
  });
}

/**
 * 강제 교체(기절 후) 또는 UI 교체 확정을 적용한 새 상태를 돌려준다. runTurn 밖에서 호출하며
 * prevState는 변형하지 않는다. turnNumber는 그대로 둔다(교체는 턴을 소비하지 않는 별도 조작).
 *
 * opts.voluntary: 유턴·볼트체인지·배턴터치 같은 자체 교체면 true(AI 맞교체 표지를 세운다). 기절 후 강제
 *   교체면 생략(false). 턴 사이 교체라 다음 `runTurn` 시작에 enteredThisTurn이 지워져 가속이 다음 턴 끝부터 발동한다.
 * opts.passBaton: 배턴터치면 true — 물러나는 포켓몬의 랭크·대타·일부 volatile을 인계한다.
 */
export function applySwitch(
  prevState: BattleState,
  key: FighterKey,
  toIndex: number,
  opts: { voluntary?: boolean; passBaton?: boolean } = {},
): ApplySwitchOutcome {
  const sideA = cloneSide(prevState.sideA);
  const sideB = cloneSide(prevState.sideB);
  const state: BattleState = {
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
    turnNumber: prevState.turnNumber,
    entryAnnouncements: prevState.entryAnnouncements,
  };
  const targetSide = sideOf(state, key);
  const outPokemonId = targetSide.party[targetSide.activeIndex].slot.pokemonId;
  const entryMessages: string[] = [];
  const hazardTriggers = performSwitch(state, key, toIndex, entryMessages, { voluntary: opts.voluntary ?? false, passBaton: opts.passBaton ?? false });
  const inFighter = sideOf(state, key).party[sideOf(state, key).activeIndex];
  // 일루전(§6-1): 위장 중이면 로그에도 위장 대상 이름이 나가야 상대가 안 눈치챈다.
  const inPokemonId = inFighter.illusionAs ?? inFighter.slot.pokemonId;
  return { nextState: state, entryMessages, hazardTriggers, outPokemonId, inPokemonId };
}

/**
 * 공격자 하나가 기술 하나를 쓰는 걸 처리한다. 명중 판정 → 급소 판정 → 데미지 계산(computeDamage 재사용)
 * → HP 차감 → 기술 자신의 랭크/명중회피/급소 변화 적용 → 상태이상 부여까지 한 번에 끝낸다.
 * evaluateSlotMatchup과 같은 하위 재료(특성 배율/자속/타입상성)를 그대로 재사용한다.
 */
/**
 * resolveAction의 "히트 판정 + 데미지 적용 + 그 직접 결과" 구간을 통째로 뺐다(ver.1.5 §7,
 * resolveHit·applyEndurance·applyDamageToDefender·checkDestinyBond·applyContactItemRecoil·
 * triggerAbilityHitEffect가 서로 얽혀 있는 단일 클러스터 — 원문 그대로 옮기고 입력/출력만
 * 명시적으로 뺐다. 내부 로직은 한 글자도 안 바꿈(순서·조건·계산식 전부 원본과 동일).
 */
