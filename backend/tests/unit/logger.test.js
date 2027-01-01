// Unit tests: security log.
const { captureLogs } = require("../helpers");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const log = require("../../src/utils/logger");

test("logger: one JSON object per line with time, level and event", (t) => {
  const logs = captureLogs(t);
  log.warn("auth.login.failure", { ip: "1.2.3.4", username: "alice", reason: "bad_password" });
  const [entry] = logs.events();
  assert.equal(entry.level, "warn");
  assert.equal(entry.event, "auth.login.failure");
  assert.equal(entry.username, "alice");
  assert.ok(!Number.isNaN(Date.parse(entry.time)));
});

test("logger: passwords, flags, cookies, tokens, secrets are never written", (t) => {
  const logs = captureLogs(t);
  log.info("test", {
    password: "hunter2hunter2",
    newPassword: "x",
    flag: "ISEP{secret}",
    flagHash: "abc",
    cookie: "sid=123",
    sessionId: "123",
    token: "t",
    apiSecret: "s",
    passwordHash: "$argon2id$...",
    username: "alice",
  });
  const line = logs.lines[0];
  for (const value of ["hunter2", "ISEP{secret}", "sid=123", "$argon2id"]) {
    assert.equal(line.includes(value), false, value);
  }
  assert.deepEqual(Object.keys(logs.events()[0]).sort(), ["event", "level", "time", "username"]);
});

test("logger: log injection impossible (a line break stays inside the JSON)", (t) => {
  const logs = captureLogs(t);
  const evil = 'bob\n{"time":"x","level":"info","event":"auth.login.success","username":"admin"}';
  log.warn("auth.login.failure", { username: evil });
  assert.equal(logs.lines.length, 1);
  assert.equal(logs.lines[0].split("\n").length, 1);
  assert.equal(logs.events()[0].event, "auth.login.failure");
});

test("logger: long values are cut to 200 characters", (t) => {
  const logs = captureLogs(t);
  log.info("test", { username: "a".repeat(5000) });
  assert.equal(logs.events()[0].username.length, 200);
});

test("logger: objects are written as text, never expanded", (t) => {
  const logs = captureLogs(t);
  log.info("test", { team: { toString: () => "6b30967169851c28c2606c2a" }, count: 3, ok: true, none: null });
  const entry = logs.events()[0];
  assert.equal(entry.team, "6b30967169851c28c2606c2a");
  assert.equal(entry.count, 3);
  assert.equal(entry.ok, true);
  assert.equal(entry.none, null);
});

test("logger: alert and error go to the error output", (t) => {
  const errors = [];
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", (line) => errors.push(line));
  log.info("a");
  log.warn("b");
  log.alert("c");
  log.error("d");
  assert.deepEqual(errors.map((l) => JSON.parse(l).event), ["c", "d"]);
});

test("logger: from(req) keeps who and from where", () => {
  const req = { ip: "9.9.9.9", method: "POST", originalUrl: "/api/x", user: { username: "alice" } };
  assert.deepEqual(log.from(req), { ip: "9.9.9.9", method: "POST", path: "/api/x", user: "alice" });
});

test("logger: details can't overwrite event or level", (t) => {
  const logs = captureLogs(t);
  log.warn("auth.login.failure", { event: "fake", level: "info" });
  const [entry] = logs.events();
  assert.equal(entry.event, "auth.login.failure");
  assert.equal(entry.level, "warn");
});
