// Challenge page: description, files, hints, flag form.
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import Markdown from "react-markdown";
import { CheckCircle2, ChevronDown, Droplet, FileDown, Lightbulb, Loader2, Lock, User, Users } from "lucide-react";
import { api, useApi } from "../api.js";
import { useAuth } from "../auth.js";
import { CATEGORY_LABEL, FLAG_FORMAT, FLAG_PATTERN, formatDate, timeAgo, usePageTitle } from "../utils.js";
import ChallengeCard, { CategoryIcon, DifficultyBadge } from "../components/ChallengeCard.jsx";
import { Loading, LoadError } from "../components/Status.jsx";
import NotFound from "./NotFound.jsx";

export default function ChallengeDetail() {
  const { id } = useParams();
  return <ChallengeView key={id} id={id} />;
}

function ChallengeView({ id }) {
  const { user } = useAuth();
  const authKey = user ? `${user.username}/${user.team}` : String(user);
  const { data: challenge, error, reload } = useApi(() => api.getChallenge(id), authKey);
  const { data: all = [] } = useApi(api.getChallenges, authKey);
  usePageTitle(challenge?.title ?? (error?.status === 404 ? "Challenge not found" : "Challenge"));

  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="container page"><LoadError error={error} onRetry={reload} /></div>;
  if (!challenge) return <div className="container page"><Loading label="Loading challenge" /></div>;

  const titleOf = (slug) => all.find((c) => c.id === slug)?.title ?? slug;
  const related = all.filter((c) => c.category === challenge.category && c.id !== challenge.id).slice(0, 3);
  const locked = challenge.locked;

  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/challenges">Challenges</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link to={`/challenges?cat=${challenge.category}`}>{CATEGORY_LABEL[challenge.category]}</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" style={{ color: "var(--text)" }}>{challenge.title}</li>
        </ol>
      </nav>

      <div className="detail">
        <div className="detail-main">
          <p className="inline-icon small muted">
            <CategoryIcon category={challenge.category} /> {CATEGORY_LABEL[challenge.category]}
          </p>
          <div className="detail-title">
            <h1>{challenge.title}</h1>
            <DifficultyBadge difficulty={challenge.difficulty} />
          </div>

          {locked ? (
            <div className="panel locked-box">
              <Lock className="icon muted" aria-hidden="true" />
              <p>
                This challenge is locked. Solve{" "}
                <Link className="link" to={`/challenges/${challenge.requires}`}>{titleOf(challenge.requires)}</Link> first.
              </p>
            </div>
          ) : (
            <>
              <div className="markdown">
                <Markdown skipHtml>{challenge.description}</Markdown>
              </div>

              <section aria-labelledby="files">
                <h2 id="files" className="section-title">Files</h2>
                {challenge.files.length === 0 ? (
                  <p className="small muted">No file: everything happens on the target.</p>
                ) : (
                  <>
                    <ul className="file-list">
                      {challenge.files.map((f) => (
                        <li key={f.name}>
                          <span className="inline-icon mono small"><FileDown className="icon muted" aria-hidden="true" />{f.name}</span>
                          <span className="small muted num">{f.size}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="tiny muted" style={{ marginTop: 8 }}>
                      Downloads will be served by the backend once the challenge servers are online.
                    </p>
                  </>
                )}
              </section>

              <section aria-labelledby="hints">
                <h2 id="hints" className="section-title">Hints</h2>
                <Hints challengeId={challenge.id} costs={challenge.hintCosts} unlocked={challenge.unlockedHints} />
              </section>

              <section aria-labelledby="submit">
                <h2 id="submit" className="section-title">Submit flag</h2>
                <FlagForm challengeId={challenge.id} alreadySolved={challenge.solved} onSolved={reload} />
              </section>
            </>
          )}
        </div>

        <aside className="side">
          <dl className="panel side-stats">
            <div>
              <dt className="sr-only">Points</dt>
              <dd><span className="big num">{challenge.points}</span> <span className="muted">points</span></dd>
            </div>
            <div><Users className="icon muted" aria-hidden="true" /><dt className="sr-only">Solves</dt><dd>{challenge.solves} solves</dd></div>
            {challenge.firstBlood && (
              <div>
                <Droplet className="icon text-hard" aria-hidden="true" />
                <dt>First blood:</dt>
                <dd>
                  {challenge.firstBlood.team}{" "}
                  <time className="muted" dateTime={challenge.firstBlood.at} title={formatDate(challenge.firstBlood.at)}>
                    {timeAgo(challenge.firstBlood.at)}
                  </time>
                </dd>
              </div>
            )}
            <div><User className="icon muted" aria-hidden="true" /><dt>Author:</dt><dd>{challenge.author}</dd></div>
          </dl>

          <section aria-labelledby="related">
            <h2 id="related" className="section-title">Related challenges</h2>
            <div className="related">
              {related.map((c) => (
                <ChallengeCard key={c.id} challenge={c} solved={c.solved} lockedBy={c.locked ? titleOf(c.requires) : undefined} />
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Hints({ challengeId, costs, unlocked = [] }) {
  const { user } = useAuth();
  const [revealed, setRevealed] = useState(() => Object.fromEntries(unlocked.map((h) => [h.index, h.text])));
  const [confirm, setConfirm] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef(null);

  useEffect(() => {
    if (confirm !== null) dialogRef.current.showModal();
  }, [confirm]);

  if (costs.length === 0) return <p className="small muted">No hints for this one.</p>;

  const close = () => {
    dialogRef.current.close();
    setConfirm(null);
    setError("");
  };
  const unlock = async () => {
    setLoading(true);
    try {
      const hint = await api.unlockHint(challengeId, confirm);
      setRevealed({ ...revealed, [confirm]: hint.text });
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="hints">
        {costs.map((cost, i) => (
          <details key={i}>
            <summary>
              {revealed[i] ? <Lightbulb className="icon text-medium" aria-hidden="true" /> : <Lock className="icon muted" aria-hidden="true" />}
              Hint {i + 1} <span className="small muted" style={{ fontWeight: 400 }}>({cost} points)</span>
              <ChevronDown className="icon chevron muted" aria-hidden="true" />
            </summary>
            <div className="hint-body">
              {revealed[i] ? (
                <p>{revealed[i]}</p>
              ) : !user?.team ? (
                <p className="small muted">
                  {user ? "Join a team on your dashboard" : <><Link className="link" to="/login">Log in</Link> and join a team</>} to unlock hints.
                </p>
              ) : (
                <>
                  <p className="small muted">Unlocking this hint removes {cost} points from your team score.</p>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirm(i)}>Unlock hint</button>
                </>
              )}
            </div>
          </details>
        ))}
      </div>

      <dialog ref={dialogRef} onClose={() => setConfirm(null)} aria-labelledby="hint-dialog-title">
        <h2 id="hint-dialog-title">Unlock hint {confirm !== null && confirm + 1}?</h2>
        <p className="small muted" style={{ marginTop: 8 }}>
          It costs {confirm !== null && costs[confirm]} points and can&apos;t be undone.
        </p>
        {error && <p className="small text-hard" role="alert" style={{ marginTop: 8 }}>{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="btn btn-outline" onClick={close}>Keep my points</button>
          <button type="button" className="btn btn-primary" onClick={unlock} disabled={loading}>
            Unlock for {confirm !== null && costs[confirm]} points
          </button>
        </div>
      </dialog>
    </>
  );
}

function FlagForm({ challengeId, alreadySolved, onSolved }) {
  const { user } = useAuth();
  const [flag, setFlag] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [points, setPoints] = useState(null);
  const [waitUntil, setWaitUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (waitUntil <= now) return;
    const t = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [waitUntil, now]);
  const secondsLeft = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  if (points !== null || alreadySolved) {
    return (
      <div className="success-box" role="status">
        <CheckCircle2 className="icon text-primary" style={{ width: 20, height: 20 }} aria-hidden="true" />
        {points ? `Flag accepted. +${points} points.` : "Your team already solved this challenge."}
      </div>
    );
  }
  if (!user) {
    return (
      <p className="small muted">
        <Link className="link" to="/login">Log in</Link> to submit a flag.
      </p>
    );
  }
  if (!user.team) {
    return (
      <p className="small muted">
        Flags are scored per team. <Link className="link" to="/dashboard">Create or join a team</Link> first.
      </p>
    );
  }

  const fail = (message) => {
    setError(message);
    setShake(true);
    setTimeout(() => setShake(false), 300);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!FLAG_PATTERN.test(flag.trim())) return fail(`Flags look like ${FLAG_FORMAT}.`);
    setLoading(true);
    try {
      const res = await api.submitFlag(challengeId, flag.trim());
      if (!res.correct) return fail("Wrong flag. Check it and try again.");
      setPoints(res.alreadySolved ? 0 : res.points);
      onSolved();
    } catch (err) {
      if (err.status === 429) {
        setError("");
        setNow(Date.now());
        setWaitUntil(Date.now() + (err.retryAfter || 30) * 1000);
      } else fail(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <label htmlFor="flag" className="sr-only">Flag</label>
      <div className={`flag-row${shake ? " shake" : ""}`}>
        <input
          id="flag"
          className="input"
          value={flag}
          onChange={(e) => {
            setFlag(e.target.value);
            setError("");
          }}
          placeholder={FLAG_FORMAT}
          maxLength={128}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby="flag-feedback"
        />
        <button type="submit" className="btn btn-primary" disabled={loading || secondsLeft > 0 || !flag.trim()}>
          {loading && <Loader2 className="spinner" aria-hidden="true" />}
          {loading ? "Checking" : "Submit flag"}
        </button>
      </div>
      <p id="flag-feedback" className="feedback" aria-live="polite">
        {error && <span className="text-hard">{error}</span>}
        {secondsLeft > 0 && <span className="text-medium">Too many attempts. Try again in {secondsLeft} s.</span>}
      </p>
    </form>
  );
}
