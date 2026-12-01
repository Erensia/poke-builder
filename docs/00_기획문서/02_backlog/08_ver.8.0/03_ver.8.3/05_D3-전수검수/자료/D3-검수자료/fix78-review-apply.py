# 사용: python3 apply78.py <repo> [A][B][C]  — A=E9-03, B=E9-04, C=E9-05 (fix-78 검수 임시 패치)
import sys
R, parts = sys.argv[1], sys.argv[2]
def ed(p, pairs):
    f = f"{R}/{p}"; s = open(f).read()
    for o, n in pairs:
        assert s.count(o) == 1, (p, o[:60]); s = s.replace(o, n)
    open(f, "w").write(s)
if "A" in parts:
    ed("src/lib/battle/mirroredEffects.ts", [('if (effect.volatile === "attract" || effect.volatile === "taunt" || effect.volatile === "torment") {\n        const targetItem = effect.target',
        'if (effect.volatile === "attract" || effect.volatile === "taunt" || effect.volatile === "torment" || effect.volatile === "healBlock") {\n        const targetItem = effect.target')])
    ed("src/lib/battle/fling.ts", [('["attract", "taunt", "torment", "encore", "disable"] as const', '["attract", "taunt", "torment", "encore", "disable", "healBlock"] as const')])
if "B" in parts:
    ed("src/lib/battle/mirroredEffects.ts", [
        ('''      c.defender.currentItemId = null;
      c.defender.choiceLockedMoveId = undefined;
    } else if (c.effectiveMove.eatsTargetBerry''', '''      c.defender.currentItemId = null;
      c.defender.choiceLockedMoveId = undefined;
      // fix-78 E9-04: 훔친 생명의구슬 반동(Showdown lifeorb.onAfterMoveSecondarySelf는 훔친 뒤에 돈다)
      if (item.selfRecoilFractionOfMaxHp && c.isDamaging && !c.attackerAbility?.negatesIndirectDamage) {
        c.itemRecoilDamage = Math.floor(c.attacker.maxHp * item.selfRecoilFractionOfMaxHp);
        c.attacker.currentHp = Math.max(0, c.attacker.currentHp - c.itemRecoilDamage);
        c.itemRecoilItemName = item.name;
      }
    } else if (c.effectiveMove.eatsTargetBerry'''),
        ('  liquidOozeDamage: number;\n  liquidOozeAbilityName: string | undefined;\n', '  liquidOozeDamage: number;\n  liquidOozeAbilityName: string | undefined;\n  itemRecoilDamage: number;\n  itemRecoilItemName: string | undefined;\n'),
        ('  c.liquidOozeDamage = 0;\n', '  c.liquidOozeDamage = 0;\n  c.itemRecoilDamage = 0;\n  c.itemRecoilItemName = undefined;\n'),
        ('liquidOozeAbilityName: c.liquidOozeAbilityName, strengthSapFailed: c.strengthSapFailed,', 'liquidOozeAbilityName: c.liquidOozeAbilityName, strengthSapFailed: c.strengthSapFailed, itemRecoilDamage: c.itemRecoilDamage, itemRecoilItemName: c.itemRecoilItemName,')])
    ed("src/lib/battle/resolveAction.ts", [('  c.liquidOozeAbilityName ??= mirrorResult.liquidOozeAbilityName;\n', '  c.liquidOozeAbilityName ??= mirrorResult.liquidOozeAbilityName;\n  c.itemRecoilDamage ||= mirrorResult.itemRecoilDamage;\n  c.itemRecoilItemName ??= mirrorResult.itemRecoilItemName;\n')])
if "C" in parts:
    ed("src/lib/battle/fling.ts", [('import { NO_STATUS_CONDITION }', 'import { getMove } from "@/lib/data";\nimport { NO_STATUS_CONDITION }'),
        ('''  return berry;
}''', '''  // fix-78 E9-05: 과사열매 — PP 0인 기술 먼저, 없으면 PP가 줄어든 첫 기술에 +N(최대 PP 한도)
  if (item.restoresPpOnZero) {
    const ids = Object.keys(fighter.remainingPp); // 기술 슬롯 순서(createFighterState·변신이 같은 순서로 채운다)
    const maxOf = (id: string) => (fighter.transformed ? Math.min(5, getMove(id)?.pp ?? 5) : (getMove(id)?.pp ?? 0)); // 변신 중 최대 PP는 5(state.ts 변신과 같은 규칙)
    const id = ids.find((m) => fighter.remainingPp[m] === 0) ?? ids.find((m) => fighter.remainingPp[m] < maxOf(m));
    if (id) {
      const before = fighter.remainingPp[id];
      fighter.remainingPp[id] = Math.min(maxOf(id), before + item.restoresPpOnZero);
      berry.restoredPp = { moveName: getMove(id)?.name ?? id, amount: fighter.remainingPp[id] - before };
    }
  }
  return berry;
}''')])
    ed("src/types/battle.ts", [('curedConfusion?: boolean };', 'curedConfusion?: boolean; restoredPp?: { moveName: string; amount: number } };')])
if "D" in parts:  # (검수 추가) 나쁜손버릇이 구슬을 가져가면 반동 없음
    ed("src/lib/battle/hitResolution.ts", [('    c.attackerItem?.selfRecoilFractionOfMaxHp &&\n    !c.sheerForceAbilityName &&',
        '    c.attackerItem?.selfRecoilFractionOfMaxHp &&\n    c.attacker.currentItemId === c.attackerItem.id && // 나쁜손버릇이 가져갔으면 반동 없음(SD: 반동은 기술 뒤 그때 지닌 도구로 판정)\n    !c.sheerForceAbilityName &&')])
