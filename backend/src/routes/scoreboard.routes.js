// Routes /api/scoreboard (public).
const router = require("express").Router();
const scoreboard = require("../controllers/scoreboard.controller");

router.get("/teams", scoreboard.teams);
router.get("/players", scoreboard.players);
router.get("/timeline", scoreboard.scoreTimeline);

module.exports = router;
