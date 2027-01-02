// Teams: create, join with an invite code, my team.
const User = require("../models/User");
const Team = require("../models/Team");
const Solve = require("../models/Solve");
const { createTeam, joinTeam, TeamError, TEAM_NAME_REGEX, INVITE_REGEX } = require("../services/team.service");
const { teamScores } = require("../services/score.service");
const log = require("../utils/logger");

function sendTeamError(req, res, err) {
  if (err instanceof TeamError) {
    log.warn("team.failure", { ...log.from(req), reason: err.message });
    return res.status(err.status).json({ error: err.message });
  }
  throw err;
}

async function create(req, res) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!TEAM_NAME_REGEX.test(name)) return res.status(400).json({ error: "Team name: 3 to 30 characters (letters, digits, spaces, . _ -)." });
  try {
    const team = await createTeam(req.user, name);
    log.info("team.create", { user: req.user.username, team: team.name });
    res.status(201).json({ name: team.name, inviteCode: team.inviteCode });
  } catch (err) {
    sendTeamError(req, res, err);
  }
}

async function join(req, res) {
  const code = typeof req.body?.inviteCode === "string" ? req.body.inviteCode.trim().toUpperCase() : "";
  if (!INVITE_REGEX.test(code)) {
    log.warn("team.failure", { ...log.from(req), reason: "malformed invite code" });
    return res.status(404).json({ error: "Invalid invite code." });
  }
  try {
    const team = await joinTeam(req.user, code);
    log.info("team.join", { user: req.user.username, team: team.name });
    res.json({ name: team.name });
  } catch (err) {
    sendTeamError(req, res, err);
  }
}

async function mine(req, res) {
  if (!req.user.team) return res.status(404).json({ error: "You are not in a team yet." });
  const [team, members, scores, solves] = await Promise.all([
    Team.findById(req.user.team).select("+inviteCode").lean(),
    User.find({ team: req.user.team }, "username").sort({ createdAt: 1 }).lean(),
    teamScores(),
    Solve.find({ team: req.user.team })
      .sort({ createdAt: -1 })
      .populate("challenge", "slug title category difficulty")
      .populate("user", "username")
      .lean(),
  ]);
  const rank = scores.findIndex((t) => t.name === team.name) + 1;
  const { score = 0, solved = 0 } = scores[rank - 1] ?? {};
  res.json({
    name: team.name,
    inviteCode: team.inviteCode,
    members: members.map((m) => m.username),
    score,
    solved,
    rank,
    teams: scores.length,
    solves: solves.map((s) => ({
      challenge: s.challenge.slug,
      title: s.challenge.title,
      category: s.challenge.category,
      difficulty: s.challenge.difficulty,
      points: s.points,
      by: s.user?.username ?? null,
      at: s.createdAt,
    })),
  });
}

module.exports = { create, join, mine };
