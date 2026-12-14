/**
 * 매치업 결과에 붙는 안내 문구 — 셸암즈가 어느 판정인지, 천진·랭크 무시 기술이 어느 랭크를 지우는지(8.4 H7).
 * 계산 규칙은 새로 만들지 않는다. 결과 객체에 필드를 더하면 `matchup-hash` 기준 출력이 바뀌어 화면용 함수를 따로 둔다.
 */
import type { StatStages } from "../types/battleStats";
import type { Move } from "../types/move";
import { resolveEffectiveDefenderAbility } from "./abilityModifiers";
import { shellSideArmCategory } from "./battlePower";
import { getAbility, getPokemon } from "./data";
import { iGa } from "./josa";
import { STAT_LABELS } from "./statLabels";
import type { EvaluatorSlot, evaluateSlotMatchup } from "./matchupEvaluator";
import { getEffectiveForm } from "./pokemonForm";
import { computeRealStats } from "./statCalculator";

type NoteSlot = EvaluatorSlot & { stages: StatStages };

export function matchupNotes(
  attacker: NoteSlot,
  move: Move,
  defender: NoteSlot,
  result: ReturnType<typeof evaluateSlotMatchup>,
): string[] {
  const defenseKey = result?.damageParts?.defenseKey;
  if (!defenseKey) return [];
  const notes: string[] = [];
  let category = move.category;

  if (move.dynamicCategoryByHigherDamage) {
    category = defenseKey === "def" ? "physical" : "special";
    // 동점 확인 입력은 평가기와 같게 — 랭크는 천진을 반영하기 전 원래 값(8.3 B4)
    const stats = (slot: NoteSlot) => {
      const form = getEffectiveForm(getPokemon(slot.pokemonId)!, slot);
      return { form, real: computeRealStats(form.baseStats, slot.points, slot.nature) };
    };
    const a = stats(attacker);
    const tie = shellSideArmCategory(a.real, stats(defender).real, a.form.types, move, { attackerStages: attacker.stages, defenderStages: defender.stages }) === "tie";
    notes.push(
      tie
        ? "셸암즈: 물리·특수가 같아요(배틀에서는 반반). 물리로 계산"
        : `셸암즈: ${category === "physical" ? "물리" : "특수"} 판정으로 계산`,
    );
  }

  const attackerAbility = attacker.ability ? getAbility(attacker.ability) : undefined;
  const defenderAbility = resolveEffectiveDefenderAbility(attackerAbility, defender.ability ? getAbility(defender.ability) : undefined);
  const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

  // 랭크는 계산이 실제로 읽는 능력치만 적는다(공격 쪽 순서는 battlePower.resolveAttackStat과 같다)
  if (defenderAbility?.ignoresOpponentStatStagesInDamage) {
    const key = move.usesTargetAttackStat ? "atk" : (move.offensiveStatOverride ?? (category === "physical" ? "atk" : "spa"));
    const stage = (move.usesTargetAttackStat ? defender : attacker).stages[key];
    const name = `${move.usesTargetAttackStat ? "상대 " : ""}${STAT_LABELS[key]}`;
    if (stage) notes.push(`상대의 ${defenderAbility.name}${iGa(defenderAbility.name)} ${name} 랭크(${signed(stage)})를 무시해요`);
  }

  // 기술과 특성이 겹치면 같은 랭크라 기술 쪽 한 줄만
  const ignorer = move.ignoresDefenderStatStagesInDamage
    ? move.name
    : attackerAbility?.ignoresOpponentStatStagesInDamage
      ? attackerAbility.name
      : null;
  const stage = defender.stages[defenseKey];
  if (ignorer && stage) notes.push(`${ignorer}${iGa(ignorer)} 상대 ${STAT_LABELS[defenseKey]} 랭크(${signed(stage)})를 무시해요`);
  return notes;
}
