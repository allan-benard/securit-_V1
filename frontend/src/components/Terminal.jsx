// Animated terminal of the home page.
import { useEffect, useState } from "react";

const LINES = [
  { kind: "cmd", text: "nc arena.isep.local 1337" },
  { kind: "out", text: "Connected. 24 challenges online in 4 categories." },
  { kind: "cmd", text: "cat welcome.txt" },
  { kind: "out", text: "Every flag looks like ISEP{...}. Find one, submit it." },
  { kind: "cmd", text: "submit ISEP{w3lc0me_t0_th3_4r3n4}" },
  { kind: "ok", text: "[+] Correct flag. +100 points for Hash Browns" },
];

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Terminal() {
  const [line, setLine] = useState(reduceMotion ? LINES.length : 0);
  const [chars, setChars] = useState(0);
  const done = line >= LINES.length;

  useEffect(() => {
    if (done) return;
    const current = LINES[line];
    if (current.kind === "cmd" && chars < current.text.length) {
      const t = setTimeout(() => setChars(chars + 1), 28);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setLine(line + 1);
      setChars(0);
    }, 350);
    return () => clearTimeout(t);
  }, [done, line, chars]);

  return (
    <div className="terminal">
      <div className="terminal-bar">
        <span className="dot" style={{ background: "#ef4444b3" }} />
        <span className="dot" style={{ background: "#f59e0bb3" }} />
        <span className="dot" style={{ background: "#22c55eb3" }} />
        <span className="mono tiny muted" style={{ marginLeft: 8 }}>n0va@arena: ~</span>
      </div>
      <p className="sr-only">Example session: connect to the arena, submit a flag and get 100 points.</p>
      <pre aria-hidden="true">
        {LINES.slice(0, done ? LINES.length : line + 1).map((l, i) => {
          const typing = !done && i === line;
          if (typing && l.kind !== "cmd") return null;
          return (
            <div key={i} className={l.kind === "out" ? "muted" : l.kind === "ok" ? "text-primary" : ""}>
              {l.kind === "cmd" && <span className="text-info">$ </span>}
              {typing ? l.text.slice(0, chars) : l.text}
              {typing && <span className="cursor" />}
            </div>
          );
        })}
        {done && (
          <div>
            <span className="text-info">$ </span>
            <span className="cursor" />
          </div>
        )}
      </pre>
    </div>
  );
}
