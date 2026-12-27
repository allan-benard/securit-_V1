// The only place that talks to the API (fetch /api) + useApi hook.
import { useEffect, useState } from "react";

export class ApiError extends Error {
  constructor(status, message, retryAfter = 0) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const DEFAULT_MESSAGES = {
  401: "Log in first.",
  403: "You are not allowed to do this.",
  404: "Not found.",
  429: "Too many requests. Wait a little and try again.",
};

async function request(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "The server can't be reached. Check your connection.");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.error ?? DEFAULT_MESSAGES[res.status] ?? "Something went wrong. Try again.";
    throw new ApiError(res.status, message, Number(res.headers.get("Retry-After")) || 0);
  }
  return data;
}

const post = (path, body = {}) => request(path, { method: "POST", body });

export const api = {
  getChallenges: () => request("/challenges"),
  getChallenge: (id) => request(`/challenges/${encodeURIComponent(id)}`),
  submitFlag: (id, flag) => post(`/challenges/${encodeURIComponent(id)}/submit`, { flag }),
  unlockHint: (id, index) => post(`/challenges/${encodeURIComponent(id)}/hints/${Number(index)}`),

  getTeams: () => request("/scoreboard/teams"),
  getPlayers: () => request("/scoreboard/players"),
  getTimeline: () => request("/scoreboard/timeline"),

  me: () => request("/auth/me"),
  login: (username, password, remember) => post("/auth/login", { username, password, remember }),
  verifyMfa: (code) => post("/auth/mfa", { code }),
  register: (form) => post("/auth/register", form),
  logout: () => post("/auth/logout"),

  myTeam: () => request("/teams/mine"),
  createTeam: (name) => post("/teams", { name }),
  joinTeam: (inviteCode) => post("/teams/join", { inviteCode }),
};

export async function getPlatformStats() {
  const [challenges, teams, players] = await Promise.all([api.getChallenges(), api.getTeams(), api.getPlayers()]);
  return {
    challenges: challenges.length,
    players: players.length,
    teams: teams.length,
    flags: challenges.reduce((sum, c) => sum + c.solves, 0),
  };
}

export function useApi(load, key = "") {
  const [state, setState] = useState({ data: undefined, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ data, error: null }),
      (error) => active && setState({ data: undefined, error }),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  return { ...state, reload: () => setVersion((v) => v + 1) };
}
