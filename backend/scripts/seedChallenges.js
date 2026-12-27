// Imports the challenges into MongoDB (flags hashed): npm run seed
const fs = require("node:fs");
const path = require("node:path");
const env = require("../src/config/env");
const { connectDB, disconnectDB } = require("../src/config/db");
const Challenge = require("../src/models/Challenge");
const { hashFlag } = require("../src/services/flag.service");

const DEMO_FILE = path.join(__dirname, "../db/demo-challenges.json");
const CHALLENGES_DIR = path.join(__dirname, "../../challenges");

function readChallenges() {
  const list = [];
  if (fs.existsSync(DEMO_FILE)) list.push(...JSON.parse(fs.readFileSync(DEMO_FILE, "utf8")));

  if (!fs.existsSync(CHALLENGES_DIR)) return list;
  for (const category of fs.readdirSync(CHALLENGES_DIR)) {
    const categoryDir = path.join(CHALLENGES_DIR, category);
    if (category.startsWith("_") || !fs.statSync(categoryDir).isDirectory()) continue;
    for (const slug of fs.readdirSync(categoryDir)) {
      const file = path.join(categoryDir, slug, "challenge.json");
      if (!fs.existsSync(file)) continue;
      const challenge = JSON.parse(fs.readFileSync(file, "utf8"));
      const md = path.join(categoryDir, slug, "description.md");
      if (fs.existsSync(md)) challenge.description = fs.readFileSync(md, "utf8");
      list.push(challenge);
    }
  }
  return list;
}

async function main() {
  const challenges = readChallenges();
  await connectDB(env.mongoUri);

  let created = 0;
  let updated = 0;
  for (const { flag, ...data } of challenges) {
    if (typeof flag !== "string" || !/^ISEP\{.+\}$/.test(flag)) {
      throw new Error(`Challenge "${data.slug}": missing or invalid flag`);
    }
    const doc = (await Challenge.findOne({ slug: data.slug })) ?? new Challenge();
    const isNew = doc.isNew;
    doc.set({ ...data, flagHash: hashFlag(flag) });
    await doc.save();
    if (isNew) created++;
    else updated++;
  }

  const slugs = new Set(challenges.map((c) => c.slug));
  for (const c of challenges) {
    if (c.requires && !slugs.has(c.requires)) console.warn(`Warning: "${c.slug}" requires unknown "${c.requires}"`);
  }

  console.log(`Challenges: ${created} created, ${updated} updated (flags stored as HMAC hashes only).`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await disconnectDB();
  process.exit(1);
});
