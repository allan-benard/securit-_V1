// Flags stored as HMAC-SHA-256, compared in constant time.
const crypto = require("node:crypto");
const { flagSecret } = require("../config/env");

function hashFlag(flag) {
  return crypto.createHmac("sha256", flagSecret).update(String(flag).trim(), "utf8").digest("hex");
}

function verifyFlag(candidate, storedHash) {
  const a = Buffer.from(hashFlag(candidate), "hex");
  const b = Buffer.from(String(storedHash), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { hashFlag, verifyFlag };
