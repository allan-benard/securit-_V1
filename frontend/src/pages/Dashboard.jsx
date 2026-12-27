// Player dashboard: team, stats, progress, badges.
import { useState } from "react";
import { Link, Navigate } from "react-router";
import { Award, Copy, Flag, Medal, Trophy, UsersRound } from "lucide-react";
import { api, useApi } from "../api.js";
import { useAuth } from "../auth.js";
import { CATEGORIES, CATEGORY_LABEL, INVITE_REGEX, formatDate, timeAgo, usePageTitle } from "../utils.js";
import { CategoryIcon } from "../components/ChallengeCard.jsx";
import { Loading, LoadError } from "../components/Status.jsx";

const parisHour = (iso) => Number(new Date(iso).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Paris" }));
const BADGES = [
  { id: "first-flag", name: "First flag", description: "Submit your first correct flag.", test: ({ solves }) => solves.length > 0 },
  {
    id: "forensic-rookie", name: "Forensic rookie", description: "Solve 3 Forensic challenges.",
    test: ({ solves }) => solves.filter((s) => s.category === "forensic").length >= 3,
  },
  {
    id: "night-owl", name: "Night owl", description: "Solve a challenge between 00:00 and 05:00.",
    test: ({ solves }) => solves.some((s) => parisHour(s.at) < 5),
  },
  { id: "hard-hitter", name: "Hard hitter", description: "Solve a Hard challenge.", test: ({ solves }) => solves.some((s) => s.difficulty === "hard") },
  {
    id: "first-blood", name: "First blood", description: "Be the first team to solve a challenge.",
    test: ({ challenges, team }) => challenges.some((c) => c.firstBlood?.team === team.name),
  },
  {
    id: "all-rounder", name: "All-rounder", description: "Solve at least one challenge in every category.",
    test: ({ solves }) => CATEGORIES.every((cat) => solves.some((s) => s.category === cat)),
  },
  {
    id: "full-clear", name: "Full clear", description: "Solve every challenge in a category.",
    test: ({ challenges }) =>
      CATEGORIES.some((cat) => {
        const all = challenges.filter((c) => c.category === cat);
        return all.length > 0 && all.every((c) => c.solved);
      }),
  },
];

async function loadDashboard() {
  const [team, challenges, players] = await Promise.all([
    api.myTeam().catch((err) => (err.status === 404 ? null : Promise.reject(err))),
    api.getChallenges(),
    api.getPlayers(),
  ]);
  return { team, challenges, players };
}

export default function Dashboard() {
  usePageTitle("Dashboard");
  const { user } = useAuth();
  if (user === undefined) return <div className="container page"><Loading /></div>;
  if (user === null) return <Navigate to="/login" replace />;
  return <DashboardView user={user} />;
}

function DashboardView({ user }) {
  const { data, error, reload } = useApi(loadDashboard, user.team ?? "");

  if (error) return <div className="container page"><LoadError error={error} onRetry={reload} /></div>;
  if (!data) return <div className="container page"><Loading label="Loading your dashboard" /></div>;

  const { team, challenges, players } = data;
  const solves = team?.solves ?? [];
  const meIndex = players.findIndex((p) => p.name === user.username);
  const me = players[meIndex];
  const progress = CATEGORIES.map((category) => {
    const all = challenges.filter((c) => c.category === category);
    return { category, total: all.length, solved: all.filter((c) => c.solved).length };
  });
  const stats = [
    { label: "My points", value: (me?.score ?? 0).toLocaleString("en-US"), icon: Flag },
    { label: "Solved by my team", value: `${solves.length}/${challenges.length}`, icon: Award },
    { label: "Player rank", value: me ? `#${meIndex + 1}` : "–", icon: Trophy },
    { label: "Team rank", value: team ? `#${team.rank} of ${team.teams}` : "–", icon: UsersRound },
  ];

  return (
    <div className="container page">
      <section className="panel welcome">
        <div className="welcome-user">
          <span className="avatar avatar-lg" aria-hidden="true">{user.username.slice(0, 2).toUpperCase()}</span>
          <div>
            <h1>Welcome back, {user.username}</h1>
            <p className="small muted">{team ? `Team ${team.name}` : "No team yet"}</p>
          </div>
        </div>
        {team && (
          <p className="inline-icon small">
            <Medal className="icon text-medium" aria-hidden="true" /> Team score
            <strong className="num" style={{ fontSize: 18 }}>{team.score.toLocaleString("en-US")}</strong>
          </p>
        )}
      </section>

      <TeamPanel team={team} />

      <dl className="stat-cards">
        {stats.map((s) => (
          <div key={s.label} className="panel">
            <dt className="inline-icon"><s.icon className="icon" aria-hidden="true" />{s.label}</dt>
            <dd className="num">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="two-cols">
        <section className="panel" aria-labelledby="progress">
          <h2 id="progress" className="section-title">Progress by category</h2>
          <ul className="progress-list">
            {progress.map((p, i) => (
              <li key={p.category}>
                <div className="progress-head">
                  <span className="inline-icon"><CategoryIcon category={p.category} />{CATEGORY_LABEL[p.category]}</span>
                  <span className="muted num">{p.solved}/{p.total}</span>
                </div>
                <div className="progress" role="progressbar" aria-label={`${CATEGORY_LABEL[p.category]} progress`}
                  aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.solved}>
                  <span style={{ width: `${p.total ? (p.solved / p.total) * 100 : 0}%`, animationDelay: `${0.1 + i * 0.08}s` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel" aria-labelledby="recent">
          <h2 id="recent" className="section-title">Recent solves</h2>
          {solves.length === 0 ? (
            <p className="small muted" style={{ marginTop: 16 }}>
              Nothing yet. <Link className="link" to="/challenges">Pick a challenge</Link> and capture your first flag.
            </p>
          ) : (
            <ol className="timeline">
              {solves.slice(0, 5).map((s) => (
                <li key={s.challenge}>
                  <div className="timeline-row">
                    <Link to={`/challenges/${s.challenge}`} className="inline-icon" style={{ fontWeight: 500 }}>
                      <CategoryIcon category={s.category} />{s.title}
                    </Link>
                    <span className="small text-primary num">+{s.points}</span>
                  </div>
                  <time dateTime={s.at} className="mono tiny muted">
                    {formatDate(s.at)} ({timeAgo(s.at)}){s.by && ` by ${s.by}`}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 24 }} aria-labelledby="badges">
        <h2 id="badges" className="section-title">Team badges</h2>
        <ul className="badges">
          {BADGES.map((b) => {
            const earned = Boolean(team) && b.test({ solves, challenges, team });
            return (
              <li key={b.id} className={`badge-item ${earned ? "earned" : "locked"}`}>
                <Award className={`icon ${earned ? "text-primary" : "muted"}`} style={{ width: 20, height: 20 }} aria-hidden="true" />
                <div>
                  <p>{b.name}</p>
                  <p className="tiny muted">{earned ? b.description : `To earn it: ${b.description}`}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function TeamPanel({ team }) {
  const { refresh } = useAuth();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (team) {
    return (
      <section className="panel team-panel" aria-labelledby="team">
        <h2 id="team" className="section-title">My team: {team.name}</h2>
        <p className="small muted" style={{ marginTop: 8 }}>
          Invite code, to give to your teammates only (6 members max):
          <span className="invite">{team.inviteCode}</span>
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Copy the invite code"
            onClick={() => navigator.clipboard?.writeText(team.inviteCode)}>
            <Copy className="icon" aria-hidden="true" />
          </button>
        </p>
        <ul className="team-members" aria-label="Members">
          {team.members.map((m) => <li key={m}>{m}</li>)}
        </ul>
      </section>
    );
  }

  const send = (action) => async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await action();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const validName = /^[\w .-]{3,30}$/.test(name.trim());
  const validCode = INVITE_REGEX.test(code.trim().toUpperCase());

  return (
    <section className="panel team-panel" aria-labelledby="team">
      <h2 id="team" className="section-title">Join the game</h2>
      <p className="small muted" style={{ marginTop: 8 }}>Flags are scored per team. Create one, or join a teammate with an invite code.</p>
      <div className="team-forms">
        <form onSubmit={send(() => api.createTeam(name.trim()))}>
          <label htmlFor="team-name">Team name</label>
          <input id="team-name" className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={loading || !validName}>Create team</button>
        </form>
        <form onSubmit={send(() => api.joinTeam(code.trim().toUpperCase()))}>
          <label htmlFor="team-code">Invite code</label>
          <input id="team-code" className="input mono" placeholder="AB12-CD34" maxLength={9} autoComplete="off"
            style={{ textTransform: "uppercase" }} value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" className="btn btn-outline" disabled={loading || !validCode}>Join team</button>
        </form>
      </div>
      {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
    </section>
  );
}
