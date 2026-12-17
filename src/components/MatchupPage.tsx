import { useMemo, useState } from "react";
import { MatchupSlotCard } from "./MatchupSlotCard";
import { VerdictBadge } from "./VerdictBadge";
import { DamageRollBlock } from "./DamageRollBlock";
import { EnvPicker } from "./EnvPicker";
import { Punch } from "./Punch";
import { DefenseInferencePanel } from "./DefenseInferencePanel";
import { SpeedTablePanel } from "./SpeedTablePanel";
import { BulkAdjustPanel } from "./BulkAdjustPanel";
import { PokemonPickerModal } from "./PokemonPickerModal";
import { MovePickerModal } from "./MovePickerModal";
import { AbilityPickerModal } from "./AbilityPickerModal";
import { ItemPickerModal } from "./ItemPickerModal";
import { NaturePickerModal } from "./NaturePickerModal";
import { PointsEditorModal } from "./PointsEditorModal";
import { faintedAllyPowerValue } from "../lib/battlePower";
import { StageEditorModal } from "./StageEditorModal";
import { CosmeticFormPickerModal } from "./CosmeticFormPickerModal";
import { SlotPresetsModal } from "./SlotPresetsModal";
import { useMatchup } from "../hooks/useMatchup";
import { useSlotPresets } from "../hooks/useSlotPresets";
import { saveMatchupDraft } from "../lib/storage";
import { getPokemon, getMove } from "../lib/data";
import { getEffectiveForm } from "../lib/pokemonForm";
import { computeRealStats } from "../lib/statCalculator";
import { computeBulkPower } from "../lib/battlePower";
import { environmentTintBackground } from "../lib/environmentBackground";
import { evaluateSlotMatchup, evaluateSpeedMatchup, computeSoloOffensePower } from "../lib/matchupEvaluator";
import { bulkMovesOf } from "../lib/bulkAdjust";
import { assumedMatchupOptions } from "../lib/matchupAssumptions";
import { matchupNotes } from "../lib/matchupNotes";
import { BATTLE_STAT_KEYS } from "../types/battleStats";
import "./MatchupPage.css";

type Side = "attacker" | "defender";
type PickerState =
  | { kind: "pokemon"; side: Side }
  | { kind: "ability"; side: Side }
  | { kind: "item"; side: Side }
  | { kind: "nature"; side: Side }
  | { kind: "points"; side: Side }
  | { kind: "stages"; side: Side }
  | { kind: "cosmeticForm"; side: Side }
  | { kind: "move"; side: Side; bulkIndex?: number }
  | { kind: "slotPresets"; side: Side }
  | null;


/** 탭 버튼과 페이지 제목에 같이 쓰는 이름 */
const TAB_LABEL = { calc: "결정력 계산", inference: "노력치 역산", speed: "스피드 조정", bulk: "내구 조정" } as const;

/** MatchupPage의 상태·핸들러 — 화면(JSX)이 쓰는 값만 돌려준다 */
function useMatchupPageState() {
  const { attacker, defender, swapSides, weather, setWeather, field, setField, trickRoom, setTrickRoom } =
    useMatchup();
  const slotPresets = useSlotPresets();
  const [picker, setPicker] = useState<PickerState>(null);
  // 2.1 C — 결정력 계산 / 노력치 역산 / 스피드 조정(3.4 T1·3.6 T2) 탭. 탭들이 같은 내 포켓몬·상대 종·날씨·필드 상태를 공유한다
  const [tab, setTab] = useState<"calc" | "inference" | "speed" | "bulk">("calc");
  // 역산 입력 지우기 — 키가 바뀌면 패널이 저장본 없이 새로 뜬다(3.2 V2)
  const [inferenceResetKey, setInferenceResetKey] = useState(0);

  // 역산 탭의 교체 — 관측·가정 입력은 상대 종에 묶여 있어 자리를 바꾸면 지운다(저장본 포함)
  const swapInference = () => {
    swapSides();
    saveMatchupDraft({ inference: undefined });
    setInferenceResetKey((k) => k + 1);
  };

  const sideOf = (side: Side) => (side === "attacker" ? attacker : defender);

  // 기술 칸이 없는 탭(역산·스피드 조정)의 슬롯 카드가 공유하는 편집 콜백
  const cardActions = (side: Side) => {
    const s = sideOf(side);
    return {
      onPickPokemon: () => setPicker({ kind: "pokemon", side }),
      onClearPokemon: s.clearPokemon,
      onPickAbility: () => setPicker({ kind: "ability", side }),
      onPickItem: () => setPicker({ kind: "item", side }),
      onPickNature: () => setPicker({ kind: "nature", side }),
      onPickPoints: () => setPicker({ kind: "points", side }),
      onPickStages: () => setPicker({ kind: "stages", side }),
      onCycleSizeForm: s.cycleSizeForm,
      onCycleFormVariant: s.cycleFormVariant,
      onCycleCosmeticForm: s.cycleCosmeticForm,
      onPickCosmeticForm: () => setPicker({ kind: "cosmeticForm", side }),
      hasSamples: slotPresets.presets.length > 0,
      onOpenSamplePicker: () => setPicker({ kind: "slotPresets", side }),
      onToggleItemStolen: s.setItemStolen,
      onToggleUnburden: s.setUnburdenAssumed,
      onToggleSlowStart: s.setSlowStartOverAssumed,
      onSetStatus: s.setStatusAssumed,
    };
  };

  const attackerPokemon = attacker.slot.pokemonId ? getPokemon(attacker.slot.pokemonId) : undefined;
  const defenderPokemon = defender.slot.pokemonId ? getPokemon(defender.slot.pokemonId) : undefined;
  const attackerMove = attacker.slot.moveId ? getMove(attacker.slot.moveId) : undefined;

  // 방어측: 즉각 피드백용 물리/특수 기본 내구력 (기술/특성 보정 없이, 랭크만 반영)
  const baseBulk = useMemo(() => {
    if (!defenderPokemon) return null;
    const form = getEffectiveForm(defenderPokemon, defender.slot);
    const realStats = computeRealStats(form.baseStats, defender.slot.points, defender.slot.nature);
    const physical = computeBulkPower(realStats, "physical", { defenderStages: defender.slot.stages });
    const special = computeBulkPower(realStats, "special", { defenderStages: defender.slot.stages });
    return { physical, special, maxHp: realStats.hp };
  }, [defenderPokemon, defender.slot]);

  // Phase 6.5 §1 — "이전 턴 가정" 토글 반영. 도구 강탈 토글이 켜진 슬롯은 상대 도구를 장착한
  // 것으로, 상대 슬롯은 무도구로 계산한다(양쪽 다 켜졌으면 공격 슬롯 우선). 성묘 배율은 위력만 바꾼다.
  const { effAttackerSlot, effDefenderSlot, effMove } = useMemo(() => {
    const stealBy = attacker.slot.itemStolenFromOpponent
      ? "attacker"
      : defender.slot.itemStolenFromOpponent
        ? "defender"
        : null;
    return {
      effAttackerSlot:
        stealBy === "attacker"
          ? { ...attacker.slot, item: defender.slot.item }
          : stealBy === "defender"
            ? { ...attacker.slot, item: null }
            : attacker.slot,
      effDefenderSlot:
        stealBy === "defender"
          ? { ...defender.slot, item: attacker.slot.item }
          : stealBy === "attacker"
            ? { ...defender.slot, item: null }
            : defender.slot,
      effMove:
        attackerMove?.powerPerFaintedAlly && attackerMove.power !== null && attacker.slot.graveVisitFaintedAllies
          ? {
              ...attackerMove,
              power: faintedAllyPowerValue(attackerMove.power, attackerMove.powerPerFaintedAlly, attacker.slot.graveVisitFaintedAllies),
            }
          : attackerMove,
    };
  }, [attacker.slot, defender.slot, attackerMove]);

  // ver.1.9 가정 토글 → 계산 옵션(lib/matchupAssumptions)
  const assumeOptions = useMemo(() => assumedMatchupOptions(attacker.slot, defender.slot, effMove), [attacker.slot, defender.slot, effMove]);

  // 양쪽 다 준비되고 기술까지 골랐을 때: 정확한 결정력/내구력/판정
  const fullResult = useMemo(() => {
    if (!attackerPokemon || !defenderPokemon || !effMove) return null;
    return evaluateSlotMatchup(
      { ...effAttackerSlot, pokemonId: attackerPokemon.id },
      effMove,
      { ...effDefenderSlot, pokemonId: defenderPokemon.id },
      {
        weather: weather ?? undefined,
        field: field ?? undefined,
        multiHitCount: attacker.slot.multiHitCount,
        stockpileCount: attacker.slot.stockpileCount,
        attackerStages: attacker.slot.stages,
        defenderStages: defender.slot.stages,
        screen: defender.slot.screen,
        ...assumeOptions,
      },
    );
  }, [attackerPokemon, defenderPokemon, effAttackerSlot, effDefenderSlot, effMove, attacker.slot, defender.slot, weather, field, assumeOptions]);

  // 8.4 H7 — 셸암즈 판정·랭크 무시 안내
  const notes = useMemo(() => {
    if (!attackerPokemon || !defenderPokemon || !effMove) return [];
    return matchupNotes(
      { ...effAttackerSlot, pokemonId: attackerPokemon.id },
      effMove,
      { ...effDefenderSlot, pokemonId: defenderPokemon.id },
      fullResult,
    );
  }, [attackerPokemon, defenderPokemon, effAttackerSlot, effDefenderSlot, effMove, fullResult]);

  // ver.1.3 §4 — 상대를 아직 안 골랐을 때도(fullResult는 defenderPokemon이 있어야 나옴) 공격측
  // 정보만으로 계산 가능한 결정력은 보여준다. 상대가 이미 있으면 fullResult 쪽이 더 정확하니
  // 이 값은 안 쓴다(카드에도 defenderPokemon 없을 때만 넘긴다).
  const soloOffensePower = useMemo(() => {
    if (!attackerPokemon || !effMove) return null;
    return computeSoloOffensePower(
      { ...effAttackerSlot, pokemonId: attackerPokemon.id },
      effMove,
      {
        weather: weather ?? undefined,
        field: field ?? undefined,
        multiHitCount: attacker.slot.multiHitCount,
        stockpileCount: attacker.slot.stockpileCount,
        attackerStages: attacker.slot.stages,
        attackerHpFraction: assumeOptions.attackerHpFraction,
        abilityHpFraction: assumeOptions.abilityHpFraction,
        attackerStatus: assumeOptions.attackerStatus,
        attackerMovesLast: assumeOptions.attackerMovesLast,
        attackerTookDamageThisTurn: assumeOptions.attackerTookDamageThisTurn,
        attackerMoveFailedLastTurn: assumeOptions.attackerMoveFailedLastTurn,
        attackerStatLoweredThisTurn: assumeOptions.attackerStatLoweredThisTurn,
        critical: assumeOptions.critical,
        attackerTypeToMoveType: assumeOptions.attackerTypeToMoveType,
        extraAttackStatMultiplier: assumeOptions.extraAttackStatMultiplier,
        finalOffenseMultiplier: assumeOptions.finalOffenseMultiplier,
      },
    );
  }, [attackerPokemon, effAttackerSlot, effMove, attacker.slot, weather, field, assumeOptions]);

  // 스피드 비교(Phase 6.5 §2) — 포켓몬 둘 다 골랐으면 기술 선택과 무관하게 계산
  const speedResult = useMemo(() => {
    if (!attackerPokemon || !defenderPokemon) return null;
    return evaluateSpeedMatchup(
      { ...effAttackerSlot, pokemonId: attackerPokemon.id },
      { ...effDefenderSlot, pokemonId: defenderPokemon.id },
      {
        weather: weather ?? undefined,
        attackerUnburden: attacker.slot.unburdenAssumed,
        defenderUnburden: defender.slot.unburdenAssumed,
        attackerStatus: attacker.slot.statusAssumed,
        defenderStatus: defender.slot.statusAssumed,
        trickRoom,
        attackerStages: attacker.slot.stages,
        defenderStages: defender.slot.stages,
      },
    );
  }, [attackerPokemon, defenderPokemon, effAttackerSlot, effDefenderSlot, attacker.slot, defender.slot, weather, trickRoom]);

  return { tab, setTab, weather, setWeather, field, setField, attacker, defender, swapSides, fullResult, notes, defenderPokemon, soloOffensePower, setPicker, slotPresets, attackerMove, baseBulk, speedResult, trickRoom, setTrickRoom, inferenceResetKey, setInferenceResetKey, swapInference, cardActions, picker, sideOf, attackerPokemon };
}

/** MatchupPage의 일부 화면 — 세션(useMatchupPageState 결과)에서 필요한 값만 꺼내 쓴다 */
function MatchupPickers({ s }: { s: ReturnType<typeof useMatchupPageState> }) {
  const { picker, setPicker, sideOf, attackerPokemon, defenderPokemon, slotPresets } = s;
  return (
    <>
      {picker?.kind === "pokemon" && (
        <PokemonPickerModal
          onClose={() => setPicker(null)}
          onSelect={(pokemonId) => {
            sideOf(picker.side).setPokemon(pokemonId);
            setPicker(null);
          }}
        />
      )}

      {picker?.kind === "ability" &&
        (() => {
          const pokemon = picker.side === "attacker" ? attackerPokemon : defenderPokemon;
          if (!pokemon) return null;
          return (
            <AbilityPickerModal
              pokemon={pokemon}
              slot={sideOf(picker.side).slot}
              currentAbilityId={sideOf(picker.side).slot.ability}
              includeMegaAbilityOption
              onClose={() => setPicker(null)}
              onSelect={(abilityId) => {
                sideOf(picker.side).setAbility(abilityId);
                setPicker(null);
              }}
              onClear={() => {
                sideOf(picker.side).setAbility(null);
                setPicker(null);
              }}
            />
          );
        })()}

      {picker?.kind === "item" &&
        (() => {
          const pokemon = picker.side === "attacker" ? attackerPokemon : defenderPokemon;
          if (!pokemon) return null;
          return (
            <ItemPickerModal
              pokemon={pokemon}
              currentItemId={sideOf(picker.side).slot.item}
              onClose={() => setPicker(null)}
              onSelect={(itemId) => {
                sideOf(picker.side).setItem(itemId);
                setPicker(null);
              }}
              onClear={() => {
                sideOf(picker.side).setItem(null);
                setPicker(null);
              }}
            />
          );
        })()}

      {picker?.kind === "nature" && (
        <NaturePickerModal
          currentNatureId={sideOf(picker.side).slot.nature}
          onClose={() => setPicker(null)}
          onSelect={(natureId) => {
            sideOf(picker.side).setNature(natureId);
            setPicker(null);
          }}
          onClear={() => {
            sideOf(picker.side).setNature(null);
            setPicker(null);
          }}
        />
      )}

      {picker?.kind === "points" &&
        (() => {
          const side = picker.side;
          const pokemon = side === "attacker" ? attackerPokemon : defenderPokemon;
          if (!pokemon) return null;
          const slotState = sideOf(side);
          const form = getEffectiveForm(pokemon, slotState.slot);
          return (
            <PointsEditorModal
              pokemonName={pokemon.name}
              baseStats={form.baseStats}
              points={slotState.slot.points}
              natureId={slotState.slot.nature}
              itemId={slotState.slot.item}
              moveIds={[slotState.slot.moveId]}
              types={getEffectiveForm(pokemon, slotState.slot, { ignoreMega: true }).types}
              onClose={() => setPicker(null)}
              onChange={(stat, value) => slotState.setPoint(stat, value)}
              onStep={(stat, delta) => slotState.stepPoint(stat, delta)}
            />
          );
        })()}

      {picker?.kind === "stages" &&
        (() => {
          const side = picker.side;
          const pokemon = side === "attacker" ? attackerPokemon : defenderPokemon;
          if (!pokemon) return null;
          const slotState = sideOf(side);
          return (
            <StageEditorModal
              pokemonName={pokemon.name}
              stages={slotState.slot.stages}
              onStep={(stat, delta) => slotState.stepStage(stat, delta)}
              onReset={() => {
                BATTLE_STAT_KEYS.forEach((stat) => slotState.setStageValue(stat, 0));
              }}
              onClose={() => setPicker(null)}
            />
          );
        })()}

      {picker?.kind === "cosmeticForm" &&
        (() => {
          const side = picker.side;
          const pokemon = side === "attacker" ? attackerPokemon : defenderPokemon;
          if (!pokemon?.cosmeticForms) return null;
          const slotState = sideOf(side);
          return (
            <CosmeticFormPickerModal
              pokemonName={pokemon.name}
              forms={pokemon.cosmeticForms}
              currentFormId={slotState.slot.cosmeticForm ?? null}
              onClose={() => setPicker(null)}
              onSelect={(formId) => {
                slotState.setCosmeticForm(formId);
                setPicker(null);
              }}
            />
          );
        })()}

      {picker?.kind === "move" &&
        (() => {
          const side = sideOf(picker.side);
          const pokemon = picker.side === "attacker" ? attackerPokemon : defenderPokemon;
          if (!pokemon) return null;
          return (
            <MovePickerModal
              pokemon={pokemon}
              formVariant={side.slot.formVariant}
              currentMoveIds={picker.bulkIndex === undefined ? [side.slot.moveId] : bulkMovesOf(side.slot).map((m) => m?.moveId ?? null)}
              onClose={() => setPicker(null)}
              onSelect={(moveId) => {
                if (picker.bulkIndex === undefined) side.setMove(moveId);
                else side.setBulkMove(picker.bulkIndex, moveId);
                setPicker(null);
              }}
              onClear={() => {
                if (picker.bulkIndex === undefined) side.setMove(null);
                else side.setBulkMove(picker.bulkIndex, null);
                setPicker(null);
              }}
            />
          );
        })()}

      {picker?.kind === "slotPresets" && (
        <SlotPresetsModal
          presets={slotPresets.presets}
          slotIsFilled={sideOf(picker.side).slot.pokemonId !== null}
          onClose={() => setPicker(null)}
          onLoad={(preset) => sideOf(picker.side).loadFromPartySlot(preset.slot)}
          onRename={slotPresets.renamePreset}
          onDelete={slotPresets.deletePreset}
        />
      )}
    </>
  );
}

/** MatchupPage의 일부 화면 — 세션(useMatchupPageState 결과)에서 필요한 값만 꺼내 쓴다 */
function MatchupCalcTab({ s }: { s: ReturnType<typeof useMatchupPageState> }) {
  const { tab, weather, field, swapSides, attacker, fullResult, notes, defenderPokemon, soloOffensePower, setPicker, slotPresets, attackerMove, defender, baseBulk, speedResult } = s;
  return (
    <>
      {tab === "calc" && (
        <>
      <div className="matchup-board" style={{ background: environmentTintBackground(weather, field) }}>
        <MatchupSlotCard
          role="attacker"
          onSwapDrop={swapSides}
          label="내 포켓몬"
          slot={attacker.slot}
          offensePower={fullResult?.offensePower}
          rawOffensePower={fullResult?.rawOffensePower}
          soloOffensePower={!defenderPokemon ? soloOffensePower : undefined}
          multiHitCount={attacker.slot.multiHitCount}
          onSetMultiHitCount={attacker.setMultiHitCount}
          onPickPokemon={() => setPicker({ kind: "pokemon", side: "attacker" })}
          onClearPokemon={attacker.clearPokemon}
          onPickAbility={() => setPicker({ kind: "ability", side: "attacker" })}
          onPickItem={() => setPicker({ kind: "item", side: "attacker" })}
          onPickNature={() => setPicker({ kind: "nature", side: "attacker" })}
          onPickPoints={() => setPicker({ kind: "points", side: "attacker" })}
          onPickStages={() => setPicker({ kind: "stages", side: "attacker" })}
          onCycleSizeForm={attacker.cycleSizeForm}
          onCycleFormVariant={attacker.cycleFormVariant}
          onCycleCosmeticForm={attacker.cycleCosmeticForm}
          onPickCosmeticForm={() => setPicker({ kind: "cosmeticForm", side: "attacker" })}
          onPickMove={() => setPicker({ kind: "move", side: "attacker" })}
          hasSamples={slotPresets.presets.length > 0}
          onOpenSamplePicker={() => setPicker({ kind: "slotPresets", side: "attacker" })}
          onToggleItemStolen={attacker.setItemStolen}
          onToggleUnburden={attacker.setUnburdenAssumed}
          onToggleSlowStart={attacker.setSlowStartOverAssumed}
          onSetStatus={attacker.setStatusAssumed}
          selectedMove={attackerMove ?? undefined}
          onSetPowerCondition={attacker.setPowerCondition}
          onToggleCrit={attacker.setCritAssumed}
          onToggleTypeShift={attacker.setTypeShiftAssumed}
          critBlocked={!!fullResult?.criticalBlocked}
          onTogglePinch={attacker.setPinchAssumed}
          onSetHpPercent={attacker.setHpPercent}
          moveIsGraveVisit={!!attackerMove?.powerPerFaintedAlly}
          onSetGraveVisit={attacker.setGraveVisitFaintedAllies}
          moveIsSpitUp={!!attackerMove?.spitUpPower}
          stockpileCount={attacker.slot.stockpileCount}
          onSetStockpileCount={attacker.setStockpileCount}
        />

        <div className="matchup-verdict-row">
          <VerdictBadge
            verdict={fullResult?.verdict ?? null}
            koChance={fullResult?.koChance}
            killingRolls={fullResult?.killingRolls}
          />
        </div>

        <MatchupSlotCard
          role="defender"
          onSwapDrop={swapSides}
          label="상대 포켓몬"
          slot={defender.slot}
          bulkPhysical={baseBulk?.physical}
          bulkSpecial={baseBulk?.special}
          onPickPokemon={() => setPicker({ kind: "pokemon", side: "defender" })}
          onClearPokemon={defender.clearPokemon}
          onPickAbility={() => setPicker({ kind: "ability", side: "defender" })}
          onPickItem={() => setPicker({ kind: "item", side: "defender" })}
          onPickNature={() => setPicker({ kind: "nature", side: "defender" })}
          onPickPoints={() => setPicker({ kind: "points", side: "defender" })}
          onPickStages={() => setPicker({ kind: "stages", side: "defender" })}
          onCycleSizeForm={defender.cycleSizeForm}
          onCycleFormVariant={defender.cycleFormVariant}
          onCycleCosmeticForm={defender.cycleCosmeticForm}
          onPickCosmeticForm={() => setPicker({ kind: "cosmeticForm", side: "defender" })}
          hasSamples={slotPresets.presets.length > 0}
          onOpenSamplePicker={() => setPicker({ kind: "slotPresets", side: "defender" })}
          onToggleItemStolen={defender.setItemStolen}
          onToggleUnburden={defender.setUnburdenAssumed}
          onToggleSlowStart={defender.setSlowStartOverAssumed}
          onSetStatus={defender.setStatusAssumed}
          onToggleFullHp={defender.setFullHpAssumed}
        />
      </div>

      {((fullResult?.damageParts && baseBulk) || speedResult) && (
        <div className="matchup-result">
          {notes.length > 0 && (
            <ul className="matchup-notes">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          {fullResult?.damageParts && baseBulk && (
            <DamageRollBlock parts={fullResult.damageParts} defenseStat={fullResult.defenseStat} defenderMaxHp={baseBulk.maxHp} />
          )}
          {speedResult && (
            <div className="matchup-speed-row">
              <span className="matchup-speed-side">
                내 포켓몬 <strong>{Math.round(speedResult.attackerSpeed).toLocaleString()}</strong>
              </span>
              <Punch k={speedResult.firstMover} className="matchup-speed-verdict">
                {speedResult.firstMover === "tie"
                  ? "동속 — 선공은 랜덤"
                  : speedResult.firstMover === "attacker"
                    ? "⚡ 내 포켓몬이 먼저 움직여요"
                    : "⚡ 상대가 먼저 움직여요"}
                {speedResult.trickRoom && speedResult.firstMover !== "tie" && (
                  <span className="matchup-speed-note"> (트릭룸)</span>
                )}
              </Punch>
              <span className="matchup-speed-side">
                상대 <strong>{Math.round(speedResult.defenderSpeed).toLocaleString()}</strong>
              </span>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </>
  );
}

export function MatchupPage() {
  const session = useMatchupPageState();
  const { tab, setTab, weather, setWeather, field, setField, attacker, defender, swapSides, setPicker, inferenceResetKey, setInferenceResetKey, swapInference, cardActions, trickRoom, setTrickRoom } = session;


  return (
    <section className="matchup-page">
      <header className="matchup-page-header">
        <div>
          <h2>{TAB_LABEL[tab]}</h2>
          <p>
            {tab === "calc"
              ? "내 포켓몬과 상대 포켓몬을 고르고, 기술을 선택하면 타수 판정을 확인할 수 있습니다."
              : tab === "inference"
                ? "내가 입힌 데미지(상대 HP %)로 상대의 HP·방어 능력 포인트와 성격이 될 수 있는 범위를 추정합니다."
                : tab === "speed"
                  ? "내 포켓몬의 스피드로 어떤 포켓몬을 추월하는지 보고, 포인트를 얼마나 줘야 목표 포켓몬을 넘는지 확인합니다"
                  : "상대의 기술을 버티려면 내 포켓몬에 HP·방어(특방) 포인트를 최소 얼마나 줘야 하는지 확인합니다"}
          </p>
        </div>
        <div className="matchup-tabs tap-targets" role="tablist" aria-label="계산기 종류">
          <button type="button" role="tab" aria-selected={tab === "calc"} className={tab === "calc" ? "is-active" : undefined} onClick={() => setTab("calc")}>
            {TAB_LABEL.calc}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "inference"}
            className={tab === "inference" ? "is-active" : undefined}
            onClick={() => setTab("inference")}
          >
            {TAB_LABEL.inference}
          </button>
          <button type="button" role="tab" aria-selected={tab === "speed"} className={tab === "speed" ? "is-active" : undefined} onClick={() => setTab("speed")}>
            {TAB_LABEL.speed}
          </button>
          <button type="button" role="tab" aria-selected={tab === "bulk"} className={tab === "bulk" ? "is-active" : undefined} onClick={() => setTab("bulk")}>
            {TAB_LABEL.bulk}
          </button>
        </div>
        <EnvPicker
          weather={weather}
          onWeather={setWeather}
          field={field}
          onField={setField}
          room={trickRoom ? "트릭룸" : null}
          onRoom={(r) => setTrickRoom(r !== null)}
          mineScreen={attacker.slot.screen}
          oppScreen={defender.slot.screen}
          onMineScreen={attacker.setScreen}
          onOppScreen={defender.setScreen}
        />
      </header>

      <div key={tab} className="page-enter">
        <MatchupCalcTab s={session} />

      {tab === "inference" && (
          <DefenseInferencePanel
            key={inferenceResetKey}
            onReset={() => {
              saveMatchupDraft({ inference: undefined });
              setInferenceResetKey((k) => k + 1);
            }}
            attacker={attacker.slot}
            defender={defender.slot}
            weather={weather}
            field={field}
            onSwapDrop={swapInference}
            defenderActions={{
              onPickPokemon: () => setPicker({ kind: "pokemon", side: "defender" }),
              onClear: defender.clearPokemon,
              onCycleFormVariant: defender.cycleFormVariant,
              onCycleSizeForm: defender.cycleSizeForm,
            }}
            attackerCard={
              <MatchupSlotCard
                role="attacker"
                onSwapDrop={swapInference}
                label="내 포켓몬"
                slot={attacker.slot}
                hideMoveSlot
                hideTurnAssumptions
                {...cardActions("attacker")}
              />
            }
          />
        )}

        {tab === "speed" && (
          <SpeedTablePanel
            slot={attacker.slot}
            weather={weather}
            field={field}
            card={(statusExtra) => <MatchupSlotCard role="attacker" label="내 포켓몬" slot={attacker.slot} hideMoveSlot hideTurnAssumptions statusExtra={statusExtra} {...cardActions("attacker")} />}
          />
        )}

        {tab === "bulk" && (
          <BulkAdjustPanel
            slot={attacker.slot}
            opponent={defender.slot}
            weather={weather}
            field={field}
            myCard={<MatchupSlotCard role="attacker" onSwapDrop={swapSides} label="내 포켓몬" slot={attacker.slot} hideMoveSlot hideTurnAssumptions {...cardActions("attacker")} />}
            opponentCard={
              <MatchupSlotCard
                role="attacker"
                swapRole="defender"
                onSwapDrop={swapSides}
                label="상대 포켓몬"
                slot={defender.slot}
                hideTurnAssumptions
                bulkMoves={{
                  moves: bulkMovesOf(defender.slot),
                  onPick: (index) => setPicker({ kind: "move", side: "defender", bulkIndex: index }),
                  onSetHits: defender.setBulkHits,
                }}
                selectedMoves={bulkMovesOf(defender.slot).flatMap((m) => (m && getMove(m.moveId)) || [])}
                onSetPowerCondition={defender.setPowerCondition}
                onTogglePinch={defender.setPinchAssumed}
                onToggleTypeShift={defender.setTypeShiftAssumed}
                onSetHpPercent={defender.setHpPercent}
                {...cardActions("defender")}
              />
            }
          />
        )}

      </div>

      <MatchupPickers s={session} />
    </section>
  );
}
