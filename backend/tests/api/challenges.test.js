// API tests: challenges, flags, hints and scoring.
const { startApi, createUser, Client, FLAGS, User, Solve, HintUnlock } = require("./setup");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

let api;
let alice;
let alex;
before(async () => {
  api = await startApi();
  await createUser("alice", { team: "Team A" });
  await createUser("alex", { team: "Team A" });
  alice = new Client(api.url);
  await alice.login("alice");
  alex = new Client(api.url);
  await alex.login("alex");
});
after(() => api.stop());

const teamScore = async (name) => (await new Client(api.url).get("/scoreboard/teams")).data.find((t) => t.name === name)?.score;
const SECRETS = [...Object.values(FLAGS), "flagHash", "SECRET HINT TEXT"];

test("no secret in the list and the detail: no flag, no hash, no hint text", async () => {
  for (const path of ["/challenges", "/challenges/web-one", "/challenges/web-two"]) {
    const res = await alice.get(path);
    for (const secret of SECRETS) assert.equal(res.text.includes(secret), false, `${path} leaks ${secret}`);
  }
  const detail = (await alice.get("/challenges/web-one")).data;
  assert.deepEqual(detail.hintCosts, [10]);
});

test("locked challenge: nothing of its content is shown", async () => {
  const res = await alice.get("/challenges/web-two");
  assert.equal(res.data.locked, true);
  assert.equal(res.data.summary, null);
  assert.equal(res.data.description, undefined);
  assert.equal(res.text.includes("LOCKED DESCRIPTION"), false);
});

test("locked challenge: submitting a flag or buying a hint is refused (403) and logged", async () => {
  assert.equal((await alice.post("/challenges/web-two/submit", { flag: FLAGS["web-two"] })).status, 403);
  assert.equal((await alice.post("/challenges/web-two/hints/0")).status, 403);
  assert.ok(api.events().some((e) => e.event === "challenge.locked_access" && e.challenge === "web-two"));
  assert.equal(await Solve.countDocuments(), 0);
});

test("flag: malformed or injected values are refused (400)", async () => {
  await createUser("fuzzer", { team: "Team F" });
  const fuzzer = new Client(api.url);
  await fuzzer.login("fuzzer");
  for (const flag of ["not a flag", { $ne: null }, ["ISEP{x}"], 42, `ISEP{${"a".repeat(200)}}`]) {
    const res = await fuzzer.post("/challenges/web-one/submit", { flag });
    assert.equal(res.status, 400, JSON.stringify(flag));
  }
});

test("flag: wrong flag → correct: false, no points", async () => {
  const res = await alice.post("/challenges/web-one/submit", { flag: "ISEP{wrong}" });
  assert.deepEqual(res.data, { correct: false });
  assert.equal(await teamScore("Team A"), 0);
});

test("hint: bought once, charged once (even if asked twice)", async () => {
  const first = await alice.post("/challenges/web-one/hints/0");
  assert.deepEqual(first.data, { index: 0, text: "SECRET HINT TEXT one", cost: 10 });
  await alex.post("/challenges/web-one/hints/0");
  assert.equal(await HintUnlock.countDocuments(), 1);
  assert.equal(await teamScore("Team A"), -10);
  const detail = (await alex.get("/challenges/web-one")).data;
  assert.deepEqual(detail.unlockedHints, [{ index: 0, text: "SECRET HINT TEXT one" }]);
});

test("hint: unknown index → 404", async () => {
  for (const index of ["1", "-1", "abc", "1e3", "0.5"]) {
    assert.equal((await alice.post(`/challenges/web-one/hints/${index}`)).status, 404, index);
  }
});

test("flag: right flag → points from the difficulty (easy = 100)", async () => {
  const res = await alice.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] });
  assert.deepEqual(res.data, { correct: true, points: 100 });
  assert.equal(await teamScore("Team A"), 90);
});

test("flag: a team scores a challenge only once (same player or teammate)", async () => {
  const again = await alice.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] });
  const mate = await alex.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] });
  assert.deepEqual(again.data, { correct: true, alreadySolved: true, points: 0 });
  assert.deepEqual(mate.data, { correct: true, alreadySolved: true, points: 0 });
  assert.equal(await Solve.countDocuments(), 1);
  assert.equal(await teamScore("Team A"), 90);
});

test("prerequisite solved: the next challenge unlocks", async () => {
  const res = await alice.get("/challenges/web-two");
  assert.equal(res.data.locked, false);
  assert.equal(res.data.description, "LOCKED DESCRIPTION");
});

test("race condition: two teammates submit the flag at the same moment → scored once", async () => {
  await createUser("carol", { team: "Team C" });
  await createUser("chris", { team: "Team C" });
  const carol = new Client(api.url);
  const chris = new Client(api.url);
  await Promise.all([carol.login("carol"), chris.login("chris")]);
  const answers = await Promise.all([
    carol.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] }),
    chris.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] }),
  ]);
  assert.deepEqual(answers.map((a) => a.data.points).sort(), [0, 100]);
  assert.equal(await teamScore("Team C"), 100);
});

test("first blood and solve count come from the database", async () => {
  const res = await alice.get("/challenges/web-one");
  assert.equal(res.data.solves, 2);
  assert.equal(res.data.firstBlood.team, "Team A");
});

test("slug injection or unknown challenge → 404", async () => {
  for (const slug of ["nope", "%7B%22%24gt%22%3A%22%22%7D", "..%2F..%2Fetc%2Fpasswd", "web-one%00", "WEB-ONE"]) {
    assert.equal((await alice.get(`/challenges/${slug}`)).status, 404, slug);
  }
});

test("flag brute force: the 6th submission in 30 s is refused (429)", async () => {
  await createUser("brute", { team: "Team Brute" });
  const brute = new Client(api.url);
  await brute.login("brute");
  for (let i = 0; i < 5; i++) assert.equal((await brute.post("/challenges/web-one/submit", { flag: `ISEP{guess${i}}` })).status, 200);
  const blocked = await brute.post("/challenges/web-one/submit", { flag: FLAGS["web-one"] });
  assert.equal(blocked.status, 429);
  const user = await User.findOne({ username: "brute" });
  assert.equal(await Solve.countDocuments({ user: user._id }), 0);
});

test("the security log never contains a submitted flag", () => {
  const all = api.logs.join("\n");
  assert.ok(api.events().some((e) => e.event === "flag.submit"));
  for (const flag of [...Object.values(FLAGS), "ISEP{wrong}", "ISEP{guess0}"]) assert.equal(all.includes(flag), false, flag);
});
