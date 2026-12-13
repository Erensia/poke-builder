---
title: "8.3 D3-fix-92 구현: moves.json 4항목과 시험 123 작성 시 함정"
author: Erensia
date: 2026-12-07
branch: feature/8.3-d3-fix92-two-move-data
cost: { minutes: 6, tokens: 125980 }
touches:
  - scripts/battle-ai-scenarios/123-ver83-d3fix92.mjs
  - docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/fix설계/8.3-D3-fix92-하바네로셸암즈설계.md
---

## Decided
fix-92는 코드 변경 없이 `moves.json`만 고친다(하바네로엑기스 accuracy null, 셸암즈 독 20%+문구, 트릭룸·코트체인지 accuracy null). 검수 패치 `fix92-review-patch-field.diff`를 `git apply`로 그대로 적용했다. 시험은 `123-ver83-d3fix92.mjs`를 먼저 쓰고 현행에서 실패를 확인한 뒤 패치했다.

## Tried and ruled out
시험에서 `data.getAllMoves()`는 없다(데이터 불변식은 `readFileSync`로 moves.json을 직접 읽는다). 상대 행동을 `방어`로 하려면 helper의 기술 목록이 아니라 plan의 b 항목에 넣어야 한다(3b가 이 때문에 거짓 실패).

## Watch out
측정은 `SERIAL=1 verify.sh`를 `run_in_background`로 한 번만 돌린다(약 30분). 예상은 regress 200·20000·ai60만 변경.
