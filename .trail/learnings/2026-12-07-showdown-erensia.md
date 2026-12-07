---
title: "Showdown 대조 스크립트는 윈도우에서 파일 주소를 고쳐야 돌고, 기준값은 검수 패치 측정치와 그대로 일치했다"
author: Erensia
date: 2026-12-07
branch: feat/8.3-d3-fix97
cost: { minutes: 1, tokens: 0 }
id: l-b63e949f
scope: repo
status: active
src: agent
touches:
  - scripts/battle-ai-scenarios/128-ver83-d3fix97.mjs
  - scripts/verify-kit/verify.sh
  - src/lib/matchupEvaluator.ts
---

## Decided
- fix-97은 재검수 권고 패치를 그대로 적용하고 주석·미사용 함수만 정리했다. 해시 3종이 재검수 예측과 정확히 같았다.

In the code: `scripts/battle-ai-scenarios/128-ver83-d3fix97.mjs`, `scripts/verify-kit/verify.sh`, `src/lib/matchupEvaluator.ts`의 `extraAttackStatMultiplier`, PR #598.

## Watch out
- 다른 환경에서 만든 `fix97-rr-run.mjs`는 `"file://" + ROOT`라 윈도우에서는 `file:///`로 바꾼 사본을 써야 한다.
- Showdown 빌드는 `~/showdown-ref`를 `showdown-build.cjs`로 변환하면 된다.
- 로컬 `.gitignore`의 커밋 안 된 수정이 `.trail/`을 무시해 학습 노트가 `git status`에 안 보인다. 커밋하려면 `git add -f`.
