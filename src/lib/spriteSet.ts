import { useSyncExternalStore } from "react";

/**
 * 8.4 C1: 포켓몬 이미지 세트(기본 ↔ 30주년) 설정. 기기 설정이라 파티 백업·클라우드에는 넣지 않는다.
 */
const KEY = "champions-party-sim.sprite-set.v1";
const ON = "30주년";

const listeners = new Set<() => void>();
let current = read();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === ON;
  } catch {
    return false; // 저장소를 못 쓰는 환경(시험의 서버 렌더링 등)
  }
}

export function setAnniversary(next: boolean): void {
  current = next;
  try {
    if (next) localStorage.setItem(KEY, ON);
    else localStorage.removeItem(KEY);
  } catch {
    /* 저장만 못 한다 — 이번 화면에는 반영된다 */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAnniversary(): boolean {
  return useSyncExternalStore(subscribe, () => current, () => false);
}
