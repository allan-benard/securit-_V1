// Challenge list with search and filters.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, SearchX } from "lucide-react";
import { api, useApi } from "../api.js";
import { Loading, LoadError } from "../components/Status.jsx";
import { CATEGORIES, CATEGORY_LABEL, DIFFICULTIES, DIFFICULTY_LABEL, usePageTitle } from "../utils.js";
import ChallengeCard from "../components/ChallengeCard.jsx";

const pick = (value, allowed) => (allowed.includes(value) ? value : "all");

export default function Challenges() {
  usePageTitle("Challenges");
  const { data, error, reload } = useApi(api.getChallenges);
  const challenges = data ?? [];
  const loading = !data && !error;
  const solvedCount = challenges.filter((c) => c.solved).length;

  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const cat = pick(params.get("cat"), CATEGORIES);
  const diff = pick(params.get("diff"), DIFFICULTIES);
  const searchRef = useRef(null);

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || value === "all") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(e.target.tagName)) {
        e.preventDefault();
        searchRef.current.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const results = challenges.filter(
    (c) =>
      (cat === "all" || c.category === cat) &&
      (diff === "all" || c.difficulty === diff) &&
      (!q || c.title.toLowerCase().includes(q) || (c.summary ?? "").toLowerCase().includes(q)),
  );
  const titleOf = (id) => challenges.find((c) => c.id === id)?.title;
  const filterText = [cat !== "all" && CATEGORY_LABEL[cat], diff !== "all" && DIFFICULTY_LABEL[diff]].filter(Boolean).join(", ");

  return (
    <div className="container page">
      <div className="page-header">
        <h1>Challenges</h1>
        <p className="small muted">
          {challenges.length} challenges, {solvedCount} solved
        </p>
      </div>

      <div className="panel filters">
        <div className="search">
          <Search className="icon" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            className="input"
            placeholder="Search challenges"
            aria-label="Search challenges"
            maxLength={80}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              update("q", e.target.value.trim());
            }}
          />
          <kbd className="hide-mobile">/</kbd>
        </div>
        <div className="filters-row">
          <div className="toggle-group" role="group" aria-label="Filter by category">
            {["all", ...CATEGORIES].map((c) => (
              <button key={c} type="button" className="toggle" aria-pressed={cat === c} onClick={() => update("cat", c)}>
                {c === "all" ? "All" : CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          <div className="toggle-group" role="group" aria-label="Filter by difficulty">
            {["all", ...DIFFICULTIES].map((d) => (
              <button key={d} type="button" className="toggle" aria-pressed={diff === d} onClick={() => update("diff", d)}>
                {d === "all" ? "All" : DIFFICULTY_LABEL[d]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <h2 className="sr-only">Challenge list</h2>
      <p className="sr-only" aria-live="polite">{results.length} challenges shown</p>

      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : loading ? (
        <Loading label="Loading challenges" />
      ) : results.length === 0 ? (
        <div className="empty">
          <SearchX className="icon muted" style={{ width: 32, height: 32 }} aria-hidden="true" />
          <p style={{ marginTop: 12, fontWeight: 500 }}>
            No challenge matches {q ? `“${query.trim()}”` : "these filters"}
            {filterText && ` in ${filterText}`}.
          </p>
          <p className="small muted">Try another keyword or widen the filters.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setQuery("");
              setParams({}, { replace: true });
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="grid">
          {results.map((c) => (
            <li key={c.id}>
              <ChallengeCard
                challenge={c}
                solved={c.solved}
                lockedBy={c.locked ? titleOf(c.requires) : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
