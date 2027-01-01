// Tests of the form rules (same as the backend).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { FLAG_PATTERN, POINTS, passwordStrength, timeAgo, validateRegister } from "../src/utils.js";

const require = createRequire(import.meta.url);
const backend = require("../../backend/src/utils/validation.js");

const good = {
  username: "alice",
  email: "alice@example.com",
  password: "correct horse battery",
  confirm: "correct horse battery",
  teamMode: "create",
  teamName: "Hash Browns",
  inviteCode: "",
};

test("register form: valid data has no error", () => {
  assert.deepEqual(validateRegister(good), {});
});

test("register form: each wrong field gets its own message", () => {
  const errors = validateRegister({ ...good, username: "<b>", email: "x", password: "short", confirm: "other", teamName: "a" });
  assert.deepEqual(Object.keys(errors).sort(), ["confirm", "email", "password", "teamName", "username"]);
});

test("register form: invite code checked only when joining a team", () => {
  assert.equal(validateRegister({ ...good, teamMode: "join", inviteCode: "ab12-cd34" }).inviteCode, undefined);
  assert.ok(validateRegister({ ...good, teamMode: "join", inviteCode: "nope" }).inviteCode);
  assert.equal(validateRegister({ ...good, teamName: "" , teamMode: "join", inviteCode: "AB12-CD34" }).teamName, undefined);
});

test("same rules as the backend for username, e-mail and password", () => {
  const cases = [
    { username: "ab" },
    { username: "a".repeat(30) },
    { username: "a".repeat(31) },
    { username: "bob smith" },
    { username: "<script>" },
    { email: "alice@" },
    { email: "a@b.co" },
    { password: "a".repeat(11), confirm: "a".repeat(11) },
    { password: "a".repeat(12), confirm: "a".repeat(12) },
    { password: "a".repeat(128), confirm: "a".repeat(128) },
    { password: "a".repeat(129), confirm: "a".repeat(129) },
    { confirm: "different!!!!" },
  ];
  for (const change of cases) {
    const data = { ...good, ...change };
    const frontOk = Object.keys(validateRegister(data)).length === 0;
    const backOk = backend.validateRegistration(data).errors.length === 0;
    assert.equal(frontOk, backOk, JSON.stringify(change));
  }
});

test("password strength: based on length, obvious passwords penalised", () => {
  assert.equal(passwordStrength("").score, 0);
  assert.equal(passwordStrength("short").label, "Too short");
  assert.equal(passwordStrength("password12345678").label, "Too easy to guess");
  assert.equal(passwordStrength("alice-is-the-best-1", "alice").label, "Too easy to guess");
  assert.equal(passwordStrength("aaaaaaaaaaaaaaaa").label, "Too easy to guess");
  assert.equal(passwordStrength("blue tiger rain").label, "Fair");
  assert.equal(passwordStrength("blue tiger rain 42").label, "Strong");
  assert.equal(passwordStrength("blue tiger eats rain at 42").label, "Excellent");
});

test("flag format: ISEP{...} with a limited set of characters", () => {
  assert.ok(FLAG_PATTERN.test("ISEP{n3v3r_trust_th3_cl13nt}"));
  for (const flag of ["isep{x}", "ISEP{}", "ISEP{a b}", "ISEP{<script>}", "FLAG{x}", `ISEP{${"a".repeat(121)}}`]) {
    assert.equal(FLAG_PATTERN.test(flag), false, flag);
  }
});

test("points depend on the difficulty only", () => {
  assert.deepEqual(POINTS, { easy: 100, medium: 250, hard: 500 });
});

test("timeAgo: readable relative dates, and no crash without a date", () => {
  const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();
  assert.equal(timeAgo(minutesAgo(0)), "just now");
  assert.equal(timeAgo(minutesAgo(5)), "5 min ago");
  assert.equal(timeAgo(minutesAgo(180)), "3 h ago");
  assert.equal(timeAgo(minutesAgo(60 * 24)), "yesterday");
  assert.equal(timeAgo(null), "—");
});
