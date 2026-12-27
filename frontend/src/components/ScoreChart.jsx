// Scoreboard chart (SVG).
import { useState } from "react";

const COLORS = ["#00ff9d", "#06b6d4", "#f59e0b", "#a78bfa", "#f472b6"];
const W = 800;
const H = 300;
const PAD = { left: 50, right: 30, top: 10, bottom: 30 };

const shortDate = (t) =>
  new Date(t).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export default function ScoreChart({ series }) {
  const [now] = useState(() => Date.now());
  const lines = series.filter((s) => s.points.length > 0);
  const caption = (
    <figcaption style={{ fontWeight: 600 }}>
      Score over time, {lines.length === 1 ? "top team" : `top ${lines.length || 5} teams`}
    </figcaption>
  );
  if (lines.length === 0) {
    return (
      <figure className="panel chart" style={{ margin: "48px 0 0" }}>
        {caption}
        <p className="small muted" style={{ marginTop: 12 }}>No flag captured yet.</p>
      </figure>
    );
  }

  const times = lines.flatMap((s) => s.points.map((p) => Date.parse(p.at)));
  const scores = lines.flatMap((s) => s.points.map((p) => p.score));
  const start = Math.min(...times);
  const end = Math.max(now, start + 60000);
  const step = Math.max(50, Math.ceil(Math.max(...scores) / 4 / 50) * 50);
  const top = step * 4;
  const bottom = Math.min(0, ...scores);

  const x = (t) => PAD.left + ((t - start) * (W - PAD.left - PAD.right)) / (end - start);
  const y = (v) => H - PAD.bottom - ((v - bottom) / (top - bottom)) * (H - PAD.top - PAD.bottom);
  const ticks = [0, 1, 2, 3, 4].map((i) => i * step);
  const timeTicks = [0, 1, 2, 3].map((i) => start + (i * (end - start)) / 3);

  const path = (points) => {
    let score = 0;
    const out = [`${x(start)},${y(0)}`];
    for (const p of points) {
      const t = Date.parse(p.at);
      out.push(`${x(t)},${y(score)}`, `${x(t)},${y(p.score)}`);
      score = p.score;
    }
    out.push(`${x(end)},${y(score)}`);
    return out.join(" ");
  };

  return (
    <figure className="panel chart" style={{ margin: "48px 0 0" }}>
      {caption}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Line chart of the score of ${lines.map((s) => s.team).join(", ")} over time`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#1e1e3a" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#94a3b8">
              {t}
            </text>
          </g>
        ))}
        {timeTicks.map((t, i) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"} fontSize="12" fill="#94a3b8">
            {shortDate(t)}
          </text>
        ))}
        {lines.map((s, i) => (
          <polyline key={s.team} fill="none" stroke={COLORS[i]} strokeWidth="2.5" strokeLinejoin="round" points={path(s.points)} />
        ))}
      </svg>
      <div className="legend">
        {lines.map((s, i) => (
          <span key={s.team}>
            <i style={{ background: COLORS[i] }} />
            {s.team}
          </span>
        ))}
      </div>
    </figure>
  );
}
