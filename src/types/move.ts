import type { PokemonType } from "./pokemon-type";
import type { EffectStatKey, BattleStatKey } from "./battleStats";
import type { StatusCondition, StatusInflictEffect, VolatileInflictEffect } from "./status";
import type { FieldKind } from "./field";
import type { WeatherKind } from "./weather";

/** 2턴 차지 기술이 준비 턴 동안 숨는 방식. bypassesHiding이 이 값을 포함한 기술만 예외적으로 맞힐 수 있다 */
export type ChargeHideType = "underground" | "sky" | "underwater" | "hidden";

export type MoveCategory = "physical" | "special" | "status";

/** 기술 분류 태그 (챔피언스 기술표 기준). 특성 상호작용(메가런처=파동, 촉촉보이스=소리 등) 판별에 쓴다 */
export type MoveClassification =
  | "구슬/폭탄"
  | "물기"
  | "베기"
  | "펀치"
  | "소리"
  | "파동"
  | "춤"
  | "바람"
  | "가루";

interface StatChangeEffect {
  target: "self" | "opponent";
  /** 기존 5스탯(atk/def/spa/spd/spe) + 명중률/회피율 + 급소율("critStage")까지 대상이 될 수 있다 */
  stat: EffectStatKey;
  /** 상대적 증감 (칼춤: +2, 아이언테일: 상대 def -1) */
  delta?: number;
  /** 절댓값으로 고정 (배북: 공격을 +6으로 설정) */
  setTo?: number;
  /** 확률(%). 생략하면 100% 확정 */
  chance?: number;
  /** 사용자 자신이 이 타입일 때만 적용 (예: 저주 - 고스트 타입이면 다른 효과로 갈림) */
  userIsType?: PokemonType;
  /** 사용자 자신이 이 타입이 아닐 때만 적용 */
  userIsNotType?: PokemonType;
  /**
   * 현재 날씨가 이 값일 때만 적용 (성장: 쾌청이면 +1을 추가로 얹어 총 +2). 기본 효과(항상 적용)와
   * 날씨 보너스(이 조건 있는 항목)를 같은 stat에 대해 별도 항목으로 나눠 넣으면
   * applyMoveStatChanges가 둘 다 더해서 적용한다.
   */
  requiresWeather?: WeatherKind;
}

export interface Move {
  /** 우격다짐 대상 여부 — 효과 필드 모양 추론을 덮어쓴다(Showdown secondaries). "powerOnly" = 위력만 오르고 효과·반동은 그대로(hasSheerForceBoost) */
  sheerForce?: boolean | "powerOnly";
  id: string;
  name: string;
  /** 아직 수치를 확인하지 못한 TODO 기술은 null */
  type: PokemonType | null;
  category: MoveCategory | null;
  /** 변화기는 위력이 없으므로 null */
  power: number | null;
  /** 필중기는 accuracy가 없으므로 null */
  accuracy: number | null;
  pp: number;
  /** 우선도. 0이 기본, 도우미(+5)처럼 빠르면 양수, 트릭룸 대상 기술처럼 느리면 음수 */
  priority: number;
  /**
   * 바디프레스 전용. 데미지의 "공격 측 스탯"을 카테고리 기본값(물리=공격) 대신 사용자의 이 스탯
   * 실능·랭크로 계산한다(바디프레스="def"). 분류(물리/특수)와 자속·상성은 그대로 — 방어 측이
   * 받는 스탯도 그대로(물리기니까 상대 방어). 급소 시 "공격측에 불리한 랭크 무시"도 이 대체
   * 스탯 랭크에 그대로 적용된다.
   */
  offensiveStatOverride?: "def" | "spd" | "spe";
  /**
   * 속임수(Foul Play) 전용. 데미지의 공격 스탯을 사용자가 아니라 **방어자의 공격 실능·랭크**로
   * 계산한다(사용자 자신의 공격 랭크는 무시). 분류는 물리 그대로 → 방어자의 방어로 부딪힌다.
   * 방어자 정보가 없으면(공격측 단독 미리보기) 자신 공격으로 폴백한다.
   */
  usesTargetAttackStat?: boolean;
  /**
   * 사이코쇼크류 전용. 특수기(자신 특공으로 결정력을 냄)지만 데미지는 방어자의 **물리 방어**로
   * 받는다(특방 아님). 결정력·자속·분류는 특수 그대로 — 내구력/데미지의 방어 스탯 축만 바꾼다.
   * 빛의장막(특수 스크린)엔 그대로 막힌다(스크린은 분류 기준).
   */
  hitsDefensiveStat?: "def" | "spd";
  /**
   * 힘껏펀치처럼 "집중 단계"와 "실제 발동" 우선도가 갈리는 기술만 채운다(힘껏펀치="+5 / -3").
   * 기술표 우선도 칸에 이 문자열을 그대로 노출하고, 정렬·엔진 판정은 실제 발동값인 priority(-3)를
   * 그대로 쓴다 — priority는 언제나 진짜 실행 우선도여야 한다.
   */
  priorityDisplay?: string;
  effect: string;
  /** 랭크 변화가 있는 기술만 채운다. 없으면 생략 */
  statChanges?: StatChangeEffect[];
  /**
   * 상대(또는 자신)에게 상태이상을 거는 기술만 채운다. 독가스처럼 상태이상 전용기는 chance 생략(100%),
   * 화염방사처럼 부가효과면 chance를 채운다. 대상은 항상 상대로 취급 — 자신에게 거는 기술(휴식 등
   * 자힐+수면)은 아직 스키마 밖이라 데이터 보강 시 필요하면 target 필드를 추가한다.
   */
  inflictsStatus?: StatusInflictEffect[];
  /**
   * 상대(또는 자신)에게 행동방해 효과(풀죽음/반동/혼란)를 거는 기술만 채운다.
   * 기가임팩트류는 target: "self"로 반동(recharge)을 자신에게 건다.
   */
  inflictsVolatile?: VolatileInflictEffect[];
  /** 분류 태그가 없는 기술이 대부분이라 선택 필드. 파동탄처럼 2개 이상 붙는 경우도 있어 배열 */
  classification?: MoveClassification[];
  /**
   * 기술표 화면에 그대로 노출하는 표시 전용 태그 목록(전수조사 기준, 401건). classification은
   * 특성·대타·가루면역 등 배틀 엔진 로직이 참조하는 엄선된 9종 union이라 성격이 달라 분리했다 —
   * 이쪽은 접촉/비접촉·선공/후공·랭크·회복·반동처럼 순수 안내용 문구까지 포함하는 자유 문자열.
   * 표기 충돌(구슬/폭탄 vs 폭탄, 물기 vs 턱)이 있어도 엔진 쪽 classification은 건드리지 않는다.
   */
  tags?: string[];
  /** 접촉기 여부. 확인 안 된 기술은 생략 (단정하지 않음) */
  makesContact?: boolean;
  /**
   * 프레셔 면제 — 자기·자기편 진영·아군 대상이라 상대의 프레셔가 PP를 더 깎지 않는 기술(Showdown `target` self/allySide/adjacentAlly/allies/adjacentAllyOrSelf/allyTeam,
   * 상대 진영 설치기 중 `mustpressure`가 없는 끈적끈적네트). `mustpressure` 4종(압정뿌리기·스텔스록·독압정·봉인)과 저주(사용자 타입 규칙)에는 붙이지 않는다. (8.3 D3-fix-50)
   */
  pressureExempt?: true;
  /** 충전(Charge): 사용 시 충전 상태(BattleFighterState.electroChargedForElectric)를 켠다 — 다음 전기 기술 ×2(8.3 D3-fix-96 S1) */
  setsCharge?: true;
  /**
   * 트리플악셀처럼 맞을 때마다 위력이 달라지는 다단히트 기술의 타수별 위력.
   * [1타 위력, 2타 위력, 3타 위력, ...]. power는 이 배열의 첫 값과 같다.
   */
  multiHitPowers?: number[];
  /**
   * 한 번 사용 시 몇 번 공격하는지. 다단히트 기술만 채운다 (없으면 1회).
   * 더블어택처럼 횟수가 고정이면 min과 max가 같다.
   * 록블라스트처럼 2~5회 랜덤이면 min=2, max=5 (확률은 2/3회 각 35%, 4/5회 각 15%,
   * 스킬링크 특성이면 항상 max회, 속임수주사위 소지 시 최소 4회 고정).
   * 집단구타는 max가 파티 마리 수(최대 6)로 가변적이고, 타수별 위력도 고정이 아니라
   * effect 설명에 별도로 적어둔다.
   */
  minHits?: number;
  maxHits?: number;
  /** 자폭·대폭발처럼 명중/기절 여부와 무관하게 사용자가 반드시 기절하는 기술만 채운다 */
  selfFaints?: boolean;
  /** 추억의선물: Showdown `selfdestruct: "ifHit"` — 상대에게 닿았을 때만 기절. `selfFaints`와 함께 쓴다 */
  selfFaintsOnlyIfHit?: boolean;
  /**
   * 유턴·볼트체인지·톤보가에리처럼, 명중해서 효과를 준 뒤(대상 기절 여부 무관) 사용측이 교대
   * 포켓몬과 교체하는 기술만 채운다. runTurn이 이 플래그가 붙은 행동의 성공을 확인하면
   * RunTurnOutcome.selfSwitch에 그 편을 실어, 호출부가 교체 슬롯을 고르게 한다. 빗나감·행동불능·
   * 완전 무효(0배)면 교체하지 않고, 교대할 슬롯이 없어도 교체 없이 그 턴이 끝난다.
   */
  selfSwitchAfterDamage?: boolean;
  /**
   * 배턴터치 전용. selfSwitchAfterDamage와 같은 자체 교체이되, 능력 랭크 변화·급소 랭크·
   * 대타·멸망 카운트·일부 지속 volatile(혼란·씨뿌리기·뿌리박기·아쿠아링·시럽범벅)까지 교대
   * 포켓몬이 그대로 이어받는다. 데미지가 없는 변화기라 필중이면 항상 성공한다.
   */
  passesStatsOnSelfSwitch?: boolean;
  /**
   * 꼬리자르기 전용. 자신의 최대 HP 1/2을 깎아 그만큼의 대타를 세운 뒤 교대 포켓몬과 교체하고,
   * 세운 대타는 새로 나온 포켓몬이 이어받는다. HP가 절반 이하이거나, 이미 대타가 있거나, 교대할
   * 살아있는 예비가 없으면 실패한다(대타도 안 세우고 교체도 안 함). 대타 세팅이 성공했을 때만
   * 유턴류와 같은 교체 일시정지(RunTurnPaused)로 넘어간다.
   */
  shedTail?: boolean;
  /**
   * 썰렁개그 전용. 기술을 쓰기만 하면(행동불능 등으로 아예 못 쓴 경우 제외) 기술 효과의 성공 여부와
   * **무관하게** 사용 후 교대 포켓몬과 교체한다 — 이미 눈이라 날씨 설정이 실패해도 교체는 한다(사용자
   * 확인). 유턴류(selfSwitchAfterDamage)는 효과가 실패하면 교체도 안 하는 것과 다르다. 로그에 "○○은(는)
   * 트레이너의 곁으로 돌아간다!"가 붙는다.
   */
  selfSwitchAfterUse?: boolean;
  /**
   * 막말내뱉기 전용(8.3 D3-fix-1). 상대 랭크가 하나라도 실제로 떨어졌거나 미러아머로 사용자에게 반사됐을 때만 사용 후 교체한다
   * (Showdown `partingshot`: 둘 다 −6·클리어바디로 안 떨어지면 교체 취소, 미러아머는 반사돼도 교체). 썰렁개그(selfSwitchAfterUse)는 효과와 무관하게 교체한다.
   */
  selfSwitchIfStatLowered?: boolean;
  /**
   * 썰렁개그: 기술을 실제로 쓸 때 "○○의 썰렁개그" 줄 **앞에** "○○은(는) …" 형태로 붙는 대사(문구 뒷부분만 —
   * 예: "썰렁한 개그를 선보였다!"). 턴 시작 시 안내하는 turnStartUserAnnouncement(부리캐논)와 달리 행동 시점에
   * 나오고, 행동불능으로 못 썼으면 나오지 않는다.
   */
  preUseUserAnnouncement?: string;
  /**
   * 드래곤테일·배대뒤치기·울부짖기·날려버리기 — 명중 시 **상대(대상)**를 파티의 살아있는 예비
   * 포켓몬 중 무작위 1마리로 강제 교체시킨다. 데미지 기술(드래곤테일·배대뒤치기)은 데미지를 준
   * 뒤 교체하고, 타입 면역(0배)이면 교체도 일어나지 않는다. 변화기(울부짖기·날려버리기)는
   * 필중·데미지 없이 교체만 한다. 우선도 -6이라 보통 상대가 이미 움직인 뒤 발동한다. 상대에게
   * 살아있는 예비가 없으면(=파티 1마리) 교체는 생략된다 — 데미지 기술은 데미지만 정상 적용.
   * 흡반(preventsForcedSwitch)·뿌리박기(ingrain)면 밀려나지 않고, 울부짖기는 방음(소리)에 막힌다.
   * 파티 개념이 있는 배틀타워에서만 의미가 있다(1v1 매치업 스냅샷엔 영향 없음).
   */
  forcesTargetSwitch?: boolean;
  /**
   * 나이트헤드처럼 상대의 방어(특방)·랭크·특성·도구·급소를 전부 무시하고 고정 수치만 HP에서 직접
   * 깎는 기술만 채운다. 챔피언스는 레벨 50 고정이라 "사용자의 레벨만큼"은 곧 50으로 고정된다.
   * 타입 상성 면역(0배)만은 그대로 존중한다.
   */
  fixedDamage?: number;
  /** 그래스필드/미스트필드/사이코필드/일렉트릭필드처럼 필드를 새로 까는 기술만 채운다 */
  setsField?: FieldKind;
  /**
   * 상대 진영에 설치물을 까는 기술(Phase 8 §6). 교체로 나온 상대에게 등장 시 효과가 발동한다.
   *  - "stealthRock": 1장 고정, 바위 상성 배율로 등장 데미지(매직가드가 막음). 접지 무관.
   *  - "spikes": 최대 3층, 층수별 등장 데미지(1→1/8·2→1/6·3→1/4, 매직가드가 막음 — 8.3 D3-fix-39에서 Showdown 비율로 정정). 접지 대상만.
   *  - "toxicSpikes": 최대 2층, 1→독·2→맹독. 접지 대상만. 독타입이 나오면 흡수돼 제거된다.
   *  - "stickyWeb": 1장 고정, 등장 시 스피드 -1랭크. 접지 대상만.
   */
  setsHazard?: "stealthRock" | "spikes" | "toxicSpikes" | "stickyWeb";
  /** 트릭룸: 5턴간 우선도가 같으면 스피드가 느린 쪽이 먼저 움직이도록 순서를 뒤집는 기술만 채운다 */
  setsTrickRoom?: boolean;
  /**
   * 플레어드라이브·웨이브태클·브레이브버드·양날박치기처럼 준 데미지의 일정 비율만큼 사용자도 반동
   * 데미지를 입는 기술만 채운다(예: 1/3). 상대에게 준 데미지가 0(면역 등)이면 반동도 0이다 —
   * 발버둥의 "최대 HP의 1/4 고정 반동"과는 계산 기준이 다르므로 별도 필드로 분리했다.
   */
  recoilFraction?: number;
  /**
   * 섀도클로·스톤에지·메가톤킥·블레이즈킥·크로스촙·사이코커터·에어커터처럼 "급소에 맞을 확률이
   * 높다"(하이 크리티컬)고 표시된 기술만 채운다. statChanges의 critStage 랭크업(기충전 등)과
   * 달리 지속 효과가 아니라 이 기술을 쓰는 순간에만 급소율에 +1단계를 임시로 얹는다.
   */
  highCritRatio?: boolean;
  /** 트릭플라워처럼 반드시 급소에 맞는 기술만 채운다. */
  alwaysCrit?: boolean;
  /**
   * 특정 조건에서만 사용할 수 있는 기술만 채운다. "sleep-only"(코골기 — 잠든 상태에서만, 그리고
   * 그 잠듦 자체가 본가처럼 이 기술의 사용을 막지 않는 예외 취급),
   * "first-turn-only"(속이기 — 등장 후 첫 턴에만. 1v1 시뮬레이터엔 교체가 없어 배틀의 1턴째로 취급),
   * "field-required"(아이언롤러 — 활성화된 필드가 하나도 없으면 실패),
   * "opponent-damaging-move-only"(기습 — 상대가 이번 턴 데미지 기술(물리/특수)을 선택하지 않았거나,
   * 자신이 상대보다 늦게 움직이면 실패. 두 조건 모두 "동시 비공개 선택" 특성상 행동 실행 시점에만
   * 판정 가능해 UI에서 사전 경고를 줄 수 없다),
   * "weather-required"(오로라베일 — 현재 날씨가 requiresWeather와 다르면 실패),
   * "all-other-moves-used"(비장의무기 — 자신의 나머지 기술을 전부 한 번씩 사용하기 전까지는 고를 수 없고, 불려 나오면 실패.
   * 사용 여부는 BattleFighterState.usedMoveIds로 추적하며, 명중/빗나감과 무관하게 "그 기술로
   * 행동을 실제로 개시하면" 사용한 것으로 친다).
   * 조건을 안 채우면 배틀 엔진이 blockedReason: "usageCondition"으로 실패시킨다.
   */
  usageCondition?:
    | "sleep-only"
    | "first-turn-only"
    | "field-required"
    | "opponent-damaging-move-only"
    // 폴터가이스트: 상대가 도구를 지니고 있지 않으면 실패
    | "target-has-item"
    // 트림(8.3 D3-fix-80): 이 배틀에서 나무열매를 먹은 적이 없으면 실패
    | "ate-berry"
    // 기선제압: 상대가 이번 턴 고른 기술이 선제기(우선도 > 0 데미지 기술)가 아니면 실패
    | "opponent-priority-move-only"
    | "weather-required"
    | "all-other-moves-used"
    // 배수의진(ver.1.9): 이미 배수의진 상태(noRetreat)면 실패
    | "not-no-retreat";
  /** 싱글 배틀에서는 항상 실패한다(8.3 D3-fix-112 S13 — Showdown `activePerHalf > 1` onTry·동료 대상 기술의 대상 없음). 잠꼬대 후보에는 남는다. */
  failsInSingles?: boolean;
  /** usageCondition: "weather-required"일 때만 의미 있음 — 이 날씨가 아니면 사용 자체가 실패한다(오로라베일=눈) */
  requiresWeather?: WeatherKind;
  /**
   * 그래스슬라이더 전용. 이 필드가 활성 상태면 기술의 우선도가 delta만큼 오른다(그 외 상황엔
   * priority 값 그대로). 사이코필드의 "우선도 기술 차단"과는 필드가 서로 배타적이라(동시에
   * 활성화될 수 없음) 겹칠 일이 없다.
   */
  priorityBoostInField?: { field: FieldKind; delta: number };
  /**
   * 미스트버스트(미스트필드)·와이드포스(사이코필드)·라이징볼트(일렉트릭필드)처럼, 지정한 필드가
   * 활성 상태일 때 위력에 곱해지는 배율만 채운다. 필드 타입 자체가 위력을 올리는 getFieldDamageMultiplier
   * (자속처럼 타입 일치 시 1.3배)와는 별개 축 — 이쪽은 기술 고유의 "이 필드에서만 강해짐" 효과다.
   */
  /** requiresTargetGrounded: 라이징볼트처럼 상대가 땅에 있어야 하는 경우(기본은 사용자 접지) */
  powerMultiplierInField?: { field: FieldKind; multiplier: number; requiresTargetGrounded?: boolean };
  /**
   * 대지의파동(Terrain Pulse) 전용. 필드가 활성 상태면 기술의 실제 타입이 그 필드의 표시 타입
   * (FIELD_DISPLAY_TYPE)으로 바뀌고 위력이 2배가 된다. 필드가 없으면 원본 그대로(노말타입 50).
   */
  fieldPulse?: boolean;
  /** 아이언롤러(Steel Roller) 전용. 명중하면 활성화된 필드를 제거한다. */
  destroysField?: boolean;
  /**
   * 공중날기·구멍파기·다이빙·고스트다이브·뛰어오르기·솔라빔처럼 "1턴째 준비, 2턴째 실제 발동"하는
   * 차지 기술만 채운다. 준비 턴에는 데미지 없이 이 기술 사용만 기록되고, 다음 턴 자동으로
   * 재실행된다(PP는 준비 턴에 1번만 소모).
   */
  chargeTurn?: boolean;
  /**
   * 준비 턴 동안 숨는 방식(공중날기=sky, 구멍파기=underground, 다이빙=underwater,
   * 고스트다이브=hidden). 있으면 그동안 대부분의 기술이 빗나가고, bypassesHiding에 이 값이
   * 포함된 기술만 예외적으로 맞힐 수 있다. 솔라빔처럼 숨지 않고 그냥 준비만 하는 기술은
   * 생략(무적 없음 — 준비 턴에도 평소처럼 맞을 수 있다).
   */
  chargeHideType?: ChargeHideType;
  /** 솔라빔처럼 특정 날씨(쾌청)면 준비 턴 없이 1턴만에 발동하는 기술만 채운다. */
  chargeSkipWeather?: WeatherKind;
  /** 눈보라(눈)·번개·폭풍(비)처럼 현재 날씨가 이 값이면 명중률 무시하고 반드시 맞는 기술만 채운다(computeBattleHitChance). */
  alwaysHitsInWeather?: WeatherKind;
  /** 폭풍처럼 특정 날씨(쾌청)면 기술의 명중률 수치 자체가 바뀌는 기술만 채운다(폭풍 쾌청=50). 명중·회피 랭크와 보정은 그대로 받는다. */
  accuracyInWeather?: { weather: WeatherKind; accuracy: number };
  /**
   * 솔라빔·솔라블레이드처럼 "비·모래바람·눈에서는 위력이 절반"인 기술만 채운다(Showdown `weakWeathers`).
   * 날씨 없음·쾌청은 정상 위력이고 메가솔라 보유자는 어느 날씨든 정상이다 — 판정은 weatherEffects `solarPowerHalved`
   * (8.3 D3-fix-22: 옛 이름 halvesPowerOutsideChargeSkipWeather는 "쾌청이 아니면 절반"이라 날씨 없음에서도 절반이었다).
   */
  halvesPowerInRainSandSnow?: boolean;
  /** 지진·땅고르기: 그래스필드에서 땅에 있는(반무적이 아닌) 대상에게 위력 ×0.5(Showdown grassyterrain `weakenedMoves`, 8.3 D3-fix-23). 판정은 fieldEffects getFieldDamageMultiplier */
  weakenedByGrassyTerrain?: boolean;
  /**
   * 메테오빔·일렉트로빔처럼 "1턴째(준비 선언 시점)에 자신의 능력치가 오르는" 차지 기술만 채운다.
   * chargeSkipWeather로 준비 턴 자체가 생략되는 경우(예: 일렉트로빔+비)에도 "이 기술을 쓴 턴"은
   * 여전히 1턴째이므로 동일하게 적용된다 — statChanges와 별도 필드로 분리한 이유는, statChanges는
   * (일반적인 자기 강화기처럼) 실제 공격이 나가는 턴에 적용되는 필드라 2턴째(공격 턴)에 다시
   * 적용되면 안 되기 때문이다.
   */
  chargeStatChanges?: StatChangeEffect[];
  /**
   * 지진·땅고르기(구멍파기의 underground 무적을 뚫음), 번개·폭풍(공중날기·뛰어오르기의 sky
   * 무적을 뚫음), 파도타기(다이빙의 underwater 무적을 뚫음)처럼 상대의 차지 기술 준비 턴
   * 무적을 예외적으로 맞힐 수 있는 기술만 채운다.
   */
  bypassesHiding?: ChargeHideType[];
  /**
   * 지진(구멍파기 무적을 뚫을 때)·파도타기(다이빙 무적을 뚫을 때)처럼, 숨은 상대를 실제로
   * 맞혔을 때 위력이 배가되는 예외 기술만 채운다(effect 텍스트에 명시). 번개·폭풍처럼 그냥
   * 맞히기만 하고 배율은 없는 예외 기술은 생략(1배로 취급).
   */
  hidingBypassMultiplier?: number;
  /**
   * 물거품아리아처럼 명중 시 상대(또는 자신)의 주 상태이상을 없애는 기술만 채운다.
   * inflictsStatus(거는 것)와 반대 방향 — 이미 걸린 상태이상이 없으면 아무 일도 없다.
   * status를 채우면 그 상태이상일 때만 치료한다(물거품아리아=화상 한정). 생략하면 어떤
   * 주 상태이상이든 치료(잠자기처럼 "전부 회복"인 경우용 — 아직 태깅된 기술은 없음).
   */
  curesStatus?: { target: "self" | "opponent"; status?: StatusCondition };
  /**
   * 불사르기·열사의대지·플레어드라이브 등 "사용 직전 사용자의 얼음 상태를 치유한다"는 불꽃
   * 관련 기술만 채운다. 얼음 상태에서 이 기술을 선택하면 매턴 25%(또는 해제 스케줄) 판정 없이
   * 무조건 먼저 해동된 뒤 기술이 정상적으로 나간다 — 코골기가 잠듦 차단을 우회하는 것과 같은 결.
   * 나무위키 기준 원래 10개 기술이 있지만, 지금 로스터에 데이터가 있는 건 3개뿐(나머지는 후속 보강).
   */
  thawsUserOnUse?: boolean;
  /**
   * 광합성·달빛처럼 날씨에 따라 회복량이 달라지는 즉시 회복기만 채운다(사용자 확인 공식:
   * 쾌청 2/3, 날씨 없음 1/2, 그 외 날씨(비/모래바람/싸라기눈) 1/4 — 전부 최대 HP 기준).
   * healsFraction과는 배타적으로 쓴다.
   */
  healsWeatherDependent?: boolean;
  /**
   * 날개쉬기·게으름피우기처럼 날씨와 무관하게 고정 비율만큼 즉시 회복하는 기술, 또는
   * 치유파동처럼 상대를 회복시키는 기술(healsTarget: "opponent")만 채운다. 최대 HP 기준 비율.
   */
  healsFraction?: number;
  /** healsFraction/healsWeatherDependent의 회복 대상. 생략하면 self(자신) */
  healsTarget?: "self" | "opponent";
  /**
   * 잠자기 전용. 명중 시(항상 필중) 자신의 체력을 완전히 회복하고, 기존 상태이상을 무엇이든
   * 지우고 정확히 2턴간 무조건 잠재운다(statusConditions.inflictRestSleep). curesStatus나
   * inflictsStatus의 일반 규칙(이미 상태이상이 있으면 안 걸림)과는 다른 별도 경로라 전용
   * 필드로 분리했다.
   */
  restSleep?: boolean;
  /**
   * 기가드레인·드레인펀치·드레인키스·원념의칼처럼 이번 공격으로 준 데미지의 일정 비율만큼
   * 사용자가 회복하는 기술만 채운다(예: 1/2, 드레인키스는 3/4). recoilFraction의 회복 버전 —
   * 데미지가 0(면역 등)이면 회복도 0. 큰뿌리(Item.drainHealMultiplier)를 지녔으면 1.3배.
   */
  drainFraction?: number;
  /**
   * 뿌리박기(ingrain)·아쿠아링(aquaRing)처럼 "걸려있는 동안 매 턴 종료 시 최대 HP 1/16을
   * 회복"하는 지속 효과를 자신에게 거는 기술만 채운다. 이미 걸려있으면 재사용 시 실패.
   * 큰뿌리를 지녔으면 회복량이 1.3배가 된다.
   */
  setsRegenVolatile?: "ingrain" | "aquaRing";
  /**
   * 씨뿌리기 전용. 상대에게 leechSeed를 걸어 매 턴 종료 시 상대가 최대 HP 1/8을 잃고 자신이
   * 그만큼(자신이 큰뿌리를 지녔으면 1.3배) 회복하게 한다. 상대가 이미 걸려있으면 실패.
   */
  setsLeechSeed?: boolean;
  /**
   * 저주 전용. 사용자가 고스트 타입이면 최대 HP 1/2을 소비(쓰러질 수도 있다)하고 상대에게 curse를 걸어
   * 매 턴 종료 시 상대가 최대 HP 1/4을 잃게 한다. 상대가 이미 걸려있으면 HP 소비 없이 실패. 대타를
   * 통과한다. 고스트가 아니면 이 필드는 무시되고 statChanges(userIsNotType)가 적용된다.
   */
  setsCurse?: boolean;
  /**
   * 조이기·엉겨붙기·모래지옥·바다회오리·회오리불꽃·김밥말이·집게덫 — 명중 시 상대를 4~5턴 동안
   * 속박(volatile "bound")한다. 매 턴 종료 시 상대가 최대 HP 1/8을 잃고, 4~5턴 뒤 자동 해제된다
   * (교체가 없어 "빠져나올 수 없음"은 무의미하므로 지속 데미지만 반영). 이미 걸려있으면 갱신하지 않는다.
   */
  bindsTarget?: boolean;
  /**
   * 심플빔("단순")·바뀌어라("괴짜")류 — 명중 시 상대의 특성을 이 id로 바꾼다. 현행 시뮬레이터는
   * 특성 교체 자체만 반영하고, 바뀐 특성의 상시 효과는 그 특성이 배선돼 있으면 자동으로 적용된다.
   */
  setsTargetAbilityId?: string;
  /**
   * 볼가득넣기 전용. 사용 시 지닌 나무열매를 먹는다(HP 회복 나무열매면 그 회복도 발동) — 나무열매가
   * 없으면 실패. 방어 상승은 statChanges(self, def +2)로 따로 적용된다.
   */
  eatsHeldBerry?: boolean;
  /**
   * 비바라기·쾌청·모래바람·설경·썰렁개그처럼 날씨를 바꾸는 기술만 채운다. 다른 날씨가 있으면 덮어쓰고,
   * **이미 같은 날씨면 실패한다**(필드·트릭룸과 같은 규칙, 남은 턴도 다시 채우지 않음 — 본가 규칙,
   * 사용자 확인). 지속시간은 기본 5턴, 사용자가 그 날씨에 맞는 바위(Item.weatherDurationBonus)를 지녔으면 8턴.
   */
  setsWeather?: WeatherKind;
  /**
   * 리플렉터(물리 반감)·빛의장막(특수 반감)·오로라베일(물리·특수 둘 다 반감, "auroraVeil")처럼
   * 자신 쪽에 5턴짜리 데미지 경감 스크린을 치는 기술만 채운다. 이미 같은 스크린이 걸려있으면
   * 실패(필드/트릭룸과 같은 패턴). 빛의점토를 지녔으면 8턴. 급소 공격은 스크린을 무시한다(본가 규칙).
   */
  setsScreen?: "reflect" | "lightScreen" | "auroraVeil";
  /**
   * 신비의부적(세이프가드)처럼 자신 쪽에 5턴간 "상대가 거는" 주요 상태이상을 막는 보호막을
   * 치는 기술만 채운다. 스크린과 같은 축(편 단위·이미 걸려있으면 실패)이지만 종류가 하나뿐이라
   * 문자열 대신 boolean. 자기 자신이 스스로 거는 상태이상(잠자기의 잠듦 등)은 막지 않는다(본가 규칙).
   */
  setsSafeguard?: boolean;
  /**
   * 흑안개처럼 명중 시 양쪽(자신+상대)의 능력 랭크 변화를 전부 초기화하는 기술만 채운다.
   * 5스탯(공격/방어/특공/특방/스피드)과 명중률/회피율 랭크까지 리셋하고, 급소율(critStage)은
   * 본가에서 별개 축이라 건드리지 않는다.
   */
  resetsAllStages?: boolean;
  /**
   * 대타출동 전용. 명중과 무관하게(항상 자기 자신 대상) 최대 HP 1/4를 깎아 그만큼의 HP를 가진
   * 대타를 세운다. 이미 대타가 있거나, 최대 HP 1/4보다 현재 HP가 많지 않으면(=써도 대타 HP가
   * 0 이하가 되거나 자신이 기절하면) 실패한다.
   */
  setsSubstitute?: boolean;
  /**
   * 사슬묶기 전용. 명중 시 상대가 "바로 직전에 쓴 기술"(defender.lastMoveId) 하나를 대상으로
   * 지정해 그 기술만 사용 불가로 만든다("disable" volatile). 상대가 아직 아무 기술도 쓴 적이
   * 없으면(lastMoveId 없음) 또는 이미 disable이 걸려 있으면 실패한다.
   */
  setsDisable?: boolean;
  /**
   * 앙코르 전용. 명중 시 상대가 "바로 직전에 쓴 기술"(defender.lastMoveId)만 강제로 반복하게
   * 만든다("encore" volatile, disable과 정반대 방향). 상대가 아직 아무 기술도 쓴 적이 없으면
   * 또는 이미 encore가 걸려 있으면 실패한다.
   */
  setsEncore?: boolean;
  /**
   * 방어/판별/버티기/킹실드/패스트가드(=방어류) 공통 태그. 길동무를 뺀 기술은 같은 계열로 묶여
   * 연속 성공 횟수(BattleFighterState.protectStreak)를 공유한다 — 성공할 때마다 다음 시도의
   * 성공 확률이 (1/3)^streak(상한 6)로 줄어들고, 계열이 아닌 다른 기술을 쓰거나 행동하지 못하거나
   * 실패하면 0으로 리셋된다. 패스트가드는 연속 사용 굴림이 없고 성공 시 횟수만 올린다. 방어류는 모두
   * 이번 턴 마지막에 행동하면 실패한다(8.3 A5).
   *  - "block"(방어/판별/킹실드): 성공하면 이번 턴 상대의 공격(카테고리 무관 — 상태이상 기술도
   *    포함)을 완전히 무효화한다.
   *  - "endure"(버티기): 막지는 않고, 데미지는 그대로 받되 이번 턴만큼은 HP가 1 밑으로 내려가지
   *    않는다(기합의띠·옹골참과 조건은 다르지만 결과는 같은 축).
   *  - "destinyBond"(길동무): 막지 않는다 — 성공하면 자신을 "길동무 예약" 상태로 만들 뿐이고,
   *    activeProtect(매 턴 시작 시 초기화)가 아니라 BattleFighterState.destinyBondArmed(자신의
   *    다음 행동 전까지 유지)로 별도 추적한다. 방어류 연속 성공 카운터(protectStreak)는 읽지도 올리지도
   *    않는 독립 규칙이고, 직전 성공 예약이 남아 있으면 이번 시전은 100% 실패한다(8.3 A5).
   *  - "blockPriority"(패스트가드): "block"과 같지만 상대 기술의 priority가 0보다 클 때만 막는다
   *    (본가 규칙 — 우선도 있는 기술만 막고 일반 기술은 그대로 맞는다).
   */
  protectEffect?: "block" | "endure" | "destinyBond" | "blockPriority";
  /**
   * 킹실드 전용. protectEffect: "block"이 성공해서 상대의 접촉기를 막았을 때, 그 공격자에게
   * 추가로 거는 랭크변화(공격 -1). 접촉기가 아니면 막았어도 이 효과는 붙지 않는다.
   */
  protectContactPenalty?: { stat: BattleStatKey; delta: number };
  /**
   * 니들가드 전용. protectEffect: "block"이 성공해서 상대의 접촉기를 막았을 때, 그 공격자에게
   * 최대 HP × 이 비율만큼 데미지를 준다(니들가드=1/8). 접촉기가 아니면 막았어도 붙지 않고,
   * 공격측이 매직가드(negatesIndirectDamage)면 무효화된다(까칠한피부·록키헬멧과 같은 축).
   * 킹실드의 protectContactPenalty(랭크변화)와는 독립 — 한 기술에 둘 다 있을 수도 있다.
   */
  protectContactDamageFraction?: number;
  /**
   * 파워트릭 전용. 명중 시(항상 자기 자신 대상) 이 두 스탯의 실수치를 그 자리에서 서로 맞바꾼다
   * (파워트릭=["atk","def"]). 노력치/성격 보정이 이미 반영된 BattleFighterState.realStats를
   * 직접 스왑하는 것뿐이라 별도 재계산이 필요 없다 — 킬가르도 배틀스위치가 폼 전환 시
   * realStats를 직접 교체하는 것과 같은 패턴.
   */
  swapsOwnStats?: [BattleStatKey, BattleStatKey];
  /**
   * 가드스왑(["def","spd"])·파워스왑(["atk","spa"]) 전용. 명중 시 이 스탯들의 **랭크 변화**를
   * 자신과 상대가 서로 맞바꾼다 — swapsOwnStats(파워트릭)는 자기 자신의 실수치 두 개를 교환하는
   * 것과 달리, 이건 랭크(stages)만 상대와 교환하고 실수치는 그대로 둔다. 랭크는 이미 -6~+6
   * 범위라 교환해도 클램프가 필요 없다.
   */
  swapsStagesWithTarget?: BattleStatKey[];
  /**
   * 프리즈드라이 전용. 상대가 이 타입이면 통상 상성표를 무시하고 타입 상성 배율을 이 값으로
   * 강제 오버라이드한다(프리즈드라이=물타입 상대에게 2배). 방어측이 타입 면역을 이미 스스로
   * 얻은 경우(absorbsType·grantsImmunityToTypes)엔 면역이 우선이라 이 오버라이드는 적용되지
   * 않는다 — moveContext.ts에서 면역 판정 다음에 확인한다.
   */
  overridesTypeEffectivenessFor?: { type: PokemonType; effectiveness: number };
  /**
   * 고스트다이브 전용. "상대의 방어를 무시하고 공격한다"는 원문은 방어 실수치가 아니라
   * 방어류(방어/판별/버티기/킹실드, Move.protectEffect) 기술의 차단 자체를 뜻한다(사용자 확인) —
   * 틈새포착(Ability.bypassesScreensAndSubstitute)이 스크린/대타를 무시하는 것과 같은 결의
   * "방어류 무시" 축. 이 필드가 있으면 blockedByProtect 판정 자체를 건너뛰어 상대의 방어/판별/
   * 버티기/킹실드에 막히지 않고 명중·데미지 계산까지 그대로 진행한다.
   */
  bypassesProtect?: boolean;
  /** 페인트·고스트다이브(8.3 D3-fix-103): 맞히면 상대의 방어류·패스트가드를 해제하고 연속 방어 카운터를 지운다. 버티기는 남는다. */
  breaksProtect?: boolean;
  /**
   * 킹실드(방어류 중 상대 변화기는 막지 않는 것) 표시 — 8.3 D3-fix-47 R1. 방어를 세울 때 `activeProtect.passesStatusMoves`에 실려
   * 상대의 변화기(category "status")는 통과시킨다. 데미지 기술과 접촉 페널티는 그대로다. Showdown `checkMoveBypassesProtect(blockStatus=false)`.
   */
  protectPassesStatusMoves?: boolean;
  /**
   * 대타를 무시하는 소리가 아닌 기술에 표시한다(Showdown `bypasssub` — 8.3 D3-fix-45 R1). 도발·트집·사슬묶기·앙코르·헤롱헤롱·원한·안개제거·
   * 흑안개·스왑/복사 계열·저주·날려버리기 등. 소리 기술(classification "소리")은 전부 대타를 무시하므로 따로 표시하지 않는다.
   * `substituteBlocksMove`(fieldEffects)가 소리·이 필드·틈새포착·굳건한신념을 한 곳에서 판정한다.
   */
  bypassesSubstitute?: boolean;
  /**
   * 매직미러(Ability.reflectsOpponentStatusMoves)로 되돌릴 수 없는 변화기에 표시한다. 본가 기준
   * 반사 예외 — 고스트 타입의 저주, 추억의선물, 화면 전체 판정인 멸망의노래·흔들흔들댄스 등.
   * (바꿔치기·트릭·스킬스왑처럼 isOpponentTargetingMove가 애초에 false인 기술은 이 플래그 없이도
   * 반사 대상에서 자연히 빠진다.)
   */
  notReflectable?: boolean;
  /** 지휘(8.3 D3-fix-117): 상대가 직전에 쓴 기술을 이 행동 바로 뒤에 한 번 더 쓰게 한다(Showdown instruct). 실제 끼워 넣기는 runTurn */
  instructsTarget?: boolean;
  /** 지휘로 다시 쓸 수 없는 기술(Showdown failinstruct 플래그, 8.3 D3-fix-117). 모으기(chargeTurn)·반동(recharge)은 이 플래그 없이 따로 판정한다 */
  failsInstruct?: boolean;
  /**
   * 떨어뜨리기(Smack Down)처럼, 차지 기술 준비 턴(공중날기 등)으로 무적인 상대에게 명중하면
   * 그 즉시 상대의 차징을 캔슬시키는 기술. bypassesHiding에 해당 무적 종류를 넣어 명중까지
   * 시키고, 여기서 defender.chargingMoveId를 지운다(§1 E-1).
   */
  cancelsTargetCharge?: boolean;
  /**
   * 무릎차기처럼 "빗나가거나·방어류에 막히거나·타입 면역으로 무효화되면" 사용자가 최대 HP의
   * 이 비율만큼(내림) 반동 데미지를 입는 기술(무릎차기=0.5). 전용 문구
   * "OO은(는) 의욕이 넘쳐 땅에 부딪혔다!". recoilFraction(준 데미지 기준)과 계산축이 다르다.
   */
  crashFraction?: number;
  /**
   * 철제광선처럼 명중·빗나감과 무관하게 "사용하는 순간" 사용자가 최대 HP의 이 비율만큼(반올림, 8.3 D3-fix-83)
   * 데미지를 입는 기술(철제광선=0.5).
   */
  selfDamageFractionOnUse?: number;
  /**
   * 죽기살기(Endeavor): 피해 = 상대 본체 HP − 사용자 HP인 일반 피해 기술(Showdown damageCallback).
   * 위력·급소·랭크·도구 배율은 받지 않고, 상대 HP가 사용자보다 많지 않으면 실패한다. 대타·반응·도구는 보통 기술과 같다.
   */
  setsTargetHpToUserHp?: boolean;
  /**
   * 기사회생(Reversal)·바둥바둥(Flail): 사용자의 현재 HP 비율에 따라 위력이 달라지는 기술.
   * power는 이 표의 최고값과 무관하게 null로 두고, 이 플래그가 있으면 배틀 엔진이 HP
   * 비율로 위력을 정한다(reversalPowerFromHp 표 공유).
   */
  reversalPower?: boolean;
  /**
   * 분화·해수스파우팅(ver.1.9): 위력 = max(1, ⌊이 값 × 현재 HP ÷ 최대 HP⌋). power에도 같은 최대값을 둔다(표기용).
   */
  userHpScaledPower?: number;
  /**
   * 눈사태·보복·애크러뱃·분풀이·분함의발구르기처럼 조건 충족 시 위력이 2배가 되는 기술.
   *  - "took-damage-this-turn"(눈사태): 이번 턴에 상대 데미지 기술로 이미 맞았으면
   *  - "moves-after-target"(보복): 자신이 상대보다 나중에 행동하면
   *  - "user-has-no-item"(애크러뱃): 자신이 도구를 지니고 있지 않으면
   *  - "user-stat-lowered-this-turn"(분풀이): 이번 턴에 자신의 능력이 떨어졌으면
   *  - "user-move-failed-last-turn"(분함의발구르기): 직전에 쓴 기술이 빗나갔거나 막혔으면
   *  - "user-status-burn-poison-paralysis"(객기): 자신이 화상·독·맹독·마비 상태이면(잠듦·얼음은
   *    제외 — 본가 규칙)
   *  - "target-status-poisoned"(베놈쇼크): 상대가 독 또는 맹독 상태이면
   * 뒤의 두 조건(분풀이·분함의발구르기)은 현행 1v1 엔진에 "이번 턴/직전 턴 랭크변화·기술실패"
   * 이력 상태가 없어 **배틀 엔진에선 항상 미충족(기본 위력)**으로 처리하고,
   * **matchupEvaluator(결정력·내구력 페이지)에선 항상 충족(×2)으로 상정**한다(§3 증분 B-3, 사용자 지시).
   * 객기·베놈쇼크는 배틀 엔진엔 실제 상태이상 추적이 있어 정확히 판정되지만,
   * matchupEvaluator는 상태이상 개념 자체가 없는 1턴 스냅샷이라(ability.ts의
   * defenderHasStatusCondition 정책과 동일) 이 둘도 항상 미충족(기본 위력)으로 둔다.
   * 웨더볼(타입+위력)·질투의불꽃(조건부 화상)은 별개 축이라 여기 안 넣는다.
   */
  conditionalDoublePower?:
    | "took-damage-this-turn"
    | "moves-after-target"
    | "user-has-no-item"
    | "user-stat-lowered-this-turn"
    | "user-move-failed-last-turn"
    | "user-status-burn-poison-paralysis"
    | "target-status-poisoned"
    // 백귀야행(ver.1.9): 상대가 주 상태이상(종류 무관)이면 2배
    | "target-has-status"
    // 승부굳히기(ver.1.9): 이번 턴 대상이 이미 데미지를 입었으면(출처 무관) 2배
    | "target-damaged-this-turn";
  /**
   * 비축하기(Stockpile): 사용할 때마다 비축 스택 +1(최대 3, 이미 3이면 실패)하고 자신의 방어·특수방어를
   * 1랭크 올린다(랭크업은 데이터의 statChanges로 처리, 스택 카운트만 이 플래그로). 토해내기·꿀꺽이 소비.
   */
  addsStockpile?: boolean;
  /**
   * 토해내기(Spit Up): 위력 = 현재 비축 스택 × 100(스택 0이면 실패). 사용하면 스택이 0이 되고,
   * 비축하기로 올렸던 방어·특수방어 랭크도 그만큼(스택 수) 되돌아간다. power는 null로 둔다.
   */
  spitUpPower?: boolean;
  /**
   * 헤비봄버·히트스탬프: 위력 = 상대/자신 몸무게 비율표(≤1/5→120·≤1/4→100·≤1/3→80·≤1/2→60·그 외 40).
   * power는 null. pokemon.weightKg가 아직 안 채워졌으면(양쪽 중 하나라도 undefined) 폴백 위력.
   */
  weightRatioPower?: boolean;
  /**
   * 풀묶기·안다리걸기: 위력 = 상대 절대 몸무게표(<10→20·<25→40·<50→60·<100→80·<200→100·그 이상 120).
   * power는 null. pokemon.weightKg가 아직 안 채워졌으면 폴백 위력.
   */
  targetAbsoluteWeightPower?: boolean;
  /**
   * 웨더볼(Weather Ball): 날씨에 따라 실제 타입이 그 날씨 강화 타입(비=물·쾌청=불꽃·모래바람=
   * 바위·눈=얼음)으로 바뀌고 위력이 2배가 된다. 날씨가 없으면 원본 그대로(노말 50).
   * 대지의파동(fieldPulse)의 날씨판 — applyWeatherBall에서 처리한다.
   */
  weatherBall?: boolean;
  /**
   * 자이로볼(Gyro Ball): 상대가 느릴수록 위력이 커진다. power는 null로 두고, 이 플래그가 있으면
   * `min(150, floor(25 × (상대 실효 스피드 / 자신 실효 스피드 + 1)))`로 정한다(사용자 확정식 —
   * 본가의 "+1 바깥" 공식과 다르게 괄호 안에 +1). 실효 스피드는 실능 × 스피드 랭크 배율 ×
   * 마비 배율 × 도구 배율(구애스카프·검은철구). 엽록소류 날씨 스피드 특성은 미반영(후속).
   */
  gyroBallPower?: boolean;
  /**
   * 기어오르기(Power Trip)·어시스트파워(Stored Power): 자신의 양수 랭크 합계로 위력이 오른다.
   * `power = base + perStage × Σ max(0, 랭크)`. 두 기술 모두 `{ base: 20, perStage: 20 }`
   * (어시스트파워의 "20 × (합 + 1)"과 동일식). 이 프로젝트 stages엔 명중률·회피율 랭크가 없어
   * 5스탯(공/방/특공/특방/스피드) 양수분만 합산한다. JSON의 power 리터럴은 최소값(20) 폴백.
   */
  powerFromPositiveStages?: { base: number; perStage: number };
  /**
   * 미러코트(counters: "special")·카운터(counters: "physical")처럼, 이번 턴 사용자가 받은 해당
   * 카테고리 데미지의 2배를 상대에게 그대로 되돌려주는 기술. 타입 상성·자속·랭크 전부 무시.
   * 악타입(counters "special") / 고스트타입(counters "physical") 상대에겐 무효. 대타로 흡수된
   * 데미지는 카운트에 포함되지 않는다. 우선도 -5는 데이터에 이미 있다.
   */
  counters?: "physical" | "special";
  /**
   * 앙갚음(Comeuppance)·메탈버스트(Metal Burst): 이번 턴 사용자가 받은 (물리+특수) 데미지 합의
   * multiplier배(1.5)를 카테고리·타입 상성·자속·랭크 전부 무시하고 상대에게 되돌린다. counters와
   * 달리 카테고리 구분·타입 면역이 없다. 받은 데미지가 0이면 실패(우선도 0이라 보통 먼저 움직이면
   * 실패한다). 매치업 페이지는 "직전에 받은 데미지"를 알 수 없어 배선하지 않는다(사용자 확인).
   */
  countersAllCategories?: { multiplier: number };
  /**
   * 질투의불꽃(Burning Jealousy): 명중해서 데미지를 줬고, 이번 턴에 방어자의 능력 랭크가 하나라도
   * 올랐으면(턴 시작 시점 스냅샷 대비) 방어자를 화상 상태로 만든다(확정). 불꽃 타입·이미 상태이상
   * 등 통상 화상 면역 규칙은 그대로. 매치업 페이지는 상태이상 부가효과를 모델링하지 않아 엔진 전용.
   */
  burnsTargetIfStatRoseThisTurn?: boolean;
  /**
   * 멸망의노래(Perish Song): 명중하면 장에 있는 양쪽 포켓몬 모두에게 멸망 카운트 3을 건다.
   * 매 턴 종료 시 3→2→1→0으로 줄고, 0에서 다음 감소 시점에 HP가 0이 되어 기절한다. 방어·대타·
   * 황금몸을 무시하고, 방음(Ability.blocksSound) 특성 포켓몬과 발동 시점에 공중날기/구멍파기 등으로
   * 다른 장소 취급인 포켓몬에게는 카운트가 시작되지 않는다. 소리 기술(classification "소리").
   */
  setsPerishSong?: boolean;
  /**
   * 성스러운칼 전용. 데미지 계산에서 상대(방어측)의 능력 랭크 변화(상승분·하락분 전부)를
   * 무시한다 — Ability.ignoresOpponentStatStagesInDamage(천진)와 정확히 같은 축이지만 특성이
   * 아니라 기술 단위 효과라는 점만 다르다(둘 중 하나만 있어도 발동, 중첩 시 자연히 무해).
   */
  ignoresDefenderStatStagesInDamage?: boolean;
  /**
   * 잠꼬대 전용. usageCondition: "sleep-only" 게이트를 통과한 뒤(=실제로 잠든 채 이 기술을
   * 선택했다는 뜻), 이 기술 자신 대신 자신이 배운 다른 기술 중 하나를 무작위로 대신 발동시킨다
   * (본가 규칙, 사용자 확인). 후보에서 제외되는 것: 잠꼬대 자신, 차지 기술(chargeTurn — 2턴짜리
   * 기술을 대신 낼 수 없음), usageCondition이 있는 기술(코골기·속이기·아이언롤러·오로라베일·
   * 기습처럼 별도 발동 조건이 있는 변화기·기술 — "일부 변화기 제외"에 해당), excludedFromSleepTalk가
   * true인 기술(트림·흉내쟁이처럼 위 두 축으로 안 걸러지는 본가 고유 제외 목록). PP는 잠꼬대
   * 자신만 이미 소모했고 대신 나가는 기술의 PP는 깎지 않는다(본가와 동일).
   */
  callsRandomLearnedMove?: boolean;
  /**
   * 잠꼬대 후보에서 제외해야 하지만 chargeTurn·usageCondition 어느 쪽으로도 안 걸러지는 기술
   * (본가 고유 규칙). 트림(나무열매를 먹은 적이 있어야 하는데 그 조건 자체가 usageCondition으로
   * 구조화돼 있지 않음), 흉내쟁이(상대가 직전에 쓴 기술을 그대로 베끼는 기술이라 "잠꼬대가 대신
   * 낸 기술"이라는 개념 자체가 성립하지 않음) 둘 다 본가에서 잠꼬대 후보 목록에 없다.
   */
  excludedFromSleepTalk?: boolean;
  /**
   * 마지막일침(포챔스판): 이 기술로 상대를 실제로 쓰러뜨리면 사용자의 이 스탯이 delta만큼 오른다
   * (마지막일침 = 공격 +3). 자기과신(Ability.boostsStatOnKo)과 같은 축이지만 특성이 아니라 기술
   * 단위 효과다 — damage > 0으로 실제 데미지를 줘서 쓰러뜨린 경우에만 발동한다.
   */
  boostsUserStatOnKo?: { stat: BattleStatKey; delta: number };
  /**
   * 레이징불(Raging Bull): 이 기술을 쓰는 포켓몬의 종 id에 따라 실제 타입이 바뀐다
   * (팔데아켄타로스컴뱃종→격투 / 블레이즈종→불꽃 / 워터종→물). 매칭되는 종이 없으면 move.type
   * (기본 켄타로스 = 노말) 그대로. resolveMoveContext/computeDamage가 보는 effectiveMove.type을
   * 갈아끼우는 방식이라 자속·상성까지 새 타입 기준으로 계산된다.
   */
  typeByUserSpecies?: Partial<Record<string, PokemonType>>;
  /**
   * 레이징불·깨트리기·사이코팽: 맞으면(상성 무효·방어·빗나감이면 안 깸, 대타 적중은 깸) 상대 쪽에 걸린 스크린(리플렉터/빛의장막/
   * 오로라베일)을 전부 제거한다. 데미지 계산은 스크린이 살아있는 상태로 하고(본가 규칙 — 그 턴엔
   * 아직 경감됨), 계산 이후에 제거한다.
   */
  breaksScreensOnHit?: boolean;
  /**
   * 전기자석파처럼 변화기인데도 상성 무효를 존중하는 기술(Showdown `ignoreImmunity: false`) — 전기자석파 vs 땅은 효과가 막힌다.
   * 변화기는 보통 타입 면역을 무시하므로(독가루 vs 강철 등) 이 필드가 있는 기술만 상성 배율 0일 때 효과를 못 낸다. 8.3 B8.
   */
  respectsTypeImmunity?: boolean;
  /**
   * 힘흡수(Strength Sap): 명중 시 상대의 공격 실능(랭크 반영)만큼 자신의 HP를 회복한다. 회복 후
   * statChanges로 상대 공격 -1이 별도로 적용된다(데이터에 함께 기재). 상대가 이미 최대 HP면
   * 회복량 0이어도 성공 취급.
   */
  drainsFromTargetAttackStat?: boolean;
  /**
   * 가드셰어(Guard Split): 명중 시 자신과 상대의 방어·특수방어 실능을 각각 더해 반으로 나눠
   * 양쪽에 똑같이 배정한다(내림). 파워트릭(swapsOwnStats)처럼 realStats를 직접 고쳐서 재계산이
   * 필요 없다. 스피드스왑과 함께 1v1 상호 스탯 조작 기술 축.
   */
  averagesDefensesWithTarget?: boolean;
  /**
   * 스피드스왑(Speed Swap): 명중 시 자신과 상대의 스피드 실능을 서로 맞바꾼다(realStats 직접 스왑).
   */
  swapsSpeedWithTarget?: boolean;
  /**
   * 트릭·바꿔치기(트랙 M1): 명중 시 자신과 상대의 지닌 도구를 맞바꾼다. 둘 다 없거나, 어느 쪽이든 메가스톤이거나,
   * 상대가 점착(preventsItemLoss)이면 실패. 바뀐 뒤 양쪽 구애류 잠금은 풀린다(새 도구로 다음 기술부터 다시 잠김).
   */
  swapsItemsWithTarget?: boolean;
  /** 아픔나누기(트랙 M1): 자신과 상대의 현재 HP 합을 반씩(내림) 나눠 가진다(각자 최대 HP까지). */
  sharesHpWithTarget?: boolean;
  /** 순풍(트랙 M1): 자기 편 스피드 2배를 4턴(쓴 턴 포함) 동안. 이미 불고 있으면 실패. */
  setsTailwind?: boolean;
  /** 꿀꺽(트랙 M1): 비축 스택 1/2/3개면 최대 HP 1/4·1/2·전부 회복 후 스택과 그만큼의 방어·특방 랭크를 되돌린다. 0개면 실패. */
  healsByStockpile?: boolean;
  /** 리사이클(트랙 M1): 지닌 도구가 없고 이번 배틀에서 마지막으로 소모한 도구가 있으면 그 도구를 다시 지닌다. */
  recyclesItem?: boolean;
  /** 자기암시(트랙 M2): 상대의 랭크 변화(능력·명중·회피·급소 랭크)를 그대로 복사한다. */
  copiesTargetStages?: boolean;
  /** 원한(트랙 M2): 상대가 마지막으로 쓴 기술의 PP를 이만큼 줄인다. 쓴 기술이 없거나 PP가 0이면 실패. */
  reducesTargetLastMovePp?: number;
  /** 파워셰어(트랙 M2): 자신·상대의 공격·특공 실능을 각각 더해 반씩 나눠 갖는다(가드셰어의 공격판). */
  averagesAttacksWithTarget?: boolean;
  /** 경혈찌르기(트랙 M2): +6이 아닌 능력(공·방·특공·특방·스피드·명중·회피) 중 하나를 무작위로 이만큼 올린다. */
  raisesRandomStat?: number;
  /** 흉내쟁이(트랙 M2): 배틀에서 직전에 나온 기술(누가 썼든)을 대신 쓴다. 없거나 excludedFromCopycat이면 실패. */
  callsLastMoveInBattle?: boolean;
  /** Showdown `failencore`: 대상의 직전 기술이 이 기술이면 앙코르가 실패한다(잠꼬대·흉내쟁이·앙코르·변신, 8.3 D3-fix-101) */
  failsEncore?: boolean;
  /**
   * 성묘(트랙 L): 위력 = power + 이 값 × 쓰러진 같은 편 수(자신 제외, 사용 시점). 최대 300.
   */
  powerPerFaintedAlly?: number;
  /**
   * 집단구타(트랙 M6): 파티에서 기절하지 않고 상태이상이 없는 포켓몬(사용자는 항상) 1마리당 1타. 각 타 위력 = 5 + 그 포켓몬
   * 종족값 공격 ÷ 10(내림). 사용 시점에 multiHitPowers로 바꿔 기존 다단히트 경로를 탄다.
   */
  beatUpPower?: boolean;
  /** 다과회(Tier 2): 장에 있는 양쪽 모두 지닌 나무열매를 바로 먹는다(효과 전부). 아무도 없으면 실패 */
  allEatBerries?: boolean;
  /** 치료방울(Tier 2): curesStatus(자신)에 더해 대기 포켓몬의 상태이상도 모두 고친다 */
  curesParty?: boolean;
  /** 페어리록(트랙 M6): 다음 턴 동안 양쪽 모두 교체할 수 없다. 이미 걸려 있으면 실패 */
  setsFairyLock?: boolean;
  /** 치유소원(트랙 M6): 자신은 기절하고 다음에 나오는 포켓몬이 HP·상태이상을 전부 회복. 교대할 포켓몬이 없으면 실패 */
  setsHealingWish?: boolean;
  /** 부식가스(트랙 M6): 상대 도구를 녹여 없앤다(리사이클로 회수 불가). 메가스톤·점착이면 실패 */
  removesTargetItem?: boolean;
  /**
   * 미래예지: 쓴 턴에는 데미지 없이 상대 쪽에 공격을 예약하고, 이 턴수(2) 뒤 턴 종료에 그 자리의 포켓몬에게 들어간다.
   * 방어·대타·명중 판정과 무관하게 맞고(타입 상성만 적용), 데미지는 쓴 시점 사용자의 능력치·랭크·타입으로 계산한다
   * (사용자가 물러나거나 쓰러져도 들어간다). 상대 편에 이미 예약돼 있으면 실패한다.
   */
  delayedAttackTurns?: number;
  /**
   * 탁쳐서떨구기: 데미지를 줬고(대타 제외) 상대가 도구를 지니고 있으면 그 도구를 떨어뜨린다(배틀 끝까지 못 씀, 리사이클 불가).
   * 메가스톤·점착(preventsItemLoss)이면 떨어지지 않는다. 데미지 기술이라 도구가 없어도 "실패"로 알리지 않는다.
   */
  knocksOffTargetItem?: boolean;
  /** 탁쳐서떨구기: 떨어뜨릴 수 있는 도구를 지닌 상대에게는 위력이 이 배율만큼 올라간다(1.5) */
  targetItemPowerMultiplier?: number;
  /** 계산 중에만 쓴다(8.3 D3-fix-100): 위력 4096 체인 끝에 곱할 기술 자체 배율(Showdown move onBasePower, 우선도 0). 탁쳐서떨구기 ×1.5, 솔라빔·솔라블레이드 ×0.5 */
  powerChainMultiplier?: number;
  /** 도둑질·탐내기: 데미지를 줬고(대타 제외) 자신이 도구가 없으면 상대 도구를 빼앗는다. 메가스톤·점착이면 못 빼앗는다 */
  stealsTargetItem?: boolean;
  /** 벌레먹기·쪼아대기: 데미지를 줬고(대타 제외) 상대가 나무열매를 지니고 있으면 그 열매를 먹어 효과를 받는다(상대는 열매를 잃는다). 점착이면 못 먹는다 */
  eatsTargetBerry?: boolean;
  /** 클리어스모그: 데미지를 줬으면(대타 제외) 상대의 능력 랭크·명중/회피 랭크를 원래대로 돌린다(자신은 그대로) */
  resetsTargetStages?: boolean;
  /** 돌림노래(8.3 A2): 같은 턴에 앞서 쓰인 돌림노래가 있으면(상대 포함) 위력이 2배(누적 없음). 연속 턴 사용은 세지 않는다. 호출 기술(잠꼬대 등)로 나온 쪽은 2배 아님 */
  doublesPowerAfterEchoThisTurn?: boolean;
  /** 자기장조작(트랙 M6): 자신이 플러스·마이너스면 방어·특방 +1, 아니면 실패 */
  boostsDefensesIfPlusMinus?: boolean;
  /**
   * 내던지기(트랙 M5): 지닌 도구를 던진다 — 위력은 도구의 flingPower, 도구는 소모(리사이클로 회수 가능). 도구가 없거나
   * 던질 수 없는 도구(메가스톤 등)·매직룸·서투름이면 실패. 맞은 상대에게 도구 효과(상태이상·풀죽음·나무열매·허브)가 발동한다.
   */
  flingsHeldItem?: boolean;
  /** 일렉트릭볼(트랙 M5): 자신/상대 실효 스피드 비율로 위력(40~150) */
  electroBallPower?: boolean;
  /** 하드프레스(트랙 M5): 위력 = 이 값 × 상대 남은 HP 비율 */
  targetHpRatioPower?: number;
  /** 분노의앞니(트랙 M5): 상대 현재 HP의 절반(최소 1)만큼 고정 데미지 */
  halvesTargetHp?: boolean;
  /**
   * 일격기(땅가르기·뿔드릴·가위자르기·절대영도, 트랙 M5): 맞으면 상대 현재 HP만큼 데미지. 명중 30% 고정(레벨 50 동일 가정 —
   * 명중·회피 랭크 무시), 옹골참 무효. immuneType은 그 타입에 안 통함(절대영도 → 얼음), accuracyUnlessUserType은 사용자가
   * 그 타입이 아니면 명중이 이 값(절대영도 → 얼음이 아니면 20).
   */
  oneHitKo?: { immuneType?: PokemonType; accuracyUnlessUserType?: { type: PokemonType; accuracy: number } };
  /** 목숨걸기(트랙 M5): 자신의 현재 HP만큼 고정 데미지를 주고 기절한다(빗나가거나 면역이면 기절하지 않음) */
  damageEqualsUserHp?: boolean;
  /** 원더룸·매직룸(트랙 M4): 5턴 동안 장 전체 효과. 이미 걸려 있으면 다시 쓸 때 해제(본가) */
  setsRoom?: "wonderRoom" | "magicRoom";
  /** 중력(트랙 M4): 5턴 동안 모두 접지·명중 ×5/3·공중 기술 사용 불가. 이미 걸려 있으면 실패 */
  setsGravity?: boolean;
  /** 전자부유(트랙 M4): 5턴 동안 자신이 떠올라 땅 기술을 무시. 중력·떨어뜨리기·뿌리박기·이미 떠 있으면 실패. 검은철구를 지녀도 성공하지만 철구가 있는 동안은 땅에 붙어 있다(Showdown isGrounded, 8.3 D3-fix-117) */
  setsMagnetRise?: boolean;
  /** 떨어뜨리기(트랙 M4): 맞은 상대를 물러날 때까지 땅에 떨어뜨린다 */
  groundsTarget?: boolean;
  /** 중력 중엔 쓸 수 없는 기술(공중날기·뛰어오르기·무릎차기·플라잉프레스·전자부유) */
  blockedByGravity?: boolean;
  /** 스킬스왑(트랙 M3): 자신과 상대의 특성을 맞바꾼다 */
  swapsAbilityWithTarget?: boolean;
  /** 동료만들기(트랙 M3): 상대의 특성을 자신의 특성으로 바꾼다 */
  givesAbilityToTarget?: boolean;
  /** 역할(트랙 M3): 자신의 특성을 상대의 특성으로 바꾼다 */
  copiesTargetAbility?: boolean;
  /** 위액(트랙 M3): 상대의 특성을 무효로 만든다(물러날 때까지) */
  suppressesTargetAbility?: boolean;
  /** 미러타입(트랙 M3): 자신의 타입을 상대와 같게 만든다 */
  copiesTargetTypes?: boolean;
  /** 텍스처: 자신의 타입이 첫 번째 칸 기술의 타입이 된다 */
  changesUserTypeToFirstMoveType?: boolean;
  /** 텍스처2: 상대가 마지막에 쓴 기술의 타입을 반감·무효로 받는 타입이 된다 */
  changesUserTypeToResistLastMove?: boolean;
  /** 흉내쟁이가 따라 쓸 수 없는 기술(방어류·강제교체·도구 바꾸기·다른 기술 부르기 등 — 본가 목록). */
  excludedFromCopycat?: boolean;
  /**
   * 셸암즈(Shell Side Arm) — 가라르야도란 전용기. 물리(공격 vs 상대 방어)로 낸 데미지와 특수
   * (특공 vs 상대 특방)로 낸 데미지를 둘 다 계산해, 큰 쪽 판정으로 공격한다 — 물리면 접촉기,
   * 특수면 비접촉기. 두 값이 같으면 무작위(랭크업 부가효과 포함). 도구·특성·상태이상 등 배율은
   * 물리/특수 여부를 먼저 확정한 뒤 적용한다. move.category는 "physical"로 두되 엔진이 이 플래그를
   * 보고 매 사용마다 다시 판정한다. 판정 규칙은 battlePower.shellSideArmCategory 한 곳(엔진·매치업 평가기 공용).
   * 동점은 엔진이 반반 난수, 매치업 평가기(결정적 화면)는 물리로 표시한다.
   */
  dynamicCategoryByHigherDamage?: boolean;
  /**
   * 변신(Transform) — 명중 시 사용자가 상대로 변신한다. 타입·5실능(HP 제외)·특성·능력 랭크·
   * 기술 목록을 상대와 동일하게 복사하고, 복사한 기술의 PP는 각 5(최대 PP가 5 미만이면 그 값)로
   * 채운다. 현재 HP와 주 상태이상은 유지. 이미 변신 상태면 실패. 괴짜(Ability.transformsIntoOpponentOnEntry)가
   * 등장 시 같은 처리를 자동으로 건다.
   */
  transformsIntoTarget?: boolean;
  /**
   * 뒤집어엎기(포챔스판 Topsy-Turvy): 명중 시 상대에게 현재 걸려 있는 모든 능력 랭크 변화의
   * 부호를 뒤집는다(+2 → -2, -1 → +1). 5스탯 + 명중률/회피율 랭크가 대상이고, 급소율(critStage)은
   * 흑안개(resetsAllStages)와 같은 이유로 건드리지 않는다. 데미지·위력 없는 변화기.
   */
  invertsTargetStatStages?: boolean;
  /**
   * 플라잉프레스(Flying Press): 타입 상성을 계산할 때 move.type(격투)에 더해 이 타입(비행)으로도
   * 동시에 판정해 두 배율을 곱한다 — 상대가 격투 2배·비행 2배면 최종 4배. 자속은 move.type
   * 기준으로만(사용자가 비행타입이 아니어도 비행 자속은 안 붙음, 본가 일치). typeEffectiveness에서 처리.
   */
  additionalType?: PokemonType;
  /**
   * 누르기·드래곤다이브·썬더다이브·플라잉프레스·히트스탬프·헤비봄버: 상대가 작아지기를 쓴 뒤(`minimized`, 교체하면 사라짐)면
   * 반드시 명중하고 최종 피해가 2배가 된다(위력이 아니라 최종 보정 체인, 8.3 D3-fix-87).
   */
  bonusVsMinimize?: boolean;
  /**
   * 난동(ver.1.9): 쓰면 여러 턴 동안 이 기술을 강제로 이어 쓴다(교체 불가, PP는 첫 턴만). "confuse" = 역린·꽃잎댄스·난동부리기·대격분
   * (2턴·3턴 각 50%, 끝까지 쓰면 혼란), "uproar" = 소란피기(3턴, 그동안 양쪽 모두 잠들 수 없음). 도중에 끊기면(빗나감·방어에 막힘·
   * 무효·행동불능) 혼란 없이 끝난다(사용자 결정).
   */
  rampage?: "confuse" | "uproar";
  /**
   * 숲의저주(풀)·핼러윈(고스트): 명중 시 상대의 타입 목록에 이 타입을 "추가"한다(기존 타입은 유지).
   * 배틀이 끝날 때까지 유지되며(BattleFighterState.addedType), 이후 상대가 방어측일 때 타입 상성
   * 계산에 그대로 반영된다. 이미 그 타입을 갖고 있거나 이미 다른 추가 타입이 붙어 있으면 덮어쓴다.
   */
  addsTypeToTarget?: PokemonType;
  /**
   * 송전(Ion Deluge): 명중(항상 성공)하면 "이번 턴, 아직 행동하지 않은 상대"가 이번 턴에 쓰는
   * 기술의 타입을 이 타입(전기)으로 바꾼다. 상대가 이미 이번 턴 행동을 마쳤으면 효과가 없다.
   * BattleFighterState.moveTypeOverrideThisTurn에 저장하고 턴 종료 시 해제한다.
   */
  changesTargetMoveTypeThisTurn?: PokemonType;
  /**
   * 소울비트(Clangorous Soul): 사용 시 자신의 최대 HP를 이 비율(1/3)만큼 소비하는 대신
   * statChanges로 5스탯을 올린다. 현재 HP가 소비량 이하면(=쓰면 기절) 실패한다. HP 소비는
   * statChanges 적용 직전에 처리한다.
   */
  costsHpFraction?: number;
  /**
   * 토치카(Baneful Bunker): 니들가드(protectContactDamageFraction)와 같은 방어류이면서, 접촉기를
   * 막았을 때 그 공격자를 이 주 상태이상으로 만든다(토치카=poison). 타입/특성 상태이상 면역은
   * 그대로 존중(기존 inflictStatus/isImmuneToStatus 경로 재사용). 킹실드의 protectContactPenalty와 독립.
   */
  protectContactStatus?: StatusCondition;
  /**
   * 부리캐논(Beak Blast): 힘껏펀치처럼 priority가 -3(항상 마지막)인 기술. 추가로 — 이 기술을 고른
   * 그 턴에 이 포켓몬이 접촉기로 맞으면 그 공격자가 화상을 입는다. resolveAction에서 방어측
   * defenderMove가 이 플래그를 가졌고 이번 공격이 접촉기로 명중하면 공격자에게 화상을 건다.
   */
  burnsContactAttackerBeforeResolve?: boolean;
  /**
   * 부리캐논: 이 기술을 고른 턴 시작 시 "(포켓몬)은(는) …" 형태로 안내한다(문구 뒷부분만 담는다 —
   * 예: "부리를 가열시켰다!"). runTurn의 turnStartAnnouncements에 포켓몬 이름을 붙여 push한다.
   */
  turnStartUserAnnouncement?: string;
  /** 힘껏펀치: 이 기술을 고른 턴, 쓰기 전에 피해 기술을 몸(대타 제외)에 맞으면 집중이 흐트러져 기술이 나가지 않고, 풀죽음도 걸리지 않는다 */
  losesFocusWhenHit?: boolean;
  /**
   * 마법가루(Magic Powder): 명중 시 상대의 타입을 이 타입 하나로 통째로 덮어쓴다(숲의저주의
   * addsTypeToTarget이 "추가"인 것과 달리 이건 "치환"). BattleFighterState.types를 [이 타입]으로
   * 바꾸고 배틀 끝까지 유지한다. addedType은 함께 지운다.
   */
  setsTargetType?: PokemonType;
  /**
   * 페이탈클로: 이 확률(%)로 statuses 목록 중 하나를 무작위로 골라 상대에게 건다. inflictsStatus가
   * "고정된 하나를 확률로"라면 이건 "확률에 성공하면 그 중 랜덤 하나". 타입/특성 면역은 그대로 존중.
   */
  inflictsRandomStatus?: { chance: number; statuses: StatusCondition[] };
  /**
   * G의힘(Grav Apple): 현재 중력이 활성 상태면 위력에 이 배율(1.5)을 곱한다. (이 엔진엔 아직
   * 중력 상태가 없어 상시 미발동 — 중력 도입 시 이 지점만 켜면 된다.)
   */
  powerMultiplierInGravity?: number;
  /**
   * 오라휠(Aura Wheel) — 모르페코 전용. 사용자의 꼬르륵스위치 모양(BattleFighterState.hungerMode)에
   * 따라 실제 타입이 바뀐다: 배부른모양(full)=전기, 배고픈모양(hangry)=악. 모양이 없으면 full로 간주.
   */
  hungerSwitchType?: { full: PokemonType; hangry: PokemonType };
  /**
   * 정리정돈(tidy)·고속스핀(spin): 명중 시 설치물·대타를 정리한다.
   *  - "spin"(고속스핀): 사용자 쪽 스텔스록/압정을 없애고, 사용자에게 걸린 속박(bound)·씨뿌리기
   *    (leechSeed)를 해제한다(본가 고속스핀 그대로 — 상대 쪽은 건드리지 않는다).
   *  - "tidy"(정리정돈): 양쪽 진영의 스텔스록/압정을 전부 없애고, 양쪽의 대타(substituteHp)를 없앤다.
   * (독압정·끈적끈적네트는 이 엔진에 모델링돼 있지 않아 대상 없음.)
   */
  hazardClear?: "spin" | "tidy";
  /**
   * 안개제거(Defog): 명중 시(상대 지정 기술이라 방어류에 막힌다) 양쪽 진영의 설치물
   * (스텔스록·압정뿌리기·독압정·끈적끈적네트)·스크린(리플렉터·빛의장막·오로라베일)·신비의부적을
   * 전부 없애고, 필드(terrain)도 해제한다. 날씨는 대상이 아니다(본가 규칙, 2.3 B3).
   * 상대 회피율 −1은 기존 statChanges로 이미 처리된다 — 이 플래그는 그 외의 "환경 제거" 몫만 담당.
   */
  defogsField?: boolean;
  /**
   * 시럽봄(Syrup Bomb): 명중 시 상대를 물엿범벅(syrupCoat) 상태로 만든다 — 3턴 동안 매 턴 종료 시
   * 스피드 1랭크 감소. 데미지 기술의 부가효과라 인분(blocksSecondaryEffects)·우격다짐
   * (tradesSecondaryEffectForPower)에는 발동하지 않는다.
   */
  setsSyrupCoat?: boolean;
  /**
   * 소금절이(Salt Cure): 명중 시 상대를 소금절이(saltCure) 상태로 만든다 — 배틀이 끝날 때까지
   * 매 턴 종료 시 최대 HP 1/16(상대가 강철/물 타입이면 1/8) 피해. 데미지 기술의 부가효과라
   * 인분·우격다짐에는 발동하지 않는다(공격 데미지만 들어간다).
   */
  setsSaltCure?: boolean;
  /**
   * 거대해머(Gigaton Hammer)·블러드문류: 2턴 연속으로는 쓸 수 없다. 직전 턴에 이 기술로 행동을
   * 개시했으면 이번 턴엔 실패한다(blockedReason: "usageCondition"). 그 다음 턴부터는 다시 쓸 수 있다.
   */
  cannotUseConsecutively?: boolean;
  /**
   * 분노의주먹(Rage Fist): 위력 = min(350, 50 + 50 × 이번 배틀에서 이 포켓몬이 기술로 데미지를
   * 받은 횟수). power 리터럴(50)은 폴백. 교체 시 카운터 초기화는 배틀타워 리뉴얼(교체 도입) 때.
   */
  rageFistPower?: boolean;
  /**
   * 변덕레이저(Fickle Beam): 이 확률(%)로 위력이 2배가 된다. 발동하면 전용 안내
   * "…은(는) 전력을 다하기 시작했다!"를 남긴다(ActionLogEntry.fickleBeamEmpowered).
   */
  randomDoublePower?: number;
  /**
   * 전광쌍격(Double Shock): 이 기술이 **맞힌 뒤**(피해 직후·피격 반응 앞 — 대타·탈에 막혀 피해 0이어도, 방어·빗나감·무효·흡수면 제외) 사용자의 타입 목록에서
   * 이 타입(전기)이 사라진다. 사용자가 그 타입이 아니면 기술 자체가 실패한다(Showdown `onTryMove`, PP는 깎인다). 사라진 타입은 교체로 물러났다
   * 돌아오면 종족 타입으로 복원된다(switching.ts). 두 타입 중 하나면 남은 한 타입만, 단일 타입이면 무타입이 된다(상성 등배). 단타 전용(8.3 D3-fix-63).
   */
  losesTypeAfterUse?: PokemonType;
  /**
   * 대검돌격(Glaive Rush): 이 기술을 쓴 뒤 사용자의 다음 행동 개시 전까지, 사용자를 겨냥한
   * 상대 기술이 반드시 명중하고(명중 굴림 생략) 그 데미지가 2배가 된다. 사용자가 다시 행동을
   * 개시하는 시점(resolveAction 최상단)에 해제되며, 교체로 물러나도 해제된다
   * (BattleFighterState.glaiveRushVulnerable).
   */
  glaiveRush?: boolean;
  /**
   * 코트체인지(Court Change): 명중 시 양쪽 진영의 설치물(hazards)과 스크린(screens)을 통째로
   * 맞바꾼다. 필드·날씨·트릭룸은 장 전체 효과라 대상이 아니다.
   */
  swapsSideEffects?: boolean;
  /**
   * 회생의기도(Revival Blessing): 명중 시 기절한 교대 포켓몬 1마리(가장 앞 슬롯)를 최대 HP의
   * 절반으로 부활시킨다. 벤치 부활이라 교체(pendingPivot)는 일어나지 않는다. 부활시킬 대상이
   * 없으면 실패한다(ActionLogEntry.reviveFailed).
   */
  revivesFaintedAlly?: boolean;
  /**
   * 문어굳히기(Octolock): 변화기. 명중 시 상대를 octolock 상태로 만든다 — 자기 의지로 교체
   * 불가(고스트 예외) + 매 턴 종료 시 방어·특수방어 1랭크씩 감소. 인분·우격다짐엔 걸리지
   * 않는다(부가효과 취급). 이미 걸려 있으면 재적용 안 함.
   */
  octolock?: boolean;
  /**
   * 물고버티기(Jaw Lock): 데미지 기술. 명중 시 사용자와 대상 양쪽을 jawLock 상태로 만든다 —
   * 양쪽 다 자기 의지로 교체 불가(고스트 예외). 한쪽이 자리를 비우면 양쪽 다 해제.
   */
  jawLock?: boolean;
}
