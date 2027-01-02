// Scores and rankings, computed by the server only.
const mongoose = require("mongoose");
const Team = require("../models/Team");
const User = require("../models/User");
const Solve = require("../models/Solve");
const HintUnlock = require("../models/HintUnlock");

function byScore(a, b) {
  return b.score - a.score || (a.lastSolve ?? Infinity) - (b.lastSolve ?? Infinity) || a.name.localeCompare(b.name);
}

async function teamScores() {
  const [teams, solves, hints] = await Promise.all([
    Team.find({}, "name").lean(),
    Solve.aggregate([{ $group: { _id: "$team", points: { $sum: "$points" }, solved: { $sum: 1 }, lastSolve: { $max: "$createdAt" } } }]),
    HintUnlock.aggregate([{ $group: { _id: "$team", cost: { $sum: "$cost" } } }]),
  ]);
  const solvesBy = new Map(solves.map((s) => [s._id.toString(), s]));
  const hintsBy = new Map(hints.map((h) => [h._id.toString(), h.cost]));

  return teams
    .map((t) => {
      const s = solvesBy.get(t._id.toString());
      return {
        id: t._id.toString(),
        name: t.name,
        score: (s?.points ?? 0) - (hintsBy.get(t._id.toString()) ?? 0),
        solved: s?.solved ?? 0,
        lastSolve: s?.lastSolve ?? null,
      };
    })
    .sort(byScore);
}

async function playerScores() {
  const [users, solves] = await Promise.all([
    User.find({ team: mongoose.trusted({ $ne: null }) }, "username team").populate("team", "name").lean(),
    Solve.aggregate([{ $group: { _id: "$user", points: { $sum: "$points" }, solved: { $sum: 1 }, lastSolve: { $max: "$createdAt" } } }]),
  ]);
  const solvesBy = new Map(solves.map((s) => [s._id.toString(), s]));
  return users
    .map((u) => {
      const s = solvesBy.get(u._id.toString());
      return { name: u.username, team: u.team?.name ?? null, score: s?.points ?? 0, solved: s?.solved ?? 0, lastSolve: s?.lastSolve ?? null };
    })
    .sort(byScore);
}

async function timeline(limit = 5) {
  const top = (await teamScores()).slice(0, limit);
  return Promise.all(
    top.map(async (t) => {
      const [solves, hints] = await Promise.all([
        Solve.find({ team: t.id }, "points createdAt").lean(),
        HintUnlock.find({ team: t.id }, "cost createdAt").lean(),
      ]);
      const events = [
        ...solves.map((s) => ({ at: s.createdAt, delta: s.points })),
        ...hints.map((h) => ({ at: h.createdAt, delta: -h.cost })),
      ].sort((a, b) => a.at - b.at);
      let score = 0;
      return { team: t.name, points: events.map((e) => ({ at: e.at, score: (score += e.delta) })) };
    }),
  );
}

module.exports = { teamScores, playerScores, timeline };
