// Admin features.
const User = require("../models/User");
const log = require("../utils/logger");

async function listUsers(req, res) {
  log.info("admin.users.list", log.from(req));
  const users = await User.find({}, "username email role team createdAt").sort({ createdAt: 1 }).lean();
  res.json(users);
}

module.exports = { listUsers };
