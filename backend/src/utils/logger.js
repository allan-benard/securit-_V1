// Security log: one JSON line per event, never a secret.
const fs = require("node:fs");

const LOG_FILE = process.env.LOG_FILE || null;
const FORBIDDEN_KEYS = /pass|flag|cookie|token|secret|session|hash/i;
const MAX_LENGTH = 200;

function clean(details) {
  const out = {};
  for (const [key, value] of Object.entries(details)) {
    if (FORBIDDEN_KEYS.test(key) || value === undefined) continue;
    if (typeof value === "string") out[key] = value.slice(0, MAX_LENGTH);
    else if (typeof value === "number" || typeof value === "boolean" || value === null) out[key] = value;
    else out[key] = String(value).slice(0, MAX_LENGTH);
  }
  return out;
}

function log(level, event, details = {}) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...clean(details) });
  if (level === "error" || level === "alert") console.error(line);
  else console.log(line);
  if (LOG_FILE) fs.appendFile(LOG_FILE, line + "\n", () => {});
}

function from(req) {
  return { ip: req.ip, method: req.method, path: req.originalUrl, user: req.user?.username };
}

module.exports = {
  info: (event, details) => log("info", event, details),
  warn: (event, details) => log("warn", event, details),
  alert: (event, details) => log("alert", event, details),
  error: (event, details) => log("error", event, details),
  from,
};
