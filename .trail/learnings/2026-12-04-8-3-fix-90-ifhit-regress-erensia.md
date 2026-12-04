---
title: "8.3 fix-90 검수 반영: 추억의선물 ifHit와 데이터 필드의 regress 해시"
author: Erensia
date: 2026-12-04
branch: dev
cost: { minutes: 2, tokens: 44320 }
touches:
  - docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/8.3-D3-fix90-추억의선물설계-검수.md
  - docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/fix설계/8.3-D3-fix90-추억의선물설계.md
---

## Decided
- fix-90(추억의선물은 닿았을 때만 기절)은 사용자 결정 D1=A: 습기 차이까지 포함. 확정 구현안은 설계서 §3-A와 fix90-review-patch-damp.diff(6파일).

## Tried and ruled out
- 설계서 초안의 hitResolution.ts에서 c.opponentEffectsBlocked 사용: HitCtx에 없어 resolveAction.ts에서 전달해야 한다.
- 프로브에서 상대가 같은 턴에 대타·흰안개를 쓰는 장면: 빠른 쪽이 먼저 때려 막힘을 재지 못한다. 앞 턴에 세운다.

## Watch out
- regress 로그는 기술 객체를 직렬화한다. moves.json에 필드만 더해도 해시가 바뀐다(fix-90: 450판 중 427판이 로그만). 데이터만 바꾼 실행과 비교해 동작 변화를 가른다.
