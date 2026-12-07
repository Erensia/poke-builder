---
title: "8.3 D3-fix-93 구현: 강제 교체 조건에 hitSubstitute 한 줄, 시험 124 작성 요령"
author: Erensia
date: 2026-12-07
branch: feature/8.3-d3-fix93-forcedswitch-substitute
cost: { minutes: 4, tokens: 35163 }
touches:
  - "\"docs/00_\\352\\270\\260\\355\\232\\215\\353\\254\\270\\354\\204\\234/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-\\354\\240\\204\\354\\210\\230\\352\\262\\200\\354\\210\\230/fix\\354\\204\\244\\352\\263\\204/8.3-D3-fix92-\\355\\225\\230\\353\\260\\224\\353\\204\\244\\353\\241\\234\\354\\205\\270\\354\\225\\224\\354\\246\\210\\354\\204\\244\\352\\263\\204.md\""
  - scripts/battle-ai-scenarios/123-ver83-d3fix92.mjs
  - scripts/verify-kit/baseline/ai60.out
  - scripts/verify-kit/baseline/regress20000.out
  - scripts/verify-kit/verify.sh
  - src/data/moves.json
  - src/lib/battle/runTurn.ts
---

## Decided
드래곤테일·배대뒤치기가 대타를 맞히면 끌어내지 않는다: `runTurn.ts` forceTargetSwitch 조건에 `!action.hitSubstitute` 한 줄. `blockedBySubstituteMoveName`은 대타가 기술을 통째로 막았을 때만 채워져 데미지 기술 적중은 못 거른다(두 필드는 배타적). 다중 타격 강제 교체 기술이 없어 `bodyHitAfterSubstitute`는 보지 않았다.

## Tried and ruled out
`hitReachedBody`를 재사용하는 안: 변화기(울부짖기·날려버리기)를 category로 걸러 버려 안 맞다.

## Watch out
측정은 설계 예측과 같았다(regress 20000만 변경, 턴 −59, regress 200·ai60 불변). 시험 124는 1턴 대타출동 → 2턴 공격, 교체 수는 `result.switches.length`로 센다.
