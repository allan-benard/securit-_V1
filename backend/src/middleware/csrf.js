// CSRF protection: Origin / Sec-Fetch-Site check and JSON-only bodies.
const log = require("../utils/logger");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function csrfProtection(allowedOrigins) {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.get("origin");
    if (origin && !allowedOrigins.includes(origin)) {
      log.warn("csrf.blocked", { ...log.from(req), origin });
      return res.status(403).json({ error: "Request refused (origin not allowed)." });
    }
    if (req.get("sec-fetch-site") === "cross-site") {
      log.warn("csrf.blocked", { ...log.from(req), reason: "cross-site" });
      return res.status(403).json({ error: "Request refused (cross-site)." });
    }

    const hasBody = Number(req.get("content-length") || 0) > 0 || req.get("transfer-encoding");
    if (hasBody && !req.is("application/json")) {
      return res.status(415).json({ error: "Unsupported content type." });
    }
    next();
  };
}

module.exports = { csrfProtection };
