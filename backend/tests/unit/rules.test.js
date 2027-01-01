// Unit tests: game rules, models and roles.
require("../helpers");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { generateInviteCode, prepareTeamChoice, TeamError, TEAM_NAME_REGEX, INVITE_REGEX } = require("../../src/services/team.service");
const Challenge = require("../../src/models/Challenge");
const User = require("../../src/models/User");
const ac = require("../../src/config/roles");

test("invite code: format XXXX-XXXX, letters and digits only", () => {
  for (let i = 0; i < 200; i++) assert.match(generateInviteCode(), INVITE_REGEX);
});

test("invite code: unpredictable (10 000 codes, no duplicate)", () => {
  const codes = new Set(Array.from({ length: 10000 }, generateInviteCode));
  assert.equal(codes.size, 10000);
});

test("team: invalid team mode refused (400)", async () => {
  await assert.rejects(prepareTeamChoice({ teamMode: "admin" }), (err) => err instanceof TeamError && err.status === 400);
});

test("team: invalid team names refused (400)", async () => {
  for (const teamName of ["ab", "<script>", "a".repeat(31), { $ne: null }, "Robert'); DROP"]) {
    await assert.rejects(prepareTeamChoice({ teamMode: "create", teamName }), (err) => err.status === 400, String(teamName));
  }
});

test("team: malformed invite code → same 404 as an unknown one", async () => {
  for (const inviteCode of ["", "ABCD", "ABCD-12345", { $ne: null }, "AB$D-1234"]) {
    await assert.rejects(prepareTeamChoice({ teamMode: "join", inviteCode }), (err) => err.status === 404 && err.message === "Invalid invite code.");
  }
});

test("team: name whitelist", () => {
  assert.ok(TEAM_NAME_REGEX.test("Hash Browns"));
  assert.ok(TEAM_NAME_REGEX.test("null.pointers-2"));
  assert.equal(TEAM_NAME_REGEX.test("<img src=x>"), false);
});

const challengeData = {
  slug: "test-challenge",
  title: "Test",
  category: "web",
  author: "me",
  summary: "s",
  description: "d",
  flagHash: "a".repeat(64),
};

test("challenge: points set by the difficulty (100 / 250 / 500)", async () => {
  for (const [difficulty, points] of [["easy", 100], ["medium", 250], ["hard", 500]]) {
    const c = new Challenge({ ...challengeData, difficulty });
    await c.validate();
    assert.equal(c.points, points);
  }
});

test("challenge: points can't be forced", async () => {
  const c = new Challenge({ ...challengeData, difficulty: "easy" });
  c.points = 9999;
  await c.validate();
  assert.equal(c.points, 100);
});

test("challenge: unknown category or difficulty refused", async () => {
  await assert.rejects(new Challenge({ ...challengeData, difficulty: "insane" }).validate());
  await assert.rejects(new Challenge({ ...challengeData, category: "pwn", difficulty: "easy" }).validate());
});

test("challenge: the flag hash and hints are hidden by default (select: false)", () => {
  assert.equal(Challenge.schema.path("flagHash").options.select, false);
  assert.equal(Challenge.schema.path("hints").options.select, false);
});

test("user: password hash and lockout fields hidden by default", () => {
  for (const field of ["passwordHash", "failedLogins", "lockUntil"]) {
    assert.equal(User.schema.path(field).options.select, false, field);
  }
});

test("user: default role is user, unknown roles refused", async () => {
  const data = { username: "alice", email: "a@b.fr", passwordHash: "$argon2id$x" };
  assert.equal(new User(data).role, "user");
  await assert.rejects(new User({ ...data, role: "superadmin" }).validate());
});

test("user: unknown fields are refused (strict)", () => {
  assert.throws(() => new User({ username: "alice", isAdmin: true }));
});

test("roles: user = own profile only", () => {
  assert.equal(ac.can("user").readOwn("profile").granted, true);
  assert.equal(ac.can("user").readAny("profile").granted, false);
  assert.equal(ac.can("user").createAny("challenge").granted, false);
  assert.equal(ac.can("user").deleteAny("challenge").granted, false);
});

test("roles: admin = every profile + challenge management", () => {
  assert.equal(ac.can("admin").readAny("profile").granted, true);
  assert.equal(ac.can("admin").createAny("challenge").granted, true);
  assert.equal(ac.can("admin").deleteAny("challenge").granted, true);
});
