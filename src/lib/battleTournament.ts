import tiersJson from "../data/samplePartyTiers.json";
import type { PartySlots, SamplePartyPreset } from "../types/party";
import { shuffled } from "./battleSeries";
import { cleanSlot } from "./mySamples";

/**
 * 토너먼트(9.1) — 8강을 3연승하면 우승. 전부 순수 함수이고, 할 일이 없으면 받은 객체를 그대로 돌려준다.
 * 자리 0이 나, 1~7이 샘플이다. 8강은 (0,1) (2,3) (4,5) (6,7). 대진표는 저장하지 않고 상대 id와 내 진행 상황에서 계산한다.
 */

export interface TournamentRun {
  /** 샘플 id 7개 — opponents[i]가 자리 i+1 */
  opponents: string[];
  /** 시작 때 고정한 내 6마리 사본 */
  party: PartySlots;
  /** 0~3. 3이면 우승 */
  wins: number;
  /** 패배·이탈·포기 */
  lost: boolean;
  /** 판이 시작됐는데 결과가 없음 — 다음에 열 때 이탈(= 패배)로 정산한다 */
  playing: boolean;
}

export interface TournamentSave {
  /** 도전 횟수(시작 때 +1) */
  entries: number;
  titles: number;
  /** 진행 중이거나 직전에 끝난 대회 1개 */
  run: TournamentRun | null;
}

export const EMPTY_TOURNAMENT: TournamentSave = { entries: 0, titles: 0, run: null };

const TIER_OF: Record<string, string> = tiersJson;
/** 자리 1~7의 등급 — 이 등급과 정확히 같은 샘플만 뽑는다 */
const SEAT_TIERS = ["중", "상", "중", "최상", "중", "상", "상"];
/** 남의 경기의 승자를 정하는 자리별 강함(같으면 앞 자리). 상-상(6 대 7)의 무작위는 뽑을 때 섞은 순서가 맡는다 */
const STRENGTH = [0, 1, 2, 1, 3, 1, 2, 2];
/** 이긴 수별 내 상대의 자리 */
const MY_FOE_SEATS = [1, 2, 4];
/** 이긴 수별 AI 단계(RANK_AI_PROFILES 인덱스) */
export const AI_LEVELS = [2, 4, 7];

const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

export function isTournamentSave(value: unknown): value is TournamentSave {
  const v = value as TournamentSave;
  if (!v || typeof v !== "object" || !isCount(v.entries) || !isCount(v.titles)) return false;
  const run = v.run;
  if (run === null) return true;
  return (
    !!run &&
    typeof run === "object" &&
    Array.isArray(run.opponents) &&
    run.opponents.length === 7 &&
    run.opponents.every((id) => typeof id === "string") &&
    Array.isArray(run.party) &&
    run.party.length === 6 &&
    isCount(run.wins) &&
    run.wins <= 3 &&
    typeof run.lost === "boolean" &&
    typeof run.playing === "boolean" &&
    // 서로 맞지 않는 상태
    !(run.lost && (run.playing || run.wins === 3)) &&
    !(run.playing && run.wins === 3)
  );
}

export const inProgress = (run: TournamentRun | null): run is TournamentRun => !!run && !run.lost && run.wins < 3;

/** 깨진 저장본에도 예외가 나지 않아야 해서 isUsableSample이 아니라 cleanSlot을 쓴다 */
const usable = (party: PartySlots) => party.every((slot) => cleanSlot(slot) !== null);

/** 참가할 수 없는 이유(없으면 null) — 6마리를 다 채우고 모두 기술이 1개 이상이어야 한다 */
export function entryProblem(party: PartySlots): string | null {
  if (party.some((slot) => slot === null)) return "내 파티 6마리를 모두 채워 주세요";
  if (!usable(party)) return "쓸 수 없는 칸이 있어요. 다시 골라 주세요";
  return party.some((slot) => slot!.moves.every((move) => move === null)) ? "기술이 없는 포켓몬이 있어요" : null;
}

export const canEnter = (party: PartySlots) => entryProblem(party) === null;

export function startRun(save: TournamentSave, party: PartySlots, samples: readonly SamplePartyPreset[], random: () => number = Math.random): TournamentSave {
  if (inProgress(save.run) || !canEnter(party)) return save;
  const pools: Record<string, string[]> = {};
  for (const tier of new Set(SEAT_TIERS)) pools[tier] = shuffled(samples.filter((s) => TIER_OF[s.id] === tier).map((s) => s.id), random);
  const opponents = SEAT_TIERS.map((tier) => pools[tier].pop()!);
  return { ...save, entries: save.entries + 1, run: { opponents, party: structuredClone(party), wins: 0, lost: false, playing: false } };
}

export function beginGame(save: TournamentSave): TournamentSave {
  return inProgress(save.run) && !save.run.playing ? { ...save, run: { ...save.run, playing: true } } : save;
}

/** 무승부는 패배 */
export function finishGame(save: TournamentSave, winner: "a" | "b" | "draw"): TournamentSave {
  if (!save.run?.playing) return save;
  if (winner !== "a") return { ...save, run: { ...save.run, lost: true, playing: false } };
  const wins = save.run.wins + 1;
  return { ...save, titles: save.titles + (wins === 3 ? 1 : 0), run: { ...save.run, wins, playing: false } };
}

export const settleAbandonedTournament = (save: TournamentSave) => finishGame(save, "b");

/** 판 사이의 포기 */
export function forfeit(save: TournamentSave): TournamentSave {
  return inProgress(save.run) && !save.run.playing ? { ...save, run: { ...save.run, lost: true } } : save;
}

/** 상대 샘플이 사라졌거나 내 사본을 못 쓰면 대회를 버린다. 끝나지 않은 대회는 도전 횟수도 되돌린다 */
export function dropUnusable(save: TournamentSave, sampleIds: readonly string[]): TournamentSave {
  const { run } = save;
  if (!run || (run.opponents.every((id) => sampleIds.includes(id)) && usable(run.party))) return save;
  return { ...save, entries: Math.max(0, save.entries - (inProgress(run) ? 1 : 0)), run: null };
}

export const opponentIdOf = (run: TournamentRun | null) => (inProgress(run) ? run.opponents[MY_FOE_SEATS[run.wins] - 1] : null);

/** 라운드별 자리 번호 [8강 8, 준결승 4, 결승 2, 우승 1]. 치르지 않은 라운드는 null. 탈락하면 나를 이긴 상대가 올라가 끝까지 정한다 */
export function bracketOf(run: TournamentRun): (number[] | null)[] {
  const rounds: (number[] | null)[] = [[0, 1, 2, 3, 4, 5, 6, 7]];
  for (let round = 0; round < 3; round++) {
    const seats = rounds[round];
    if (!seats || (round >= run.wins && !run.lost)) {
      rounds.push(null);
      continue;
    }
    rounds.push(
      Array.from({ length: seats.length / 2 }, (_, i) => {
        const [x, y] = [seats[2 * i], seats[2 * i + 1]];
        if (x === 0) return round < run.wins ? 0 : y; // 내 경기(나는 늘 앞 자리)
        return STRENGTH[y] > STRENGTH[x] ? y : x;
      }),
    );
  }
  return rounds;
}

/**
 * 화면에 그릴 8강 자리 순서 — 저장 순서대로 그리면 늘 위쪽이 이겨 결승 상대가 드러난다. 상대 id의 해시(FNV-1a) 상위 4비트로 섞어
 * 저장할 값 없이 새로고침해도 같다. 내 자리는 늘 맨 위다.
 */
function seatOrder(opponents: readonly string[]) {
  let h = 0x811c9dc5;
  for (const c of opponents.join("")) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  const bits = h >>> 28;
  const pair = (x: number, y: number, bit: number) => (bits & bit ? [y, x] : [x, y]);
  const [p45, p67] = [pair(4, 5, 2), pair(6, 7, 4)];
  return [0, 1, ...pair(2, 3, 1), ...(bits & 8 ? [...p67, ...p45] : [...p45, ...p67])];
}

/** bracketOf의 각 라운드를 화면 순서로. 한 라운드의 자리들은 8강 순서에서 겹치지 않는 구간의 승자라 정렬해도 짝이 유지된다 */
export function displayBracket(run: TournamentRun): (number[] | null)[] {
  const order = seatOrder(run.opponents);
  return bracketOf(run).map((seats) => seats && [...seats].sort((x, y) => order.indexOf(x) - order.indexOf(y)));
}
