---
title: "대상 없음 시험은 막힌 사유 이름과 풀죽음 시점을 먼저 확인하고 쓴다"
author: Erensia
date: 2026-11-29
branch: feature/8.3-d3-fix59-no-target-order
cost: { minutes: 17, tokens: 165049 }
id: l-e66c47ac
scope: repo
status: active
src: agent
touches:
  - scripts/battle-ai-scenarios/89-ver83-d3fix58.mjs
---

## Decided
fix-59 시험(대상 없음이 행동방해 판정 뒤로 가는지)은 '막힌 사유가 usageCondition이 아님'과 카운터·lastMoveId·구애 고정 상태로 검사한다. 사유 문자열을 하나로 단정하지 않는다.

## Tried and ruled out
처음엔 잠듦·마비·풀죽음 사유를 sleep/paralysis/flinch로 기대했다가 3번 실패했다. 엔진은 잠듦·마비를 blockedReason status로 기록한다. 풀죽음을 미리 넣은 볼륨으로 시험하면 턴 시작에 지워져 성립하지 않는다.

## Watch out
In the code: scripts/battle-ai-scenarios/90-ver83-d3fix59.mjs. 풀죽음은 같은 턴 안에서(반사 데미지로 쓰러지는 장면) 걸어야 한다. 마비는 난수 0이면 행동불능, 0.5면 통과. 실제 사유 이름은 대상이 살아 있는 대조 장면(시험 8)로 먼저 확인한다.
