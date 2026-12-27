// API tests: teams and invite codes.
const { startApi, createUser, Client, PASSWORD, User, Team } = require("./setup");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

let api;
before(async () => {
  api = await startApi();
});
after(() => api.stop());

const loggedIn = async (username, options) => {
  await createUser(username, options);
  const client = new Client(api.url);
  await client.login(username);
  return client;
};

test("create a team: the creator gets a random invite code", async () => {
  const owner = await loggedIn("owner");
  const res = await owner.post("/teams", { name: "Red Team" });
  assert.equal(res.status, 201);
  assert.match(res.data.inviteCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

test("a player can't create or join a second team (409)", async () => {
  const owner = new Client(api.url);
  await owner.login("owner");
  assert.equal((await owner.post("/teams", { name: "Blue Team" })).status, 409);
});

test("join with the invite code (lower case accepted)", async () => {
  const { inviteCode } = await Team.findOne({ name: "Red Team" }).select("+inviteCode");
  const mate = await loggedIn("mate");
  const res = await mate.post("/teams/join", { inviteCode: inviteCode.toLowerCase() });
  assert.equal(res.status, 200);
  assert.deepEqual((await mate.get("/teams/mine")).data.members, ["owner", "mate"]);
});

test("wrong invite codes: same 404 for malformed and unknown (no hint for guessing)", async () => {
  const guesser = await loggedIn("guesser");
  const malformed = await guesser.post("/teams/join", { inviteCode: "{$ne:1}" });
  const unknown = await guesser.post("/teams/join", { inviteCode: "ZZZZ-9999" });
  const injected = await guesser.post("/teams/join", { inviteCode: { $ne: null } });
  for (const res of [malformed, unknown, injected]) {
    assert.equal(res.status, 404);
    assert.deepEqual(res.data, { error: "Invalid invite code." });
  }
  assert.equal((await User.findOne({ username: "guesser" })).team, null);
});

test("a team has at most 6 members", async () => {
  const { inviteCode } = await Team.findOne({ name: "Red Team" }).select("+inviteCode");
  for (const name of ["member3", "member4", "member5", "member6"]) await createUser(name, { team: "Red Team" });
  const seventh = await loggedIn("seventh");
  const res = await seventh.post("/teams/join", { inviteCode });
  assert.equal(res.status, 409);
  assert.equal(await User.countDocuments({ team: (await Team.findOne({ name: "Red Team" }))._id }), 6);
});

test("registration into a full team or with a taken name creates no account", async () => {
  const { inviteCode } = await Team.findOne({ name: "Red Team" }).select("+inviteCode");
  const base = { email: "x@test.local", password: PASSWORD, confirm: PASSWORD };
  const full = await new Client(api.url).post("/auth/register", { ...base, username: "late", teamMode: "join", inviteCode });
  const taken = await new Client(api.url).post("/auth/register", { ...base, username: "copycat", teamMode: "create", teamName: "Red Team" });
  assert.equal(full.status, 409);
  assert.equal(taken.status, 409);
  assert.equal(await User.exists({ username: "late" }), null);
  assert.equal(await User.exists({ username: "copycat" }), null);
});

test("invite code guessing is rate limited (10 per 15 min per player)", async () => {
  const guesser = new Client(api.url);
  await guesser.login("guesser");
  let res;
  for (let i = 0; i < 10 && res?.status !== 429; i++) res = await guesser.post("/teams/join", { inviteCode: `AAAA-${String(1000 + i)}` });
  assert.equal(res.status, 429);
  assert.ok(api.events().some((e) => e.event === "ratelimit.reached" && e.limiter === "team"));
});
