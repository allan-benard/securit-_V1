// Routes /api/auth
const router = require("express").Router();
const { checkLoggedin, grantAccess } = require("../middleware/auth");
const auth = require("../controllers/auth.controller");
const { loginLimiter, registerLimiter, mfaLimiter } = require("../middleware/rateLimit");

router.post("/register", registerLimiter, auth.register);
router.post("/login", loginLimiter, auth.login);
router.post("/mfa", mfaLimiter, auth.verifyMfa);
router.post("/logout", auth.logout);
router.get("/me", checkLoggedin, grantAccess("readOwn", "profile"), auth.me);

module.exports = router;
