// Password hashing with Argon2id.
const argon2 = require("argon2");

const OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

function hashPassword(password) {
  return argon2.hash(password, OPTIONS);
}

function verifyPassword(hash, password) {
  return argon2.verify(hash, password);
}

const dummyHashPromise = hashPassword(require("node:crypto").randomBytes(32).toString("hex"));

module.exports = { hashPassword, verifyPassword, dummyHashPromise };
