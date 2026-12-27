// Central error handling: generic messages, details only in the log.
const log = require("../utils/logger");

function notFound(req, res) {
  res.status(404).json({ error: "Not found." });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.status >= 400 && err.status < 500) {
    const messages = {
      400: "Invalid request.",
      413: "Request too large.",
      415: "Unsupported content type.",
    };
    return res.status(err.status).json({ error: messages[err.status] || "Invalid request." });
  }

  log.error("server.error", { ...log.from(req), error: err.message, stack: err.stack?.split("\n").slice(0, 3).join(" | ") });
  res.status(500).json({ error: "An internal error occurred." });
}

module.exports = { notFound, errorHandler };
