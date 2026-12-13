---
title: "의욕 배율은 스탯에 바로 곱하고, 타오르는불꽃 강화는 특성이 떠나면 사라진다"
author: Erensia
date: 2026-12-07
branch: dev
cost: { minutes: 11, tokens: 334896 }
id: l-263451c6
scope: repo
status: active
src: agent
touches:
  - docs/00_기획문서/02_backlog/08_ver.8.0/03_ver.8.3/05_D3-전수검수/fix설계/8.3-D3-fix97-공격스탯배율설계-검수.md
---

## Decided
- fix-97 확정: Showdown의 의욕은 chainModify가 아니라 this.modify라 체인에 넣으면 안 된다. 타오르는불꽃은 교체뿐 아니라 특성 변경·억제에서도 해제한다. 잠복도 공격 스탯 단계 대상이다.

In the code: 설계서·검수·재검수는 8.3 `05_D3-전수검수/fix설계/`의 fix97 파일, 대조 스크립트와 권고 패치는 `자료/fix97-검수/`.

## Tried and ruled out
- 평가기의 `extraOffenseMultiplier`를 통째로 공격 스탯 칸으로 옮기기: 위력 배율(충전·총대장·눈사태)이 섞여 있어 새 옵션이 필요하다.
- 근성·타오르는불꽃의 교체 해제만 넣기: 메가진화·위액 경로가 남는다.

## Watch out
- 특성 보유 종을 셀 때 메가 폼(`megaEvolutions[].ability`)을 빼면 도달 수가 크게 틀린다.
- 위력에 곱한 특성 배율은 위력을 새로 정하는 기술(기사회생·헤비봄버)에서 통째로 사라진다.
- 임시 worktree에 node_modules를 junction으로 걸었으면 `cmd //c rmdir`로 junction부터 지운 뒤 worktree를 제거한다.
