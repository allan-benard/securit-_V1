// Creates the admin account with MFA (ADMIN_* in .env): npm run create-admin
const fs = require("node:fs");
const env = require("../src/config/env");
const { connectDB, disconnectDB } = require("../src/config/db");
const User = require("../src/models/User");
const { validateRegistration } = require("../src/utils/validation");
const { hashPassword } = require("../src/services/password.service");
const { generateSecret, encrypt, otpauthUri } = require("../src/services/mfa.service");

// In Docker the ADMIN_* values come from stdin: grep '^ADMIN_' .env | docker compose exec -T backend npm run create-admin
function readStdinValues() {
  if (process.stdin.isTTY) return;
  for (const line of fs.readFileSync(0, "utf8").split("\n")) {
    const match = line.match(/^(ADMIN_USERNAME|ADMIN_EMAIL|ADMIN_PASSWORD)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
  }
}

(async () => {
  readStdinValues();
  const { errors, data } = validateRegistration({
    username: process.env.ADMIN_USERNAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    confirm: process.env.ADMIN_PASSWORD,
  });
  if (errors.length) {
    console.error("Invalid admin data (ADMIN_* in .env):\n - " + errors.join("\n - "));
    process.exit(1);
  }

  await connectDB(env.mongoUri);
  const secret = generateSecret();
  const mfa = { mfaEnabled: true, mfaSecret: encrypt(secret), mfaLastStep: -1 };
  const existing = await User.findOne({ $or: [{ username: data.username }, { email: data.email }] });

  if (existing && existing.role !== "admin") {
    console.error("This username or e-mail belongs to a player account.");
    process.exitCode = 1;
  } else {
    if (existing) {
      await User.updateOne({ _id: existing._id }, mfa);
      console.log(`Admin "${existing.username}": new MFA secret.`);
    } else {
      await User.create({ username: data.username, email: data.email, passwordHash: await hashPassword(data.password), role: "admin", ...mfa });
      console.log(`Admin "${data.username}" created.`);
    }
    console.log("\nAdd this account to an authenticator app (Google Authenticator, Aegis, FreeOTP…):");
    console.log(`  key : ${secret}`);
    console.log(`  or  : ${otpauthUri(secret, data.username)}`);
    console.log("Shown only once: the database keeps it encrypted.");
  }
  await disconnectDB();
})().catch(async (err) => {
  console.error("Failed:", err.message);
  await disconnectDB();
  process.exit(1);
});
