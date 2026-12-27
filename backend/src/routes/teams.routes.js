// Routes /api/teams (logged-in users).
const router = require("express").Router();
const { allowIfLoggedin } = require("../middleware/auth");
const teams = require("../controllers/teams.controller");
const { teamLimiter } = require("../middleware/rateLimit");

router.use(allowIfLoggedin);
router.post("/", teamLimiter, teams.create);
router.post("/join", teamLimiter, teams.join);
router.get("/mine", teams.mine);

module.exports = router;
