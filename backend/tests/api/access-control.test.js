// API tests: access control, IDOR, personal data (A01).
const { startApi, createUser, Client, FLAGS, User, Team, Solve } = require("./setup");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

let api;
before(async () => {
  api = await startApi();
  await createUser("admin", { role: "admin" });
  await createUser("alice", { team: "Team A" });
  await createUser("bob", { team: "Team B" });
  await createUser("loner");
});
after(() => api.stop());

test("anonymous: every private route answers 401", async () => {
  const anon = new Client(api.url);
  assert.equal((await anon.get("/admin/users")).status, 401);
  assert.equal((await anon.get("/teams/mine")).status, 401);
  assert.equal((await anon.post("/teams", { name: "Hackers" })).status, 401);
  assert.equal((await anon.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] })).status, 401);
  assert.equal((await anon.post("/challenges/web-one/hints/0")).status, 401);
});

test("user: the admin routes answer 403, and the attempt is logged", async () => {
  const alice = new Client(api.url);
  await alice.login("alice");
  assert.equal((await alice.get("/admin/users")).status, 403);
  const denied = api.events().find((e) => e.event === "access.denied");
  assert.equal(denied.user, "alice");
});

test("admin: can list the users, without any password hash", async () => {
  const admin = new Client(api.url);
  await admin.login("admin");
  const res = await admin.get("/admin/users");
  assert.equal(res.status, 200);
  assert.equal(res.data.length, 4);
  assert.equal(/passwordHash|argon2|failedLogins|lockUntil/.test(res.text), false);
});

test("role change takes effect at once (the role is read from the database, not the session)", async () => {
  const client = new Client(api.url);
  await client.login("loner");
  assert.equal((await client.get("/admin/users")).status, 403);
  await User.updateOne({ username: "loner" }, { role: "admin" });
  assert.equal((await client.get("/admin/users")).status, 403);
  await User.updateOne({ username: "loner" }, { mfaEnabled: true });
  assert.equal((await client.get("/admin/users")).status, 200);
  await User.updateOne({ username: "loner" }, { role: "user", mfaEnabled: false });
  assert.equal((await client.get("/admin/users")).status, 403);
});

test("deleted user: his open session stops working at once", async () => {
  await createUser("temp");
  const client = new Client(api.url);
  await client.login("temp");
  await User.deleteOne({ username: "temp" });
  assert.equal((await client.get("/auth/me")).status, 401);
});

test("IDOR: a team sent in the request is ignored, the team comes from the session", async () => {
  const teamB = await Team.findOne({ name: "Team B" });
  const alice = new Client(api.url);
  await alice.login("alice");
  const res = await alice.post("/challenges/web-one/submit", { flag: FLAGS["web-one"], team: teamB._id.toString() });
  assert.equal(res.data.correct, true);
  const solve = await Solve.findOne().populate("team", "name");
  assert.equal(solve.team.name, "Team A");
});

test("IDOR: a player without a team can't submit flags (403)", async () => {
  const loner = new Client(api.url);
  await loner.login("loner");
  const res = await loner.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] });
  assert.equal(res.status, 403);
});

test("personal data: public pages never show an e-mail or an invite code", async () => {
  const anon = new Client(api.url);
  const teams = await Team.find().select("+inviteCode");
  for (const path of ["/scoreboard/teams", "/scoreboard/players", "/scoreboard/timeline", "/challenges", "/challenges/web-one"]) {
    const res = await anon.get(path);
    assert.equal(res.status, 200, path);
    assert.equal(res.text.includes("@test.local"), false, `${path} shows an e-mail`);
    for (const team of teams) assert.equal(res.text.includes(team.inviteCode), false, `${path} shows an invite code`);
  }
});

test("invite code: only the members of the team see it", async () => {
  const alice = new Client(api.url);
  await alice.login("alice");
  const bob = new Client(api.url);
  await bob.login("bob");
  const a = (await alice.get("/teams/mine")).data;
  const b = (await bob.get("/teams/mine")).data;
  assert.equal(a.name, "Team A");
  assert.equal(b.name, "Team B");
  assert.notEqual(a.inviteCode, b.inviteCode);
});
