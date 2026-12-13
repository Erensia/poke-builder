---
title: "원격의 접촉 제거는 직접 쓴 기술에만 먹히고 잠꼬대 호출과 평가기에서는 빠진다"
author: Erensia
date: 2026-12-07
branch: dev
cost: { minutes: 3, tokens: 57971 }
id: l-31d21db1
scope: repo
status: active
src: agent
touches:
  - scripts/battle-ai-scenarios/10-ver19-engine.mjs
  - scripts/battle-ai-scenarios/128-ver83-d3fix97.mjs
  - scripts/verify-kit/baseline/matchup-hash600k.out
  - scripts/verify-kit/baseline/regress20000.out
  - scripts/verify-kit/verify.sh
  - src/components/MatchupPage.tsx
  - src/data/abilities.json
---

## Decided
- fix-98 설계(검수 대기): 접촉 제거를 평가기·AI·엔진이 함께 지나는 한 곳에서 처리하고, 호출 기술로 바뀐 뒤에도 지운다.

In the code: `src/lib/moveContext.ts` `resolveMoveContext`, `src/lib/battle/preHitEffects.ts`의 `movesIgnoreContact`, `src/lib/battle/finishTurn.ts` `applyLeechSeedDamage`.

## Tried and ruled out
- 매직가드 × 해감액을 전 경로 문제로 보기: 흡수 기술과 힘흡수는 이미 맞고 씨뿌리기만 틀리다(실행 확인).
- 접촉 제거 대상에 펀치글러브·방호패드 넣기: 데이터에 없다.

## Watch out
- 기술을 갈아끼우는 특성 처리는 잠꼬대·흉내쟁이가 그 뒤에 기술을 바꾸면 무효가 된다.
- Showdown 소스에서 접촉 삭제를 찾을 때 정규식이 `flags['contact']`를 놓치기 쉽다. `data/*.ts`를 직접 grep한다.
