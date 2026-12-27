// API tests: account lockout and login rate limit.
const { startApi, createUser, Client, User } = require("./setup");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

let api;
let failures = 0;
const fail = async (username, password = "wrong password!!") => {
  failures++;
  return new Client(api.url).post("/auth/login", { username, password });
};

before(async () => {
  api = await startApi();
  await createUser("victim");
});
after(() => api.stop());

test("lockout: 5 wrong passwords lock the account, and an alert is logged", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await fail("victim")).status, 401);
  const user = await User.findOne({ username: "victim" }).select("+lockUntil");
  assert.ok(user.lockUntil > new Date(Date.now() + 14 * 60 * 1000));
  const alert = api.events().find((e) => e.event === "auth.account.locked");
  assert.equal(alert.level, "alert");
  assert.equal(alert.username, "victim");
});

test("lockout: even the RIGHT password is refused, with the same generic message", async () => {
  failures++;
  const res = await new Client(api.url).post("/auth/login", { username: "victim", password: "correct horse battery staple" });
  assert.equal(res.status, 401);
  assert.deepEqual(res.data, { error: "Invalid username or password." });
});

test("lockout: after the lock time, the right password works again", async () => {
  await User.updateOne({ username: "victim" }, { lockUntil: new Date(Date.now() - 1000) });
  await new Client(api.url).login("victim");
  const user = await User.findOne({ username: "victim" }).select("+failedLogins +lockUntil");
  assert.equal(user.failedLogins, 0);
  assert.equal(user.lockUntil, null);
});

test("rate limit: after 10 failed logins from one IP, everything is refused (429)", async () => {
  while (failures < 10) assert.equal((await fail(`nobody${failures}`)).status, 401);
  const blocked = await fail("victim", "correct horse battery staple");
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
  assert.ok(api.events().some((e) => e.event === "ratelimit.reached" && e.limiter === "login"));
});
