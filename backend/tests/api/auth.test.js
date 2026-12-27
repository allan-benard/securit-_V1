// API tests: authentication misuse cases (A07).
const { startApi, createUser, Client, PASSWORD, User } = require("./setup");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

let api;
let registrations = 0;
const register = (client, body) => {
  registrations++;
  return client.post("/auth/register", body);
};
const account = (username) => ({ username, email: `${username}@test.local`, password: PASSWORD, confirm: PASSWORD });

before(async () => {
  api = await startApi();
  await createUser("alice");
});
after(() => api.stop());

test("register: an account is created with the role user", async () => {
  const res = await register(new Client(api.url), { ...account("newbie"), teamMode: "create", teamName: "Newbies" });
  assert.equal(res.status, 201);
  const user = await User.findOne({ username: "newbie" }).select("+passwordHash");
  assert.equal(user.role, "user");
  assert.match(user.passwordHash, /^\$argon2id\$/);
});

test("register: sending role=admin does NOT create an admin (mass assignment)", async () => {
  const res = await register(new Client(api.url), { ...account("mallory"), role: "admin", failedLogins: -100 });
  assert.equal(res.status, 201);
  const user = await User.findOne({ username: "mallory" }).select("+failedLogins");
  assert.equal(user.role, "user");
  assert.equal(user.failedLogins, 0);
});

test("register: weak password refused by the server (400)", async () => {
  const res = await register(new Client(api.url), { ...account("weak"), password: "123456", confirm: "123456" });
  assert.equal(res.status, 400);
  assert.equal(await User.exists({ username: "weak" }), null);
});

test("register: username or e-mail already used → 409", async () => {
  const res = await register(new Client(api.url), account("alice"));
  assert.equal(res.status, 409);
});

test("register: a bad team choice creates no account", async () => {
  const res = await register(new Client(api.url), { ...account("ghost"), teamMode: "create", teamName: "<script>" });
  assert.equal(res.status, 400);
  assert.equal(await User.exists({ username: "ghost" }), null);
});

test("login: same answer for an unknown user and a wrong password (no enumeration)", async () => {
  const unknown = await new Client(api.url).post("/auth/login", { username: "nobody", password: PASSWORD });
  const wrong = await new Client(api.url).post("/auth/login", { username: "alice", password: "wrong password!!" });
  assert.equal(unknown.status, 401);
  assert.equal(wrong.status, 401);
  assert.deepEqual(unknown.data, wrong.data);
  assert.deepEqual(wrong.data, { error: "Invalid username or password." });
  const reasons = api.events().filter((e) => e.event === "auth.login.failure").map((e) => e.reason);
  assert.deepEqual(reasons.slice(-2), ["unknown_user", "bad_password"]);
});

test("login: NoSQL injection {\"$ne\": null} as password does not log in", async () => {
  const res = await new Client(api.url).post("/auth/login", { username: "alice", password: { $ne: null } });
  assert.equal(res.status, 400);
  assert.equal(res.setCookie.length, 0);
});

test("login: session cookie is HttpOnly and SameSite=Lax, and contains no data", async () => {
  const res = await new Client(api.url).login("alice");
  const cookie = res.setCookie.find((c) => c.startsWith("sid="));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal(/alice|user/i.test(cookie.split(";")[0]), false);
});

test("login: a new session id is given at each login (session fixation)", async () => {
  const client = new Client(api.url);
  await client.login("alice");
  const first = client.cookie;
  await client.login("alice");
  assert.notEqual(client.cookie, first);
  const replay = await new Client(api.url).get("/auth/me", { Cookie: first });
  assert.equal(replay.status, 401);
});

test("me: returns the profile, never the password hash", async () => {
  const client = new Client(api.url);
  await client.login("alice");
  const res = await client.get("/auth/me");
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.data).sort(), ["email", "role", "team", "username"]);
});

test("logout: the session is destroyed on the server (a stolen cookie stops working)", async () => {
  const client = new Client(api.url);
  await client.login("alice");
  const stolen = client.cookie;
  assert.equal((await client.post("/auth/logout")).status, 204);
  const replay = await new Client(api.url).get("/auth/me", { Cookie: stolen });
  assert.equal(replay.status, 401);
});

test("forged session cookie → 401", async () => {
  const res = await new Client(api.url).get("/auth/me", { Cookie: "sid=s%3Aforged-session-id.fakesignature" });
  assert.equal(res.status, 401);
});

test("register: mass account creation is rate limited (5 per hour per IP)", async () => {
  let res;
  while (registrations < 6) res = await register(new Client(api.url), account(`bulk${registrations}`));
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get("retry-after")) > 0);
  assert.ok(api.events().some((e) => e.event === "ratelimit.reached" && e.limiter === "register"));
});
