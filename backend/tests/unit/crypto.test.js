// Unit tests: Argon2id passwords and HMAC flags.
require("../helpers");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { hashPassword, verifyPassword, dummyHashPromise } = require("../../src/services/password.service");
const { hashFlag, verifyFlag } = require("../../src/services/flag.service");

test("password: Argon2id with the OWASP parameters (19 MiB, 2 iterations)", async () => {
  const hash = await hashPassword("correct horse battery");
  assert.match(hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  assert.equal(hash.includes("correct horse battery"), false);
});

test("password: salted, the same password gives two different hashes", async () => {
  const [a, b] = await Promise.all([hashPassword("same password!"), hashPassword("same password!")]);
  assert.notEqual(a, b);
});

test("password: verification", async () => {
  const hash = await hashPassword("correct horse battery");
  assert.equal(await verifyPassword(hash, "correct horse battery"), true);
  assert.equal(await verifyPassword(hash, "Correct horse battery"), false);
  assert.equal(await verifyPassword(hash, ""), false);
});

test("password: the dummy hash (unknown user) never matches", async () => {
  const dummy = await dummyHashPromise;
  assert.match(dummy, /^\$argon2id\$/);
  assert.equal(await verifyPassword(dummy, "admin"), false);
});

const FLAG = "ISEP{n3v3r_trust_th3_cl13nt}";

test("flag: HMAC-SHA-256 with the server key, not a plain SHA-256", () => {
  const hash = hashFlag(FLAG);
  assert.match(hash, /^[0-9a-f]{64}$/);
  const plainSha256 = crypto.createHash("sha256").update(FLAG).digest("hex");
  assert.notEqual(hash, plainSha256);
  const expected = crypto.createHmac("sha256", process.env.FLAG_SECRET).update(FLAG).digest("hex");
  assert.equal(hash, expected);
});

test("flag: right flag accepted, spaces around ignored", () => {
  const stored = hashFlag(FLAG);
  assert.equal(verifyFlag(FLAG, stored), true);
  assert.equal(verifyFlag(`  ${FLAG}\n`, stored), true);
});

test("flag: wrong flags refused (case sensitive, no partial match)", () => {
  const stored = hashFlag(FLAG);
  for (const candidate of ["ISEP{N3V3R_TRUST_TH3_CL13NT}", "ISEP{n3v3r_trust}", "", FLAG + "x"]) {
    assert.equal(verifyFlag(candidate, stored), false, candidate);
  }
});

test("flag: a broken stored hash returns false instead of crashing", () => {
  for (const stored of ["", "zz", "abc", undefined, null]) {
    assert.equal(verifyFlag(FLAG, stored), false, String(stored));
  }
});
