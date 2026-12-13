import type { PokemonType } from "../types/pokemon-type";
import type { WeatherKind } from "../types/weather";
import type { Move } from "../types/move";
import { modify4096 } from "./damageFormula";

/**
 * UI에서 날씨를 시각적으로 표시할 때 쓰는 "이 날씨가 강화하는 타입". TYPE_COLORS와 조합해
 * 배틀 보드 배경색을 그 타입 색으로 물들이는 데 쓴다(비=물색, 모래바람=바위색, 눈=얼음색, 쾌청=불꽃색).
 */
export const WEATHER_ACCENT_TYPE: Record<WeatherKind, PokemonType> = {
  비: "물",
  모래바람: "바위",
  눈: "얼음",
  쾌청: "불꽃",
};

/**
 * 날씨가 기술 데미지에 주는 기본 배율. 본가 기준 그대로 적용한다(챔피언스도 동일하다고 가정 —
 * Phase 3 문서 3절 "확인 필요" 항목, 실측으로 다르다고 확인되면 이 표만 고치면 된다).
 * 비=물타입 1.5배/불타입 0.5배, 쾌청=불타입 1.5배/물타입 0.5배. 모래바람/눈은 데미지 배율 없음
 * (모래바람의 바위 특방·눈의 얼음 방어 1.5배는 방어 쪽 계산이라 getWeatherDefenseMultiplier가 다룬다).
 */
export function getWeatherDamageMultiplier(
  weather: WeatherKind | undefined,
  moveType: PokemonType | null,
): number {
  if (!weather || !moveType) return 1;
  if (weather === "비") {
    if (moveType === "물") return 1.5;
    if (moveType === "불꽃") return 0.5;
  }
  if (weather === "쾌청") {
    if (moveType === "불꽃") return 1.5;
    if (moveType === "물") return 0.5;
  }
  return 1;
}

/**
 * 날씨가 방어측 내구에 주는 배율(본가): 모래바람이면 바위 타입의 특방 1.5배, 눈이면 얼음 타입의 방어 1.5배.
 * defenseStat은 이번 기술이 실제로 읽는 방어 축(사이코쇼크류는 특수기라도 방어). bulkMultiplier에 곱한다.
 */
export function getWeatherDefenseMultiplier(
  weather: WeatherKind | undefined,
  defenderTypes: readonly PokemonType[],
  defenseStat: "def" | "spd",
): number {
  if (weather === "모래바람" && defenseStat === "spd" && defenderTypes.includes("바위")) return 1.5;
  if (weather === "눈" && defenseStat === "def" && defenderTypes.includes("얼음")) return 1.5;
  return 1;
}

/**
 * 웨더볼(Move.weatherBall) 전용. 날씨가 있으면 실제 타입을 그 날씨 강화 타입(WEATHER_ACCENT_TYPE)으로
 * 바꾸고 위력을 2배로 만든다. 날씨가 없으면 원본 그대로(노말 50). fieldEffects의 applyFieldPulse와
 * 같은 형태 — resolveMoveContext(상성·자속) 전에 적용해야 바뀐 타입이 반영된다.
 */
export function applyWeatherBall(
  move: Move,
  weather: WeatherKind | undefined,
): { type: PokemonType | null; power: number | null } {
  if (!move.weatherBall || !weather) return { type: move.type, power: move.power };
  return {
    type: WEATHER_ACCENT_TYPE[weather],
    power: move.power === null ? null : move.power * 2,
  };
}

/**
 * 솔라빔·솔라블레이드(Move.halvesPowerInRainSandSnow): 위력은 비·모래바람·눈에서만 절반이다(Showdown `weakWeathers`).
 * 날씨 없음·쾌청은 정상이고, 메가솔라 보유자는 자기 기술을 항상 쾌청 취급해 어느 날씨든 정상(8.3 D3-fix-22 — 옛 구현은 쾌청이 아니면 날씨 없음도 절반이었다).
 * weather는 날씨부정을 반영한 유효 날씨다.
 */
export function solarPowerHalved(move: Move, weather: WeatherKind | undefined, treatsOwnWeatherAsSun: boolean | undefined): boolean {
  return !!move.halvesPowerInRainSandSnow && !treatsOwnWeatherAsSun && (weather === "비" || weather === "모래바람" || weather === "눈");
}

/**
 * 광합성·달빛·아침햇살(Move.healsWeatherDependent) 전용 회복 배율. Showdown `factor`: 쾌청 0.667(=2732/4096, 2/3이 아니다), 날씨 없음 0.5,
 * 그 외 날씨(비/모래바람/눈) 0.25 — 전부 최대 HP 기준.
 */
export function computeWeatherHealFraction(weather: WeatherKind | undefined): number {
  if (weather === "쾌청") return 0.667;
  if (!weather) return 0.5;
  return 0.25;
}

/** 광합성류 회복량 = Showdown `modify(maxHp, factor)`(4096분율, 0.5는 내림) — 엔진·AI 공용(8.3 D3-fix-30. 옛 `floor(maxHp × 비율)`은 일부 최대 HP에서 1 적었다) */
export function weatherHealAmount(maxHp: number, weather: WeatherKind | undefined): number {
  return modify4096(maxHp, computeWeatherHealFraction(weather));
}

/** 고정 비율 회복 기술(healsFraction) 회복량 = Showdown `Math.round(baseMaxhp × 비율)`(gen 5+, 0.5는 올림). 치유파동 `ceil(×0.5)`과 같은 값 — 엔진·AI 공용(8.3 D3-fix-88) */
export function moveHealAmount(maxHp: number, fraction: number): number {
  return Math.round(maxHp * fraction);
}

/** 꿀꺽 회복량 = Showdown `modify(maxhp, [0.25, 0.5, 1][비축 − 1])`(4096분율, 0.5는 내림) — 엔진·AI 공용(8.3 D3-fix-88) */
export function swallowHealAmount(maxHp: number, stockpile: number): number {
  return modify4096(maxHp, [0.25, 0.5, 1][Math.min(stockpile, 3) - 1]);
}
