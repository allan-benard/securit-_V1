// API test harness: throwaway database, test data, HTTP client with cookies.
const TEST_DB = "ctf_test";
if (!process.env.MONGO_TEST_PASSWORD) {
  console.error("MONGO_TEST_PASSWORD missing: add it to .env and start docker-compose.test.yml");
  process.exit(1);
}
process.env.MONGO_URI = `mongodb://test:${encodeURIComponent(process.env.MONGO_TEST_PASSWORD)}@127.0.0.1:27018/${TEST_DB}?authSource=admin`;
process.env.NODE_ENV = "test";
process.env.TRUST_PROXY = "0";
process.env.ALLOWED_ORIGINS = "http://localhost:3000";
require("../helpers");

const { mock } = require("node:test");
const mongoose = require("mongoose");
const { serve } = require("../helpers");
const env = require("../../src/config/env");
const { connectDB, disconnectDB } = require("../../src/config/db");
const User = require("../../src/models/User");
const Team = require("../../src/models/Team");
const Challenge = require("../../src/models/Challenge");
const Solve = require("../../src/models/Solve");
const HintUnlock = require("../../src/models/HintUnlock");
const { hashPassword } = require("../../src/services/password.service");
const { hashFlag } = require("../../src/services/flag.service");
const { createTeam } = require("../../src/services/team.service");
const { generateSecret, encrypt, totp } = require("../../src/services/mfa.service");

const PASSWORD = "correct horse battery staple";
const MFA_SECRETS = {};

const FLAGS = { "web-one": "ISEP{f1rst_t3st_fl4g}", "web-two": "ISEP{s3c0nd_t3st_fl4g}" };
const CHALLENGES = [
  {
    slug: "web-one", title: "Web One", category: "web", difficulty: "easy", author: "tests",
    summary: "First test challenge.", description: "Find the flag.", hints: [{ text: "SECRET HINT TEXT one", cost: 10 }],
  },
  {
    slug: "web-two", title: "Web Two", category: "web", difficulty: "hard", author: "tests", requires: "web-one",
    summary: "Second test challenge.", description: "LOCKED DESCRIPTION", hints: [{ text: "SECRET HINT TEXT two", cost: 50 }],
  },
];

async function startApi() {
  const logs = [];
  mock.method(console, "log", (line) => logs.push(String(line)));
  mock.method(console, "error", (line) => logs.push(String(line)));

  await connectDB(env.mongoUri);
  if (mongoose.connection.name !== TEST_DB) throw new Error(`Refusing to wipe database "${mongoose.connection.name}"`);
  await mongoose.connection.dropDatabase();
  await Promise.all([User, Team, Challenge, Solve, HintUnlock].map((model) => model.syncIndexes()));
  await Challenge.create(CHALLENGES.map((c) => ({ ...c, flagHash: hashFlag(FLAGS[c.slug]) })));

  const app = require("../../src/app");
  const server = await serve(app);
  return {
    url: server.url,
    logs,
    events: () => logs.filter((l) => l.startsWith("{")).map((l) => JSON.parse(l)),
    stop: async () => {
      await server.close();
      await disconnectDB();
      mock.restoreAll();
    },
  };
}

async function createUser(username, { role = "user", team = null, mfa = role === "admin" } = {}) {
  const extra = {};
  if (mfa) {
    MFA_SECRETS[username] = generateSecret();
    Object.assign(extra, { mfaEnabled: true, mfaSecret: encrypt(MFA_SECRETS[username]) });
  }
  const user = await User.create({ username, email: `${username}@test.local`, passwordHash: await hashPassword(PASSWORD), role, ...extra });
  if (team) {
    const existing = await Team.findOne({ name: team });
    if (existing) {
      user.team = existing._id;
      await user.save();
    } else {
      await createTeam(user, team);
    }
  }
  return user;
}

class Client {
  constructor(url) {
    this.url = url;
    this.cookie = "";
  }

  async request(method, path, body, headers = {}) {
    const res = await fetch(`${this.url}/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(this.cookie && { Cookie: this.cookie }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.getSetCookie();
    for (const cookie of setCookie) {
      const pair = cookie.split(";")[0];
      this.cookie = pair.endsWith("=") ? "" : pair;
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { status: res.status, headers: res.headers, data, text, setCookie };
  }

  get(path, headers) {
    return this.request("GET", path, undefined, headers);
  }

  post(path, body = {}, headers) {
    return this.request("POST", path, body, headers);
  }

  async login(username, password = PASSWORD) {
    let res = await this.post("/auth/login", { username, password });
    if (res.data?.mfaRequired) {
      await User.updateOne({ username }, { mfaLastStep: -1 });
      res = await this.post("/auth/mfa", { code: totp(MFA_SECRETS[username]) });
    }
    if (res.status !== 200) throw new Error(`login ${username} failed: ${res.status} ${res.text}`);
    return res;
  }
}

module.exports = { startApi, createUser, Client, PASSWORD, FLAGS, MFA_SECRETS, User, Team, Solve, HintUnlock };
