import { useState } from "react";
import { SAMPLE_PARTIES } from "../lib/data";
import * as tournament from "../lib/battleTournament";
import { loadBattleTournament, saveBattleTournament } from "../lib/storage";
import type { PartySlots, SamplePartyPreset } from "../types/party";

const SAMPLE_IDS = SAMPLE_PARTIES.map((p) => p.id);
const sampleOf = (id: string | null): SamplePartyPreset | null => SAMPLE_PARTIES.find((p) => p.id === id) ?? null;

/**
 * 토너먼트(9.1) 저장·복원 — 판단은 battleTournament.ts가 하고 여기는 저장만 한다. 진행자 모양은 프런티어·랭크와 같다.
 * 앱을 열 때 쓸 수 없는 대회는 버리고, 결과 없이 끝난 판은 이탈(= 패배)로 정산한다.
 */
export function useBattleTournament() {
  const [save, setSave] = useState(() => {
    const loaded = loadBattleTournament();
    const settled = tournament.settleAbandonedTournament(tournament.dropUnusable(loaded, SAMPLE_IDS));
    if (settled !== loaded) saveBattleTournament(settled);
    return settled;
  });
  const [on, setOn] = useState(false);
  const { run } = save;
  /** 끝난 대회는 꺼진 것으로 본다 */
  const active = on && tournament.inProgress(run);
  const current = active ? sampleOf(tournament.opponentIdOf(run)) : null;

  function update(next: tournament.TournamentSave) {
    if (next === save) return;
    setSave(next);
    saveBattleTournament(next);
  }

  /** 새 대회를 시작하고 첫 상대를 돌려준다. 시작할 수 없으면 null */
  function start(party: PartySlots): SamplePartyPreset | null {
    const next = tournament.startRun(save, party, SAMPLE_PARTIES);
    if (next === save) return null;
    update(next);
    setOn(true);
    return sampleOf(tournament.opponentIdOf(next.run));
  }

  /** 남은 대회를 이어 한다 — 다음 상대와 시작 때 고정한 내 파티를 돌려준다 */
  function resume() {
    const opponent = sampleOf(tournament.opponentIdOf(run));
    if (!run || !opponent) return null;
    setOn(true);
    return { opponent, party: run.party };
  }

  return {
    save,
    active,
    /** 켜 둔 대회가 방금 끝났다(다음 판을 시작하면 stop으로 끈다) */
    ended: on && !!run && !tournament.inProgress(run),
    current,
    aiLevel: current && run ? tournament.AI_LEVELS[run.wins] : null,
    start,
    resume,
    /** 내 파티는 시작 때 사본이 정본이라 인자를 받지 않는다 */
    begin: () => update(tournament.beginGame(save)),
    record: (winner: "a" | "b" | "draw") => update(tournament.finishGame(save, winner)),
    /** record가 반영된 뒤의 지금 상대가 다음 상대다. 우승·탈락이면 null */
    next: () => current,
    /** 이어 하기 전에 포기해도 결과가 펼쳐지게 켠다 */
    forfeit: () => {
      update(tournament.forfeit(save));
      setOn(true);
    },
    /** 대회를 남겨 두고 나온다(포기 아님) */
    stop: () => setOn(false),
  };
}
