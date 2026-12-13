---
title: "8.3 fix-94 설계: 반격 별건은 isDamaging 거짓과 받은 피해 집계가 뿌리"
author: Erensia
date: 2026-12-04
branch: dev
cost: { minutes: 13, tokens: 234312 }
---

## Decided
- fix-94는 대타 + D1=A(HP 보호·피격 반응) + 별건 3건(사용자 결정). 추가 검수와 fix-95 검수가 끝난 뒤 구현한다.
- 반격은 power null이라 `c.isDamaging`이 거짓이고, 생명의구슬·조개껍질방울·매지션·KO 특성이 모두 이 값에 막힌다. 설계안은 반격 적용 도우미에서 true로 세우는 것(본타 분기는 이미 지남). SD 대조는 추가 검수 대기.
- 버틴 타 집계는 `applyDamageToDefender`(damageTakenThisTurn)와 `applyEndurance` 공용 함수에서 고친다.

## Tried and ruled out
- 생명의구슬·조개껍질방울 두 조건만 고치기: 같은 isDamaging 구멍이 다른 특성에 남는다.
- 버틴 HP 1만 빼서 받은 피해 고치기: damageTakenThisTurn에는 HP를 넘는 초과분까지 쌓여 있어 두 곳을 고쳐야 한다.

## Watch out
- applyEndurance는 일반 공격에도 쓰여 반격 없는 판의 regress도 바뀔 수 있다. 1차 검수의 측정값은 최종안에 해당하지 않는다.
