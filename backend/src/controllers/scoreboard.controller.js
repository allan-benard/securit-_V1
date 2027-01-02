// Public rankings (pseudonyms only).
const { teamScores, playerScores, timeline } = require("../services/score.service");

async function teams(req, res) {
  res.json((await teamScores()).map(({ id, ...t }) => t)); // eslint-disable-line no-unused-vars
}

async function players(req, res) {
  res.json(await playerScores());
}

async function scoreTimeline(req, res) {
  res.json(await timeline(5));
}

module.exports = { teams, players, scoreTimeline };
