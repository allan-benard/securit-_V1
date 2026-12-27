// Unit tests: TOTP and secret encryption.
require("../helpers");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const mfa = require("../../src/services/mfa.service");

test("TOTP: matches the RFC 6238 test vectors", () => {
  const key = Buffer.from("12345678901234567890");
  const vectors = { 59: "94287082", 1111111109: "07081804", 1234567890: "89005924", 2000000000: "69279037" };
  for (const [seconds, expected] of Object.entries(vectors)) {
    assert.equal(mfa.hotp(key, Math.floor(Number(seconds) / 30), 8), expected, seconds);
  }
});

test("TOTP: base32 secret of 160 random bits, encoded and decoded back", () => {
  const secret = mfa.generateSecret();
  assert.match(secret, /^[A-Z2-7]{32}$/);
  assert.notEqual(secret, mfa.generateSecret());
  assert.equal(mfa.base32Encode(mfa.base32Decode(secret)), secret);
});

test("TOTP: the current code is accepted, with one step of clock drift", () => {
  const secret = mfa.generateSecret();
  const now = Date.now();
  const step = mfa.currentStep(now);
  assert.equal(mfa.verifyTotp(secret, mfa.totp(secret, now), { now }), step);
  assert.equal(mfa.verifyTotp(secret, mfa.totp(secret, now - 30000), { now }), step - 1);
  assert.equal(mfa.verifyTotp(secret, mfa.totp(secret, now - 90000), { now }), null);
});

test("TOTP: a code already used is refused (replay)", () => {
  const secret = mfa.generateSecret();
  const now = Date.now();
  const code = mfa.totp(secret, now);
  const step = mfa.verifyTotp(secret, code, { now });
  assert.equal(mfa.verifyTotp(secret, code, { now, lastStep: step }), null);
});

test("TOTP: wrong or malformed codes are refused", () => {
  const secret = mfa.generateSecret();
  for (const code of ["000000", "12345", "1234567", "abcdef", "", undefined, 123456, { $ne: null }]) {
    if (code === mfa.totp(secret)) continue;
    assert.equal(mfa.verifyTotp(secret, code), null, String(code));
  }
});

test("encryption: AES-256-GCM, random IV, the secret never appears in clear", () => {
  const secret = mfa.generateSecret();
  const a = mfa.encrypt(secret);
  const b = mfa.encrypt(secret);
  assert.notEqual(a, b);
  assert.equal(a.includes(secret), false);
  assert.equal(mfa.decrypt(a), secret);
});

test("encryption: a modified value is detected (authenticated encryption)", () => {
  const [iv, tag, data] = mfa.encrypt(mfa.generateSecret()).split(".");
  const flipped = Buffer.from(data, "base64");
  flipped[0] ^= 1;
  assert.throws(() => mfa.decrypt([iv, tag, flipped.toString("base64")].join(".")));
});

test("otpauth URI for the authenticator app", () => {
  assert.equal(
    mfa.otpauthUri("ABCDEFGH", "admin"),
    "otpauth://totp/ISEP%20CTF%20Arena:admin?secret=ABCDEFGH&issuer=ISEP%20CTF%20Arena&algorithm=SHA1&digits=6&period=30",
  );
});
