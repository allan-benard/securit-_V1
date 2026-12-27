// Challenges: list, detail, flag submission, hints.
const Challenge = require("../models/Challenge");
const Solve = require("../models/Solve");
const HintUnlock = require("../models/HintUnlock");
const User = require("../models/User");
const { verifyFlag } = require("../services/flag.service");
const log = require("../utils/logger");

const SLUG_REGEX = /^[a-z0-9-]{3,60}$/;
const FLAG_REGEX = /^ISEP\{[A-Za-z0-9_\-!?@.]{1,120}\}$/;

async function optionalUser(req) {
  if (!req.session?.userId) return null;
  return User.findById(req.session.userId);
}

async function solvedSlugs(teamId) {
  if (!teamId) return new Set();
  const solves = await Solve.find({ team: teamId }).populate("challenge", "slug").lean();
  return new Set(solves.map((s) => s.challenge.slug));
}

async function solveStats() {
  const rows = await Solve.aggregate([
    { $sort: { createdAt: 1 } },
    { $group: { _id: "$challenge", solves: { $sum: 1 }, firstTeam: { $first: "$team" }, firstAt: { $first: "$createdAt" } } },
    { $lookup: { from: "teams", localField: "firstTeam", foreignField: "_id", as: "team" } },
  ]);
  return new Map(
    rows.map((r) => [r._id.toString(), { solves: r.solves, firstBlood: r.team[0] ? { team: r.team[0].name, at: r.firstAt } : null }]),
  );
}

function toPublic(c, { stats, solved, withContent }) {
  const locked = Boolean(c.requires) && !solved.has(c.requires);
  const s = stats.get(c._id.toString()) ?? { solves: 0, firstBlood: null };
  const out = {
    id: c.slug,
    title: c.title,
    category: c.category,
    difficulty: c.difficulty,
    points: c.points,
    solves: s.solves,
    firstBlood: s.firstBlood,
    author: c.author,
    requires: c.requires,
    solved: solved.has(c.slug),
    locked,
    summary: locked ? null : c.summary,
  };
  if (withContent && !locked) {
    out.description = c.description;
    out.files = c.files;
    out.hintCosts = (c.hints ?? []).map((h) => h.cost);
  }
  return out;
}

async function list(req, res) {
  const user = await optionalUser(req);
  const [challenges, stats, solved] = await Promise.all([
    Challenge.find().sort({ category: 1, points: 1 }).lean(),
    solveStats(),
    solvedSlugs(user?.team),
  ]);
  res.json(challenges.map((c) => toPublic(c, { stats, solved, withContent: false })));
}

async function detail(req, res) {
  if (!SLUG_REGEX.test(req.params.slug)) return res.status(404).json({ error: "Challenge not found." });
  const challenge = await Challenge.findOne({ slug: req.params.slug }).select("+hints").lean();
  if (!challenge) return res.status(404).json({ error: "Challenge not found." });

  const user = await optionalUser(req);
  const [stats, solved] = await Promise.all([solveStats(), solvedSlugs(user?.team)]);
  const out = toPublic(challenge, { stats, solved, withContent: true });

  if (user?.team && !out.locked) {
    const unlocks = await HintUnlock.find({ team: user.team, challenge: challenge._id }).lean();
    out.unlockedHints = unlocks.map((u) => ({ index: u.hintIndex, text: challenge.hints[u.hintIndex]?.text }));
  }
  res.json(out);
}

async function loadPlayableChallenge(req, res, select = "") {
  if (!SLUG_REGEX.test(req.params.slug)) {
    res.status(404).json({ error: "Challenge not found." });
    return null;
  }
  if (!req.user.team) {
    res.status(403).json({ error: "Create or join a team first." });
    return null;
  }
  const challenge = await Challenge.findOne({ slug: req.params.slug }).select(select);
  if (!challenge) {
    res.status(404).json({ error: "Challenge not found." });
    return null;
  }
  if (challenge.requires && !(await solvedSlugs(req.user.team)).has(challenge.requires)) {
    log.warn("challenge.locked_access", { ...log.from(req), challenge: challenge.slug });
    res.status(403).json({ error: "This challenge is locked." });
    return null;
  }
  return challenge;
}

async function submit(req, res) {
  const flag = typeof req.body?.flag === "string" ? req.body.flag.trim() : null;
  if (!flag || flag.length > 128 || !FLAG_REGEX.test(flag)) {
    return res.status(400).json({ error: "Flags look like ISEP{...}." });
  }
  const challenge = await loadPlayableChallenge(req, res, "+flagHash");
  if (!challenge) return;

  const correct = verifyFlag(flag, challenge.flagHash);
  log[correct ? "info" : "warn"]("flag.submit", { ...log.from(req), team: req.user.team, challenge: challenge.slug, correct });
  if (!correct) return res.json({ correct: false });

  try {
    await Solve.create({ team: req.user.team, user: req.user._id, challenge: challenge._id, points: challenge.points });
  } catch (err) {
    if (err.code === 11000) return res.json({ correct: true, alreadySolved: true, points: 0 });
    throw err;
  }
  log.info("flag.solved", { user: req.user.username, team: req.user.team, challenge: challenge.slug, points: challenge.points });
  res.json({ correct: true, points: challenge.points });
}

async function unlockHint(req, res) {
  const index = Number(req.params.index);
  const challenge = await loadPlayableChallenge(req, res, "+hints");
  if (!challenge) return;
  if (!Number.isInteger(index) || index < 0 || index >= challenge.hints.length) {
    return res.status(404).json({ error: "Hint not found." });
  }
  const hint = challenge.hints[index];
  try {
    await HintUnlock.create({ team: req.user.team, user: req.user._id, challenge: challenge._id, hintIndex: index, cost: hint.cost });
    log.info("hint.unlock", { user: req.user.username, team: req.user.team, challenge: challenge.slug, hint: index, cost: hint.cost });
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  res.json({ index, text: hint.text, cost: hint.cost });
}

module.exports = { list, detail, submit, unlockHint };
