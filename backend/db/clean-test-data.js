// Deletes the test accounts and teams (names starting with t_) and their data.
const users = db.users.find({ username: /^t_/ }, { _id: 1 }).toArray().map((u) => u._id);
const teams = db.teams.find({ name: /^t_/ }, { _id: 1 }).toArray().map((t) => t._id);
printjson({
  solves: db.solves.deleteMany({ $or: [{ team: { $in: teams } }, { user: { $in: users } }] }).deletedCount,
  hints: db.hintunlocks.deleteMany({ $or: [{ team: { $in: teams } }, { user: { $in: users } }] }).deletedCount,
  teams: db.teams.deleteMany({ _id: { $in: teams } }).deletedCount,
  users: db.users.deleteMany({ _id: { $in: users } }).deletedCount,
});
