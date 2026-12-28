import type { useBattleTournament } from "../hooks/useBattleTournament";
import { displayBracket, entryProblem, inProgress, opponentIdOf, type TournamentRun } from "../lib/battleTournament";
import { SAMPLE_PARTIES } from "../lib/data";
import type { PartySlots } from "../types/party";
import "./BattleSeriesPanel.css";
import "./TournamentPanel.css";

const ROUNDS = ["8강", "준결승", "결승", "우승"];
/** 이긴 수별 결과 */
const RESULTS = ["8강 탈락", "준결승 탈락", "준우승", "🏆 우승!"];

const nameOf = (run: TournamentRun, seat: number) =>
  seat === 0 ? "나" : (SAMPLE_PARTIES.find((p) => p.id === run.opponents[seat - 1])?.name ?? "?");

/** 라운드별 세로 대진표. 승패가 난 경기는 이긴 쪽을 굵게 쓰고 "승"을 붙인다 */
function Bracket({ run }: { run: TournamentRun }) {
  const rounds = displayBracket(run);
  return (
    <>
      {ROUNDS.map((label, round) => {
        const seats = rounds[round];
        const winners = rounds[round + 1];
        return (
          <div key={label} className="tournament-round">
            <strong>{label}</strong>
            {!seats ? (
              <p>아직 정해지지 않았어요</p>
            ) : (
              <ul>
                {Array.from({ length: Math.ceil(seats.length / 2) }, (_, i) => {
                  const match = seats.slice(2 * i, 2 * i + 2);
                  return (
                    <li key={match[0]} className={match.includes(0) ? "is-mine" : undefined}>
                      {match.map((seat, k) => (
                        <span key={seat} className={match.length < 2 || !winners ? "is-open" : winners.includes(seat) ? "is-won" : "is-lost"}>
                          {k === 1 && <span className="tournament-vs">vs</span>}
                          {nameOf(run, seat)}
                          {match.length > 1 && winners?.includes(seat) && " (승)"}
                        </span>
                      ))}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </>
  );
}

interface TournamentPanelProps {
  tournament: ReturnType<typeof useBattleTournament>;
  /** 내 진영의 6칸 — 시작이 막힌 이유를 본다 */
  party: PartySlots;
  frontierActive: boolean;
  onStart: () => void;
  onResume: () => void;
}

/** 토너먼트(9.1 T3) 패널 — 프런티어 패널 아래. 시작·이어 하기·포기와 대진표·결과를 보여 준다 */
export function TournamentPanel({ tournament, party, frontierActive, onStart, onResume }: TournamentPanelProps) {
  const { save, active, ended } = tournament;
  const { run } = save;
  const running = inProgress(run);
  const frontierReason = frontierActive ? "배틀 프런티어를 종료한 뒤에 할 수 있어요" : null;
  // 이어 하기는 내 파티를 저장본에서 채우므로 프런티어만 본다
  const blocked = running ? (active ? null : frontierReason) : (frontierReason ?? entryProblem(party));
  const wins = run?.wins ?? 0;
  const final = run && !running ? displayBracket(run) : null;
  const champion = final?.[3]?.[0];
  const runnerUp = final?.[2]?.find((seat) => seat !== champion);
  const nextName = SAMPLE_PARTIES.find((p) => p.id === opponentIdOf(run))?.name;

  function forfeit() {
    if (window.confirm("대회를 포기하면 탈락으로 처리되고 되돌릴 수 없어요. 포기할까요?")) tournament.forfeit();
  }

  return (
    <div className="battle-series">
      <span className="battle-series-text">
        <strong>토너먼트</strong> — 8강을 3연승하면 우승해요. 시작할 때의 내 6마리가 끝까지 고정되고, 선출은 판마다 해요. 대전 중에 나가면 탈락해요.
        <br />
        도전 <strong>{save.entries}회</strong> · 우승 <strong>{save.titles}회</strong>
        {running && (
          <>
            <br />
            {ROUNDS[wins]} · 다음 상대: <strong>{nextName}</strong>
            {active && " · 아래에서 선출해 대전하세요"}
          </>
        )}
        {final && champion !== undefined && runnerUp !== undefined && (
          <>
            <br />
            <strong>{RESULTS[wins]}</strong> · 우승: {nameOf(run!, champion)} · 준우승: {nameOf(run!, runnerUp)}
          </>
        )}
        {blocked && (
          <>
            <br />
            {blocked}
          </>
        )}
      </span>
      {running ? (
        <>
          {active ? (
            <button type="button" className="battle-setup-load-party tap-target" onClick={tournament.stop}>
              잠시 나가기
            </button>
          ) : (
            <button type="button" className="battle-setup-load-party tap-target" disabled={!!blocked} onClick={onResume}>
              이어 하기
            </button>
          )}
          <button type="button" className="battle-setup-load-party tap-target" onClick={forfeit}>
            포기
          </button>
        </>
      ) : (
        <button type="button" className="battle-setup-load-party tap-target" disabled={!!blocked} onClick={onStart}>
          토너먼트 시작
        </button>
      )}
      {run && (
        <details className="battle-series-details" open={active || ended}>
          <summary>{running ? "대진표" : "지난 대진표"}</summary>
          <Bracket run={run} />
        </details>
      )}
    </div>
  );
}
