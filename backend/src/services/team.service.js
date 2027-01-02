// Team rules: invite codes, team size, create / join.
const crypto = require("node:crypto");
const Team = require("../models/Team");
const User = require("../models/User");

const MAX_MEMBERS = 6;
const TEAM_NAME_REGEX = /^[\w .-]{3,30}$/;
const INVITE_REGEX = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateInviteCode() {
  let code = "";
  for (let i = 0; i < 8; i++) code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

class TeamError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function prepareTeamChoice({ teamMode, teamName, inviteCode }) {
  if (teamMode === "create") {
    const name = typeof teamName === "string" ? teamName.trim() : "";
    if (!TEAM_NAME_REGEX.test(name)) throw new TeamError(400, "Team name: 3 to 30 characters (letters, digits, spaces, . _ -).");
    if (await Team.exists({ name })) throw new TeamError(409, "This team name is already used.");
    return (user) => createTeam(user, name);
  }
  if (teamMode === "join") {
    const code = typeof inviteCode === "string" ? inviteCode.trim().toUpperCase() : "";
    const team = INVITE_REGEX.test(code) ? await Team.findOne({ inviteCode: code }) : null;
    if (!team) throw new TeamError(404, "Invalid invite code.");
    if ((await User.countDocuments({ team: team._id })) >= MAX_MEMBERS) {
      throw new TeamError(409, `This team is full (${MAX_MEMBERS} members max).`);
    }
    return (user) => joinTeam(user, code);
  }
  throw new TeamError(400, "Choose to create or to join a team.");
}

async function createTeam(user, name) {
  if (user.team) throw new TeamError(409, "You are already in a team.");
  let team;
  try {
    team = await Team.create({ name, inviteCode: generateInviteCode() });
  } catch (err) {
    if (err.code === 11000) throw new TeamError(409, "This team name is already used.");
    throw err;
  }
  user.team = team._id;
  await user.save();
  return team;
}

async function joinTeam(user, code) {
  if (user.team) throw new TeamError(409, "You are already in a team.");
  const team = await Team.findOne({ inviteCode: code });
  if (!team) throw new TeamError(404, "Invalid invite code.");
  if ((await User.countDocuments({ team: team._id })) >= MAX_MEMBERS) {
    throw new TeamError(409, `This team is full (${MAX_MEMBERS} members max).`);
  }
  user.team = team._id;
  await user.save();
  if ((await User.countDocuments({ team: team._id })) > MAX_MEMBERS) {
    user.team = null;
    await user.save();
    throw new TeamError(409, `This team is full (${MAX_MEMBERS} members max).`);
  }
  return team;
}

module.exports = { prepareTeamChoice, createTeam, joinTeam, TeamError, TEAM_NAME_REGEX, INVITE_REGEX, MAX_MEMBERS, generateInviteCode };
