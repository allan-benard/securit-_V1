// Routes /api/challenges
const router = require("express").Router();
const { allowIfLoggedin } = require("../middleware/auth");
const challenges = require("../controllers/challenges.controller");
const { submitLimiter } = require("../middleware/rateLimit");

router.get("/", challenges.list);
router.get("/:slug", challenges.detail);
router.post("/:slug/submit", allowIfLoggedin, submitLimiter, challenges.submit);
router.post("/:slug/hints/:index", allowIfLoggedin, challenges.unlockHint);

module.exports = router;
