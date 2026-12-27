// Reads and checks the environment variables; refuses to start without strong secrets.
const REQUIRED_SECRETS = ["SESSION_SECRET", "FLAG_SECRET", "MFA_KEY"];
const MIN_SECRET_LENGTH = 32;

function buildMongoUri() {
  const user = encodeURIComponent(process.env.MONGO_APP_USERNAME);
  const password = encodeURIComponent(process.env.MONGO_APP_PASSWORD);
  const host = process.env.MONGO_HOST || "127.0.0.1";
  const dbName = process.env.MONGO_DB || "ctf";
  return `mongodb://${user}:${password}@${host}:27017/${dbName}?authSource=${dbName}`;
}

function loadEnv() {
  const problems = [];
  for (const name of REQUIRED_SECRETS) {
    const value = process.env[name];
    if (!value) problems.push(`${name} is missing`);
    else if (value.length < MIN_SECRET_LENGTH) problems.push(`${name} is too short (min ${MIN_SECRET_LENGTH} characters)`);
  }
  if (!process.env.MONGO_URI) {
    for (const name of ["MONGO_APP_USERNAME", "MONGO_APP_PASSWORD"]) {
      if (!process.env[name]) problems.push(`${name} is missing (or set MONGO_URI)`);
    }
  }
  if (problems.length > 0) {
    console.error("Invalid configuration:\n - " + problems.join("\n - "));
    console.error("Copy .env.example to .env (project root) and generate the secrets with: openssl rand -hex 32");
    process.exit(1);
  }

  return {
    nodeEnv: process.env.NODE_ENV || "development",
    isProduction: process.env.NODE_ENV === "production",
    port: Number(process.env.PORT) || 4000,
    host: process.env.HOST || "127.0.0.1",
    sessionSecret: process.env.SESSION_SECRET,
    flagSecret: process.env.FLAG_SECRET,
    mfaKey: process.env.MFA_KEY,
    mongoUri: process.env.MONGO_URI || buildMongoUri(),
    allowedOrigins: (process.env.ALLOWED_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    trustProxy: process.env.TRUST_PROXY === "1",
  };
}

module.exports = loadEnv();
