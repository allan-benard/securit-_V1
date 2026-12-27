// Rate limits per route (express-rate-limit).
const { rateLimit } = require("express-rate-limit");
const log = require("../utils/logger");

const MINUTE = 60 * 1000;

function limiter({ name, windowMs, limit, message, byUser = false, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests,
    message: { error: message },
    handler: (req, res, next, options) => {
      log.alert("ratelimit.reached", { ...log.from(req), limiter: name });
      res.status(options.statusCode).json(options.message);
    },
    ...(byUser && { keyGenerator: (req) => `user:${req.user.id}` }),
  });
}

module.exports = {
  globalLimiter: limiter({ name: "global", windowMs: 15 * MINUTE, limit: 1000, message: "Too many requests. Slow down." }),
  loginLimiter: limiter({ name: "login", windowMs: 15 * MINUTE, limit: 10, skipSuccessfulRequests: true, message: "Too many login attempts. Try again in 15 minutes." }),
  mfaLimiter: limiter({ name: "mfa", windowMs: 15 * MINUTE, limit: 10, skipSuccessfulRequests: true, message: "Too many attempts. Try again in 15 minutes." }),
  registerLimiter: limiter({ name: "register", windowMs: 60 * MINUTE, limit: 5, message: "Too many accounts created. Try again later." }),
  submitLimiter: limiter({ name: "flag_submit", windowMs: 0.5 * MINUTE, limit: 5, byUser: true, message: "Too many attempts. Try again in 30 seconds." }),
  teamLimiter: limiter({ name: "team", windowMs: 15 * MINUTE, limit: 10, byUser: true, message: "Too many attempts. Try again later." }),
};
