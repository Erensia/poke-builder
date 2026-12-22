import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSlotSwapDnd } from "../hooks/useSlotSwapDnd";
import { getAbility, getMove, getPokemon } from "../lib/data";
import { getEffectiveForm } from "../lib/pokemonForm";
import { inferCombined } from "../lib/combinedInference";
import {
  DEFENSE_ABILITY_CANDIDATES,
  TOXIC_ID,
  ITEM_END_TURN_IDS,
  type InferenceInput,
  type InferenceObservation,
} from "../lib/defenseInference";
import { ATTACK_ABILITY_CANDIDATES, ATTACK_ITEM_CANDIDATES, type AttackInferenceInput, type AttackObservation } from "../lib/attackInference";
import {
  NEUTRAL_SPEED_CONDITIONS,
  SPEED_ABILITY_CANDIDATES,
  type SpeedConditions,
  type SpeedInferenceInput,
} from "../lib/speedInference";
import { computeRealStats } from "../lib/statCalculator";
import { loadMatchupDraft, saveMatchupDraft } from "../lib/storage";
import { restoreInference, type ObservationRow, type RowKind } from "../lib/inferenceDraft";
import {
  hitsOf,
  megaOf,
  parseHp,
  parsePercent,
  followValue,
  followRows,
  relevantAbilities,
  midOf,
  type DefenseInferencePanelProps,
} from "./defenseInferenceHelpers";
import { buildAttackInput, buildDefenseInput, buildSpeedInput, rowMessageOf } from "./defenseInferenceCalc";

/** DefenseInferencePanel의 상태·핸들러 — 화면(JSX)이 쓰는 값만 돌려준다 */
export function useDefenseInferenceState({
  attackerCard,
  attacker,
  defender,
  defenderActions,
  onSwapDrop,
  weather,
  field,
  onReset,
}: DefenseInferencePanelProps) {
  const { dropProps, dragProps, dragOverClass } = useSlotSwapDnd("defender", onSwapDrop);
  const [saved] = useState(() => restoreInference(loadMatchupDraft().inference));
  const [rows, setRows] = useState<ObservationRow[]>(saved.rows);
  const [nextId, setNextId] = useState(saved.rows.length + 1);
  const [movePickerRow, setMovePickerRow] = useState<number | null>(null);
  const [abilityId, setAbilityId] = useState<string>(saved.abilityId);
  const [itemId, setItemId] = useState<string>(saved.itemId);
  const [defStage, setDefStage] = useState(saved.defStage);
  const [spdStage, setSpdStage] = useState(saved.spdStage);
  const [tolerant, setTolerant] = useState(saved.tolerant);
  // 내가 받은 데미지 관측용 가정(3.1 C2-b) — 상대 공격 보정 특성·도구, 상대 공격·특공 랭크, 상대 화상
  const [atkAbilityId, setAtkAbilityId] = useState<string>(saved.atkAbilityId);
  const [atkItemId, setAtkItemId] = useState<string>(saved.atkItemId);
  const [atkStage, setAtkStage] = useState(saved.atkStage);
  const [spaStage, setSpaStage] = useState(saved.spaStage);
  const [oppBurned, setOppBurned] = useState(saved.oppBurned);
  const [oppSlowStartOver, setOppSlowStartOver] = useState(saved.oppSlowStartOver);
  // 상대 실수치(8.2 I1) — 자이로볼·일렉트릭볼은 상대 스피드, 속임수(입힌 데미지)는 상대 공격이 있어야 역산한다
  const [oppSpeed, setOppSpeed] = useState(saved.oppSpeed);
  const [oppAttack, setOppAttack] = useState(saved.oppAttack);
  const opponentSpeed = parseHp(oppSpeed) || undefined;
  const opponentAttack = parseHp(oppAttack) || undefined;
  // 벽은 위쪽 "내 쪽/상대 쪽 스크린" 선택기 값 — 입힌 데미지는 상대 쪽, 받은 데미지는 내 쪽
  const screen = defender.screen ?? "";
  const myScreen = attacker.screen ?? "";

  useEffect(() => {
    saveMatchupDraft({
      inference: { rows, abilityId, itemId, defStage, spdStage, tolerant, atkAbilityId, atkItemId, atkStage, spaStage, oppBurned, oppSlowStartOver, oppSpeed, oppAttack } satisfies ReturnType<typeof restoreInference>,
    });
  }, [rows, abilityId, itemId, defStage, spdStage, tolerant, atkAbilityId, atkItemId, atkStage, spaStage, oppBurned, oppSlowStartOver, oppSpeed, oppAttack]);

  const attackerPokemon = attacker.pokemonId ? getPokemon(attacker.pokemonId) : undefined;
  const defenderPokemon = defender.pokemonId ? getPokemon(defender.pokemonId) : undefined;
  // 메가폼은 관측 줄마다 이 화면 안에서만 고른다(공유 슬롯·메가스톤 도구와 무관). 종이 바뀌어 없는 폼이면 메가 전으로 본다.
  const megas = defenderPokemon?.megaEvolutions;
  const defenderForm = defenderPokemon ? getEffectiveForm(defenderPokemon, { ...defender, item: null, activeMegaForm: undefined }) : undefined;

  const abilityOptions = defenderPokemon ? relevantAbilities(defenderPokemon, DEFENSE_ABILITY_CANDIDATES) : [];
  // 종이 바뀌면 그 종이 가질 수 없는 특성 가정은 자동으로 해제
  const activeAbilityId = abilityOptions.includes(abilityId) ? abilityId : "";
  const atkAbilityOptions = defenderPokemon ? relevantAbilities(defenderPokemon, ATTACK_ABILITY_CANDIDATES) : [];
  const activeAtkAbilityId = atkAbilityOptions.includes(atkAbilityId) ? atkAbilityId : "";
  // 종 한정 도구(전기구슬)는 그 종일 때만 후보 — 종이 바뀌면 가정 해제
  const atkItemOptions = ATTACK_ITEM_CANDIDATES.filter((i) => !i.attackStatMultiplierForSpecies || (!!defender.pokemonId && i.attackStatMultiplierForSpecies.speciesIds.includes(defender.pokemonId)));
  const activeAtkItemId = atkItemOptions.some((i) => i.id === atkItemId) ? atkItemId : "";
  // 내 포켓몬(받는 쪽)의 실제 최대 HP — 내가 받은 데미지 줄의 "맞기 전 HP" 기본값·검사 안내에 쓴다
  const myMaxHp = attackerPokemon ? computeRealStats(getEffectiveForm(attackerPokemon, attacker).baseStats, attacker.points, attacker.nature).hp : null;

  function updateRow(id: number, patch: Partial<ObservationRow>) {
    setRows((prev) => {
      const index = prev.findIndex((r) => r.id === id);
      if (index < 0) return prev;
      const next = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
      // 메가진화는 되돌릴 수 없다(3.1 L1-a): 이 줄을 메가 후로 고르면 뒤의 모든 줄도 같은 메가 후 폼으로 맞춘다
      if (patch.megaForm) for (let j = index + 1; j < next.length; j++) next[j] = { ...next[j], megaForm: patch.megaForm };
      // 메가스톤을 들고 있으니 도구 효과(먹다남은음식·자뭉열매)는 모든 줄에서 끈다
      if (patch.megaForm) for (let j = 0; j < next.length; j++) next[j] = { ...next[j], endTurn: next[j].endTurn.filter((id) => !ITEM_END_TURN_IDS.includes(id)) };
      return patch.after !== undefined || patch.endTurn !== undefined || patch.megaForm ? followRows(prev, next) : next;
    });
  }

  /** 가장 가까운 선후공 줄의 조건 — 새 선후공 줄이 이어받는다(턴마다 크게 안 바뀌는 조건이 많아서) */
  const lastSpeedCond = () => [...rows].reverse().find((r) => r.kind === "speed")?.cond ?? NEUTRAL_SPEED_CONDITIONS;

  function addRow() {
    const last = rows[rows.length - 1];
    // 메가진화는 되돌릴 수 없어서 새 줄은 직전 줄의 폼을 이어받는다
    setRows([
      ...rows,
      {
        id: nextId,
        kind: last?.kind ?? "dealt",
        moveId: null,
        critical: false,
        hits: "",
        before: last?.kind === "speed" ? "" : last ? followValue(last) : "100",
        after: "",
        endTurn: [],
        megaForm: last ? megaOf(last, megas) : "",
        first: "me",
        cond: lastSpeedCond(),
      },
    ]);
    setNextId(nextId + 1);
  }

  /** 줄 종류를 바꾸면 고른 기술(다른 포켓몬의 기술)·값 입력을 비운다 — 받은 데미지는 맞기 전 HP를 내 최대 HP로 채워 둔다 */
  function changeKind(id: number, kind: RowKind) {
    updateRow(id, {
      kind,
      moveId: null,
      hits: "",
      endTurn: [],
      before: kind === "received" ? String(myMaxHp ?? "") : kind === "speed" ? "" : "100",
      after: "",
      cond: lastSpeedCond(),
    });
  }

  function updateCond(id: number, patch: Partial<SpeedConditions>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, cond: { ...r.cond, ...patch } } : r)));
  }

  function removeRow(id: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  }

  // 완성된 줄(기술 + 두 %)만 계산에 넣는다
  const complete = useMemo(() => {
    const out: { row: ObservationRow; obs: InferenceObservation }[] = [];
    const defenderMegas = defender.pokemonId ? getPokemon(defender.pokemonId)?.megaEvolutions : undefined;
    for (const row of rows) {
      if (row.kind !== "dealt") continue;
      const move = row.moveId ? getMove(row.moveId) : undefined;
      const before = parsePercent(row.before);
      const after = parsePercent(row.after);
      if (move && before !== null && after !== null) out.push({ row, obs: { move, critical: row.critical, before, after, hits: hitsOf(row), endTurn: row.endTurn, megaForm: megaOf(row, defenderMegas) || undefined } });
    }
    return out;
  }, [rows, defender.pokemonId]);

  // 완성된 "내가 받은 데미지" 줄(상대 기술 + 내 HP 두 수치)
  const completeReceived = useMemo(() => {
    const out: { row: ObservationRow; obs: AttackObservation }[] = [];
    const opponentMegas = defender.pokemonId ? getPokemon(defender.pokemonId)?.megaEvolutions : undefined;
    for (const row of rows) {
      if (row.kind !== "received") continue;
      const move = row.moveId ? getMove(row.moveId) : undefined;
      const hpBefore = parseHp(row.before);
      const hpAfter = parseHp(row.after);
      if (move && hpBefore !== null && hpAfter !== null) {
        out.push({ row, obs: { move, critical: row.critical, hpBefore, hpAfter, hits: hitsOf(row), megaForm: megaOf(row, opponentMegas) || undefined } });
      }
    }
    return out;
  }, [rows, defender.pokemonId]);

  // 어느 종류 줄에서든 쓰인 메가폼 — 세 역산 모두에 넘겨 메가 전·후 비교(3.1 L1-b)를 같은 폼 목록으로 만든다. 문자열 키로 만들어 값이 같으면 배열도 그대로 둔다
  const megaKey = [...new Set(rows.map((r) => megaOf(r, megas)).filter(Boolean))].join("|");
  const viewMegaForms = useMemo(() => (megaKey ? megaKey.split("|") : []), [megaKey]);

  const input = useMemo<InferenceInput | null>(
    () => buildDefenseInput({ attacker, defender, complete, activeAbilityId, itemId, weather, field, screen, defStage, spdStage, tolerant, viewMegaForms, opponentSpeed, opponentAttack }),
    [attacker, defender, complete, activeAbilityId, itemId, weather, field, screen, defStage, spdStage, tolerant, viewMegaForms, opponentSpeed, opponentAttack],
  );

  const anyMega = complete.some((c) => c.obs.megaForm);
  const rowIdsByObservation = complete.map((c) => rows.indexOf(c.row) + 1);

  // 상대 공격(특공) 역산(3.1 C2-b) — 내 포켓몬이 맞는 쪽, 상대가 때리는 쪽
  const anyMegaReceived = completeReceived.some((c) => c.obs.megaForm);
  const attackInput = useMemo<AttackInferenceInput | null>(
    () => buildAttackInput({ attacker, defender, completeReceived, anyMegaReceived, activeAtkAbilityId, atkItemId: activeAtkItemId, atkStage, spaStage, oppBurned, oppSlowStartOver, weather, field, myScreen, viewMegaForms, opponentSpeed }),
    [attacker, defender, completeReceived, anyMegaReceived, activeAtkAbilityId, activeAtkItemId, atkStage, spaStage, oppBurned, oppSlowStartOver, weather, field, myScreen, viewMegaForms, opponentSpeed],
  );
  // 상대 스피드 역산(3.1 C2-c) — 선후공 줄은 항상 완성(누가 먼저만 고르면 됨). 조건은 줄마다 다르다.
  const speedRows = useMemo(() => rows.filter((r) => r.kind === "speed"), [rows]);
  const speedAbilityOptions = defenderPokemon ? relevantAbilities(defenderPokemon, SPEED_ABILITY_CANDIDATES) : [];
  const myQuickFeet = getAbility(attacker.ability ?? "")?.speedMultiplierWhenStatused !== undefined;
  const anyMegaSpeed = speedRows.some((r) => megaOf(r, megas));
  const speedInput = useMemo<SpeedInferenceInput | null>(
    () => buildSpeedInput({ attacker, defender, speedRows, myQuickFeet, weather, field, viewMegaForms }),
    [attacker, defender, speedRows, weather, field, viewMegaForms, myQuickFeet],
  );

  // 계산이 무거울 수 있어(물리+특수 관측이 함께면 수십만 후보) 입력은 즉시 반영하고 결과만 뒤따라 그린다.
  // 방어·공격·스피드는 같이 계산해 성격을 공유하고 포인트 합계(66)를 따진다(3.1 C2-b·C2-c 결합).
  const deferredInput = useDeferredValue(input);
  const deferredAttackInput = useDeferredValue(attackInput);
  const deferredSpeedInput = useDeferredValue(speedInput);
  const combined = useMemo(
    () => inferCombined(deferredInput, deferredAttackInput, deferredSpeedInput),
    [deferredInput, deferredAttackInput, deferredSpeedInput],
  );
  const result = combined.defense;
  const attackResult = combined.attack;
  const speedResult = combined.speed;
  const pending = input !== deferredInput;
  const attackPending = attackInput !== deferredAttackInput;
  const speedPending = speedInput !== deferredSpeedInput;
  const receivedRowNos = completeReceived.map((c) => rows.indexOf(c.row) + 1);
  const speedRowNos = speedRows.map((r) => rows.indexOf(r) + 1);
  const hasReceivedRows = rows.some((r) => r.kind === "received");
  const hasDealtRows = rows.some((r) => r.kind === "dealt");

  /** 맹독 경과 턴(1~15, 0이면 해제) — 맹독 id는 `toxic<n>`이라 다른 효과와 따로 갈아 끼운다 */
  function setToxicTurn(row: ObservationRow, n: number) {
    updateRow(row.id, { endTurn: [...row.endTurn.filter((x) => !TOXIC_ID.test(x)), ...(n > 0 ? [`toxic${n}`] : [])] });
  }

  // 입력이 필요한 기술을 골랐을 때만 상대 실수치 칸을 보인다 — 채우기는 같은 상대의 스피드·공격 역산 결과 범위의 가운데
  const rowMove = (r: ObservationRow) => (r.moveId ? getMove(r.moveId) : undefined);
  const needsSpeed = rows.some((r) => r.kind !== "speed" && !!(rowMove(r)?.gyroBallPower || rowMove(r)?.electroBallPower));
  const needsAttack = rows.some((r) => r.kind === "dealt" && !!rowMove(r)?.usesTargetAttackStat);
  const fillSpeed = midOf(speedResult?.realSpe);
  const fillAttack = midOf(attackResult?.realAtk);
  const messageCtx = { complete, completeReceived, speedRows, result, pending, attackResult, attackPending, speedResult, speedPending, myMaxHp };
  const rowMessage = (row: ObservationRow) => rowMessageOf(row, messageCtx);

  return { weather, field, attackerCard, defenderPokemon, defenderForm, dragOverClass, dropProps, defenderActions, dragProps, defender, hasDealtRows, activeAbilityId, setAbilityId, anyMega, abilityOptions, itemId, setItemId, defStage, setDefStage, spdStage, setSpdStage, tolerant, setTolerant, hasReceivedRows, activeAtkAbilityId, setAtkAbilityId, anyMegaReceived, atkAbilityOptions, atkItemOptions, activeAtkItemId, atkItemId, setAtkItemId, atkStage, setAtkStage, spaStage, setSpaStage, oppBurned, setOppBurned, oppSlowStartOver, setOppSlowStartOver, rows, rowMessage, megas, attackerPokemon, changeKind, updateRow, setMovePickerRow, removeRow, setToxicTurn, updateCond, speedAbilityOptions, anyMegaSpeed, myQuickFeet, addRow, onReset, myMaxHp, pending, attackPending, speedPending, result, attackResult, speedResult, rowIdsByObservation, receivedRowNos, combined, speedRowNos, complete, myScreen, movePickerRow, attacker, oppSpeed, setOppSpeed, oppAttack, setOppAttack, needsSpeed, needsAttack, fillSpeed, fillAttack };
}
