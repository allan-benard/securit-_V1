// Home page.
import { Link } from "react-router";
import { Flag, Trophy, UsersRound } from "lucide-react";
import { api, getPlatformStats, useApi } from "../api.js";
import { useAuth } from "../auth.js";
import { usePageTitle, SITE_NAME } from "../utils.js";
import Terminal from "../components/Terminal.jsx";
import Counter from "../components/Counter.jsx";
import ChallengeCard from "../components/ChallengeCard.jsx";

const STEPS = [
  { icon: UsersRound, title: "Create your team", text: "Sign up, then start a team or join one with an invite code from a teammate." },
  { icon: Flag, title: "Solve challenges", text: "Pick a challenge in Web, Crypto, Forensic or Network, download the files and dig in." },
  { icon: Trophy, title: "Submit and climb", text: "Paste the flag you found. The platform checks it instantly and adds the points to your team." },
];

export default function Home() {
  usePageTitle("");
  const { user } = useAuth();
  const { data: stats } = useApi(getPlatformStats);
  const { data: challenges } = useApi(api.getChallenges);
  const featured = challenges
    ? ["easy", "medium", "hard"].map((d) => challenges.find((c) => c.difficulty === d && !c.requires)).filter(Boolean)
    : [];

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <h1 className="glitch" data-text={SITE_NAME}>{SITE_NAME}</h1>
            <p className="hero-text">
              Break real challenges, capture the flag and climb the scoreboard with your team. Web, Crypto,
              Forensic and Network, from your first Caesar cipher to Kerberoasting.
            </p>
            <div className="hero-actions">
              <Link to="/challenges" className="btn btn-primary btn-lg">Explore challenges</Link>
              {user ? (
                <Link to="/dashboard" className="btn btn-outline btn-lg">My dashboard</Link>
              ) : (
                <Link to="/login" className="btn btn-outline btn-lg">Log in</Link>
              )}
            </div>
          </div>
          <Terminal />
        </div>
      </section>

      <section className="stats" aria-label="Platform statistics">
        <dl className="container">
          {[
            ["Challenges", stats?.challenges],
            ["Active players", stats?.players],
            ["Teams", stats?.teams],
            ["Flags captured", stats?.flags],
          ].map(([label, value]) => (
            <div className="stat" key={label}>
              <dt>{label}</dt>
              <dd>{value === undefined ? <span className="num muted">–</span> : <Counter value={value} />}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2>Featured challenges</h2>
          <Link to="/challenges" className="small text-info">See all challenges</Link>
        </div>
        <div className="grid">
          {featured.map((c) => (
            <ChallengeCard key={c.id} challenge={c} solved={c.solved} />
          ))}
        </div>
      </section>

      <section className="container section">
        <h2 className="steps-title">How it works</h2>
        <ol className="steps">
          {STEPS.map((step, i) => (
            <li className="step" key={step.title}>
              <span className="step-icon"><step.icon className="icon" style={{ width: 20, height: 20 }} aria-hidden="true" /></span>
              <div>
                <h3><span className="muted num">{i + 1}.</span> {step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
