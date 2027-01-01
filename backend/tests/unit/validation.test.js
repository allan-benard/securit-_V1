// Unit tests: form validation.
require("../helpers");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateRegistration, validateLogin } = require("../../src/utils/validation");

const good = {
  username: "alice",
  email: "Alice@Example.com",
  password: "correct horse battery",
  confirm: "correct horse battery",
};

test("registration: valid data is accepted and cleaned", () => {
  const { errors, data } = validateRegistration({ ...good, username: "  alice  " });
  assert.deepEqual(errors, []);
  assert.equal(data.username, "alice");
  assert.equal(data.email, "alice@example.com");
});

test("registration: a role sent by the client is never kept", () => {
  const { data } = validateRegistration({ ...good, role: "admin" });
  assert.equal("role" in data, false);
});

test("registration: password length 12 to 128 (NIST / TP2)", () => {
  const short = "a".repeat(11);
  const long = "a".repeat(129);
  assert.match(validateRegistration({ ...good, password: short, confirm: short }).errors[0], /at least 12/);
  assert.match(validateRegistration({ ...good, password: long, confirm: long }).errors[0], /at most 128/);
  const ok = "a".repeat(12);
  assert.deepEqual(validateRegistration({ ...good, password: ok, confirm: ok }).errors, []);
});

test("registration: passwords must match", () => {
  assert.ok(validateRegistration({ ...good, confirm: "something else!" }).errors.includes("The passwords don't match."));
});

test("registration: username whitelist (no HTML, no spaces, 3-30 chars)", () => {
  for (const username of ["ab", "a".repeat(31), "<script>", "bob smith", "admin'--", "é"]) {
    assert.equal(validateRegistration({ ...good, username }).errors.length, 1, username);
  }
});

test("registration: invalid e-mail refused", () => {
  for (const email of ["alice", "alice@", "a@b", "a b@c.fr", `${"a".repeat(250)}@x.fr`]) {
    assert.equal(validateRegistration({ ...good, email }).errors.length, 1, email);
  }
});

test("registration: NoSQL injection objects are refused (only strings)", () => {
  for (const field of ["username", "email", "password", "confirm"]) {
    const { errors, data } = validateRegistration({ ...good, [field]: { $ne: null } });
    assert.deepEqual(errors, ["All fields are required."], field);
    assert.equal(data, null);
  }
});

test("registration: empty or missing body", () => {
  assert.deepEqual(validateRegistration(undefined).errors, ["All fields are required."]);
  assert.deepEqual(validateRegistration({}).errors, ["All fields are required."]);
});

test("login: valid credentials", () => {
  assert.deepEqual(validateLogin({ username: " alice ", password: "x", remember: true }), {
    username: "alice",
    password: "x",
    remember: true,
  });
});

test("login: classic NoSQL injection {\"$ne\": null} is refused", () => {
  assert.equal(validateLogin({ username: "admin", password: { $ne: null } }), null);
  assert.equal(validateLogin({ username: { $gt: "" }, password: "x" }), null);
});

test("login: over-long values refused before Argon2 runs (DoS)", () => {
  assert.equal(validateLogin({ username: "a".repeat(31), password: "x" }), null);
  assert.equal(validateLogin({ username: "alice", password: "a".repeat(129) }), null);
});

test("login: remember me only with the boolean true", () => {
  assert.equal(validateLogin({ username: "a1", password: "x", remember: "true" }).remember, false);
  assert.equal(validateLogin({ username: "a1", password: "x" }).remember, false);
});
