// Unit tests: configuration and secrets.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const ENV_FILE = path.join(__dirname, "../../src/config/env.js");
const STRONG = "s".repeat(64);
const base = { SESSION_SECRET: STRONG, FLAG_SECRET: "f".repeat(64), MFA_KEY: "m".repeat(64), MONGO_APP_USERNAME: "ctf_app", MONGO_APP_PASSWORD: "p" };

function loadWith(env) {
  const script = `console.log(JSON.stringify(require(${JSON.stringify(ENV_FILE)})))`;
  const run = spawnSync(process.execPath, ["-e", script], { env: { PATH: process.env.PATH, ...env }, encoding: "utf8" });
  return { code: run.status, out: run.stdout, err: run.stderr, config: run.status === 0 ? JSON.parse(run.stdout) : null };
}

test("config: valid environment loads with safe defaults", () => {
  const { code, config } = loadWith(base);
  assert.equal(code, 0);
  assert.equal(config.host, "127.0.0.1");
  assert.equal(config.trustProxy, false);
  assert.equal(config.isProduction, false);
  assert.deepEqual(config.allowedOrigins, ["http://localhost:3000", "http://127.0.0.1:3000"]);
});

test("config: missing secret → the server refuses to start", () => {
  for (const name of ["SESSION_SECRET", "FLAG_SECRET", "MFA_KEY"]) {
    const { code, err } = loadWith({ ...base, [name]: "" });
    assert.equal(code, 1, name);
    assert.match(err, new RegExp(`${name} is missing`));
  }
});

test("config: secret shorter than 32 characters → refused, value never printed", () => {
  const weak = "weak-secret-123";
  const { code, err, out } = loadWith({ ...base, SESSION_SECRET: weak });
  assert.equal(code, 1);
  assert.match(err, /SESSION_SECRET is too short/);
  assert.equal((err + out).includes(weak), false);
});

test("config: MongoDB account required unless MONGO_URI is given", () => {
  assert.equal(loadWith({ ...base, MONGO_APP_PASSWORD: "" }).code, 1);
  const { code, config } = loadWith({ ...base, MONGO_APP_USERNAME: "", MONGO_APP_PASSWORD: "", MONGO_URI: "mongodb://h/db" });
  assert.equal(code, 0);
  assert.equal(config.mongoUri, "mongodb://h/db");
});

test("config: special characters of the MongoDB password are encoded in the URI", () => {
  const { config } = loadWith({ ...base, MONGO_APP_PASSWORD: "p@ss:w/rd?" });
  assert.equal(config.mongoUri, "mongodb://ctf_app:p%40ss%3Aw%2Frd%3F@127.0.0.1:27017/ctf?authSource=ctf");
});

test("config: TRUST_PROXY only with the exact value 1", () => {
  assert.equal(loadWith({ ...base, TRUST_PROXY: "1" }).config.trustProxy, true);
  assert.equal(loadWith({ ...base, TRUST_PROXY: "true" }).config.trustProxy, false);
});
