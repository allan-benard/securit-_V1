// Unit tests: CSRF, rate limit, RBAC, errors, session lifetime.
const { serve, captureLogs } = require("../helpers");
const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { csrfProtection } = require("../../src/middleware/csrf");
const { submitLimiter } = require("../../src/middleware/rateLimit");
const { grantAccess, allowIfLoggedin } = require("../../src/middleware/auth");
const { notFound, errorHandler } = require("../../src/middleware/errorHandler");

const ORIGIN = "https://localhost";
const json = (body, headers = {}) => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});

describe("CSRF protection", () => {
  let server;
  before(async () => {
    const app = express();
    app.use(csrfProtection([ORIGIN]));
    app.use(express.json());
    app.all("/action", (req, res) => res.json({ done: true }));
    server = await serve(app);
  });
  after(() => server.close());

  test("GET is always allowed (it must not change anything)", async () => {
    const res = await fetch(`${server.url}/action`, { headers: { Origin: "https://evil.example" } });
    assert.equal(res.status, 200);
  });

  test("POST from our own site is allowed", async () => {
    const res = await fetch(`${server.url}/action`, json({}, { Origin: ORIGIN, "Sec-Fetch-Site": "same-origin" }));
    assert.equal(res.status, 200);
  });

  test("POST from another site is refused (403) and logged", async (t) => {
    const logs = captureLogs(t);
    const res = await fetch(`${server.url}/action`, json({}, { Origin: "https://evil.example" }));
    assert.equal(res.status, 403);
    const entry = logs.events().find((e) => e.event === "csrf.blocked");
    assert.equal(entry.origin, "https://evil.example");
  });

  test("POST marked cross-site by the browser is refused (403)", async (t) => {
    captureLogs(t);
    const res = await fetch(`${server.url}/action`, json({}, { "Sec-Fetch-Site": "cross-site" }));
    assert.equal(res.status, 403);
  });

  test("an HTML form (form-encoded body) is refused (415)", async () => {
    const res = await fetch(`${server.url}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "flag=ISEP{x}",
    });
    assert.equal(res.status, 415);
  });

  test("text/plain (the other content type a form can send) is refused (415)", async () => {
    const res = await fetch(`${server.url}/action`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" });
    assert.equal(res.status, 415);
  });
});

describe("Rate limiting of flag submissions (5 per 30 s per player)", () => {
  let server;
  before(async () => {
    const app = express();
    app.use((req, res, next) => {
      req.user = { id: req.get("x-user"), username: req.get("x-user") };
      next();
    });
    app.post("/submit", submitLimiter, (req, res) => res.json({ correct: false }));
    server = await serve(app);
  });
  after(() => server.close());

  const submit = (user) => fetch(`${server.url}/submit`, { method: "POST", headers: { "x-user": user } });

  test("the 6th attempt gets 429 with Retry-After, and an alert is logged", async (t) => {
    const logs = captureLogs(t);
    for (let i = 1; i <= 5; i++) assert.equal((await submit("alice")).status, 200, `attempt ${i}`);
    const blocked = await submit("alice");
    assert.equal(blocked.status, 429);
    const retryAfter = Number(blocked.headers.get("retry-after"));
    assert.ok(retryAfter > 0 && retryAfter <= 30, `Retry-After: ${retryAfter}`);
    assert.match((await blocked.json()).error, /Too many attempts/);
    const alert = logs.events().find((e) => e.event === "ratelimit.reached");
    assert.equal(alert.level, "alert");
    assert.equal(alert.limiter, "flag_submit");
  });

  test("the limit is per player: another player is not blocked", async () => {
    assert.equal((await submit("bob")).status, 200);
  });
});

describe("Role-based access control", () => {
  let server;
  before(async () => {
    const app = express();
    app.use((req, res, next) => {
      req.user = { username: "u", role: req.get("x-role"), mfaEnabled: req.get("x-mfa") !== "off" };
      next();
    });
    app.get("/admin/users", grantAccess("readAny", "profile"), (req, res) => res.json([]));
    app.get("/me", grantAccess("readOwn", "profile"), (req, res) => res.json({}));
    app.post("/admin/challenges", grantAccess("createAny", "challenge"), (req, res) => res.json({}));
    app.use(errorHandler);
    server = await serve(app);
  });
  after(() => server.close());

  const call = (path, role, method = "GET") => fetch(`${server.url}${path}`, { method, headers: { "x-role": role } });

  test("a user reads his own profile", async () => {
    assert.equal((await call("/me", "user")).status, 200);
  });

  test("a user can't list the users nor create a challenge (403, logged)", async (t) => {
    const logs = captureLogs(t);
    assert.equal((await call("/admin/users", "user")).status, 403);
    assert.equal((await call("/admin/challenges", "user", "POST")).status, 403);
    assert.equal(logs.events().filter((e) => e.event === "access.denied").length, 2);
  });

  test("an admin can", async () => {
    assert.equal((await call("/admin/users", "admin")).status, 200);
    assert.equal((await call("/admin/challenges", "admin", "POST")).status, 200);
  });

  test("an admin without MFA gets no admin right (403, alert)", async (t) => {
    const logs = captureLogs(t);
    const res = await fetch(`${server.url}/admin/users`, { headers: { "x-role": "admin", "x-mfa": "off" } });
    assert.equal(res.status, 403);
    assert.ok(logs.events().some((e) => e.event === "access.admin_without_mfa" && e.level === "alert"));
  });

  test("an unknown role gets nothing (deny by default, no detail leaked)", async (t) => {
    captureLogs(t);
    const res = await call("/admin/users", "superadmin");
    assert.notEqual(res.status, 200);
    assert.deepEqual(await res.json(), { error: "An internal error occurred." });
  });
});

describe("Generic errors, never a stack trace", () => {
  let server;
  before(async () => {
    const app = express();
    app.use(express.json({ limit: "10kb" }));
    app.post("/echo", (req, res) => res.json(req.body));
    app.get("/bug", () => {
      throw new Error("secret detail: connection string mongodb://user:pw@db");
    });
    app.use(notFound);
    app.use(errorHandler);
    server = await serve(app);
  });
  after(() => server.close());

  test("unknown route → 404 JSON", async () => {
    const res = await fetch(`${server.url}/nope`);
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: "Not found." });
  });

  test("malformed JSON → 400 with a generic message", async () => {
    const res = await fetch(`${server.url}/echo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad" });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: "Invalid request." });
  });

  test("body over 10 kB → 413", async () => {
    const res = await fetch(`${server.url}/echo`, json({ data: "a".repeat(11 * 1024) }));
    assert.equal(res.status, 413);
  });

  test("server bug → 500, details only in the log", async (t) => {
    const logs = captureLogs(t);
    const res = await fetch(`${server.url}/bug`);
    assert.equal(res.status, 500);
    const text = await res.text();
    assert.equal(text, JSON.stringify({ error: "An internal error occurred." }));
    assert.equal(text.includes("mongodb://"), false);
    const entry = logs.events().find((e) => e.event === "server.error");
    assert.equal(entry.level, "error");
    assert.match(entry.error, /secret detail/);
  });
});

describe("Absolute session lifetime", () => {
  const run = async (session) => {
    let destroyed = false;
    const req = { session: { ...session, destroy: () => (destroyed = true) } };
    const res = { code: 200, status(c) { this.code = c; return this; }, json() { return this; } };
    await allowIfLoggedin(req, res, () => {});
    return { code: res.code, destroyed };
  };

  test("a session older than its maximum lifetime is destroyed (401)", async () => {
    const old = { userId: "x", loginAt: Date.now() - 13 * 3600 * 1000, maxLifetime: 12 * 3600 * 1000 };
    assert.deepEqual(await run(old), { code: 401, destroyed: true });
  });

  test("a session without login time (old format) is refused", async () => {
    assert.deepEqual(await run({ userId: "x" }), { code: 401, destroyed: true });
  });
});
