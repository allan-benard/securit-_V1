// API tests: admin MFA.
const { startApi, createUser, Client, PASSWORD, MFA_SECRETS, User } = require("./setup");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { totp, decrypt } = require("../../src/services/mfa.service");

let api;
before(async () => {
  api = await startApi();
  await createUser("admin", { role: "admin" });
  await createUser("admin2", { role: "admin", mfa: false });
});
after(() => api.stop());

const passwordStep = async () => {
  const client = new Client(api.url);
  const res = await client.post("/auth/login", { username: "admin", password: PASSWORD });
  return { client, res };
};

test("the password alone does not open an admin session", async () => {
  const { client, res } = await passwordStep();
  assert.deepEqual(res.data, { mfaRequired: true });
  assert.equal((await client.get("/auth/me")).status, 401);
  assert.equal((await client.get("/admin/users")).status, 401);
});

test("password + right code → admin session, with a new session id", async () => {
  await User.updateOne({ username: "admin" }, { mfaLastStep: -1 });
  const { client } = await passwordStep();
  const pendingCookie = client.cookie;
  const res = await client.post("/auth/mfa", { code: totp(MFA_SECRETS.admin) });
  assert.equal(res.status, 200);
  assert.notEqual(client.cookie, pendingCookie);
  assert.equal((await client.get("/admin/users")).status, 200);
  assert.ok(api.events().some((e) => e.event === "auth.login.success" && e.mfa === true));
});

test("the same code can't be used twice (replay)", async () => {
  const { client } = await passwordStep();
  const res = await client.post("/auth/mfa", { code: totp(MFA_SECRETS.admin) });
  assert.equal(res.status, 401);
});

test("the MFA secret is stored encrypted, never in clear", async () => {
  const user = await User.findOne({ username: "admin" }).select("+mfaSecret");
  assert.equal(user.mfaSecret.includes(MFA_SECRETS.admin), false);
  assert.equal(decrypt(user.mfaSecret), MFA_SECRETS.admin);
});

test("a code without the password step is refused", async () => {
  const res = await new Client(api.url).post("/auth/mfa", { code: totp(MFA_SECRETS.admin) });
  assert.equal(res.status, 401);
});

test("an admin account without MFA can't log in at all (alert)", async () => {
  const res = await new Client(api.url).post("/auth/login", { username: "admin2", password: PASSWORD });
  assert.equal(res.status, 401);
  assert.deepEqual(res.data, { error: "Invalid username or password." });
  assert.ok(api.events().some((e) => e.event === "auth.admin.mfa_missing" && e.level === "alert"));
});

test("wrong codes: logged, and 5 of them lock the account", async () => {
  await User.updateOne({ username: "admin" }, { failedLogins: 0, lockUntil: null });
  const { client } = await passwordStep();
  for (let i = 0; i < 5; i++) {
    const res = await client.post("/auth/mfa", { code: "000000" });
    assert.equal(res.status, 401);
  }
  const user = await User.findOne({ username: "admin" }).select("+lockUntil");
  assert.ok(user.lockUntil > new Date());
  assert.ok(api.events().filter((e) => e.event === "auth.mfa.failure").length >= 5);
  const after = await client.post("/auth/mfa", { code: totp(MFA_SECRETS.admin) });
  assert.equal(after.status, 401);
});
