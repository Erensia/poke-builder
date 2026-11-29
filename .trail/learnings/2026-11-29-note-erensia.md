---
title: "다단히트에서는 공격측 열매를 행동 끝이 아니라 반응이 난 그 타 안에서 치료한다"
author: Erensia
date: 2026-11-29
branch: dev
cost: { minutes: 12, tokens: 52746 }
id: l-407546c2
scope: repo
status: active
src: agent
touches:
  - docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/fix설계/8.3-D3-fix58-공격측반응차단-열매치료설계.md
---

## Decided
공격측이 접촉 반응(정전기 등)·부리캐논으로 받은 상태이상은 걸린 그 타 안에서, 다음 타 계산 전에 열매로 치료한다(사용자 확정 2026-11-29). 순서는 반응 → 공격측 싱크로 복사 → 치료. 부리캐논 화상도 접촉 타마다 거는 히트 루프로 옮긴다.

## Tried and ruled out
행동 끝에 한 번 치료하는 안: Showdown은 더블킥+정전기+리샘에서 400판 중 37판이 2타 재마비로 끝나고, 1타 화상도 열매가 있으면 2타가 정상 위력(76·72, 없으면 76·36)이라 상태·피해량이 어긋난다. 처음엔 기록만(E8-52)으로 권고했으나 폐기.

## Watch out
In the code: 위력은 resolveHit이 매 타 attacker.status를 새로 읽어 별도 수정 불필요. 반응 유래 싱크로 복사를 히트 안으로 옮기면 applySynchronizeReflections의 hitTrigger·beakBlast 출처를 지워야 이중 처리를 막는다. 검수 스크립트 fix58-review-run.cjs의 P8·Q5·Q8 줄은 무효(근거는 fix58-c.cjs).
