// Scoreboard page.
import { useState } from "react";
import { Trophy } from "lucide-react";
import { api, useApi } from "../api.js";
import { useAuth } from "../auth.js";
import { formatDate, timeAgo, usePageTitle } from "../utils.js";
import ScoreChart from "../components/ScoreChart.jsx";
import { Loading, LoadError } from "../components/Status.jsx";

export default function Scoreboard() {
  usePageTitle("Scoreboard");
  const [view, setView] = useState("teams");
  const { user } = useAuth();
  const teams = useApi(api.getTeams);
  const players = useApi(api.getPlayers);
  const timeline = useApi(api.getTimeline);
  const current = view === "teams" ? teams : players;
  const rows = current.data ?? [];
  const mine = view === "teams" ? user?.team : user?.username;
  const podium = [2, 1, 3].filter((place) => rows[place - 1]).map((place) => ({ place, ...rows[place - 1] }));

  return (
    <div className="container page">
      <div className="page-header">
        <h1>Scoreboard</h1>
        <p className="small muted">{teams.data?.length ?? 0} teams ranked, updated at every solve</p>
      </div>

      <div className="toggle-group" role="group" aria-label="Ranking type">
        {["teams", "players"].map((v) => (
          <button key={v} type="button" className="toggle" aria-pressed={view === v} onClick={() => setView(v)}>
            {v === "teams" ? "Teams" : "Players"}
          </button>
        ))}
      </div>

      {current.error ? (
        <div style={{ marginTop: 32 }}><LoadError error={current.error} onRetry={current.reload} /></div>
      ) : !current.data ? (
        <Loading label="Loading scoreboard" />
      ) : rows.length === 0 ? (
        <p className="empty" style={{ marginTop: 32 }}>No {view} yet. Create an account and be the first!</p>
      ) : (
      <>
      <ol className="podium" key={view} aria-label="Top 3">
        {podium.map((p) => (
          <li key={p.place} className={`place-${p.place}`}>
            <div className="podium-name">
              {p.place === 1 && <Trophy className="icon text-medium" style={{ width: 20, height: 20 }} aria-hidden="true" />}
              <p>{p.name}</p>
              <p className="small muted num">{p.score.toLocaleString("en-US")} pts</p>
            </div>
            <div className="podium-bar num" aria-label={`Place ${p.place}`}>{p.place}</div>
          </li>
        ))}
      </ol>

      {timeline.data && <ScoreChart series={timeline.data} />}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>{view === "teams" ? "Team" : "Player"}</th>
              <th className="right">Score</th>
              <th className="right hide-mobile">Solved</th>
              <th className="right hide-mobile">Last solve</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const isMine = r.name === mine;
              return (
                <tr key={r.name} className={isMine ? "mine" : ""} aria-current={isMine ? "true" : undefined}>
                  <td className="num" style={{ fontWeight: 600 }}>{i + 1}</td>
                  <td>
                    <span className={isMine ? "text-primary" : ""} style={{ fontWeight: 500 }}>{r.name}</span>
                    {r.team && <span className="muted" style={{ marginLeft: 8 }}>{r.team}</span>}
                    {isMine && <span className="tiny text-primary" style={{ marginLeft: 8 }}>(you)</span>}
                  </td>
                  <td className="right num">{r.score.toLocaleString("en-US")}</td>
                  <td className="right num hide-mobile">{r.solved}</td>
                  <td className="right muted hide-mobile">
                    <time dateTime={r.lastSolve} title={formatDate(r.lastSolve)}>{timeAgo(r.lastSolve)}</time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </>
      )}
    </div>
  );
}
