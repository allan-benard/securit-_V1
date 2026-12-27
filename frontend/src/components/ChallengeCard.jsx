// Challenge card, category icon, difficulty badge.
import { Link } from "react-router";
import { Check, Globe, KeyRound, Lock, Network, Search, Users } from "lucide-react";
import { CATEGORY_LABEL, DIFFICULTY_LABEL } from "../utils.js";

const ICONS = { web: Globe, crypto: KeyRound, forensic: Search, network: Network };

export function CategoryIcon({ category }) {
  const Icon = ICONS[category];
  return <Icon className="icon" aria-hidden="true" />;
}

export function DifficultyBadge({ difficulty }) {
  return <span className={`badge badge-${difficulty}`}>{DIFFICULTY_LABEL[difficulty]}</span>;
}

export default function ChallengeCard({ challenge, solved = false, lockedBy }) {
  const content = (
    <>
      <div className="card-top">
        <span className="inline-icon">
          <CategoryIcon category={challenge.category} />
          {CATEGORY_LABEL[challenge.category]}
        </span>
        {solved && (
          <span className="inline-icon text-primary">
            <Check className="icon" aria-hidden="true" /> Solved
          </span>
        )}
        {!solved && lockedBy && (
          <span className="inline-icon">
            <Lock className="icon" aria-hidden="true" /> Locked
          </span>
        )}
      </div>

      <h3>{challenge.title}</h3>
      <p className="card-summary">
        {lockedBy ? `Solve "${lockedBy}" to unlock this challenge.` : challenge.summary}
      </p>

      <div className="card-bottom">
        <DifficultyBadge difficulty={challenge.difficulty} />
        <div className="card-points num">
          {challenge.points}
          <div className="solves tiny muted">
            <Users className="icon" style={{ width: 12, height: 12 }} aria-hidden="true" />
            {challenge.solves} solves
          </div>
        </div>
      </div>
    </>
  );

  if (lockedBy) {
    return <div className="card locked" aria-disabled="true">{content}</div>;
  }
  return (
    <Link
      to={`/challenges/${challenge.id}`}
      className={`card${solved ? " solved" : ""}`}
      aria-label={`${challenge.title}, ${CATEGORY_LABEL[challenge.category]}, ${challenge.difficulty}, ${challenge.points} points${solved ? ", solved" : ""}`}
    >
      {content}
    </Link>
  );
}
