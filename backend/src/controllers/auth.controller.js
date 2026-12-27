// Registration, login (+ admin MFA), logout, profile.
const User = require("../models/User");
const Team = require("../models/Team");
const { hashPassword, verifyPassword, dummyHashPromise } = require("../services/password.service");
const { validateRegistration, validateLogin } = require("../utils/validation");
const { prepareTeamChoice, TeamError } = require("../services/team.service");
const log = require("../utils/logger");
const { ONE_HOUR, COOKIE_NAME } = require("../config/session");
const { verifyTotp, decrypt } = require("../services/mfa.service");
const mongoose = require("mongoose");

const LOGIN_ERROR = "Invalid username or password.";
const REMEMBER_ME = 7 * 24 * ONE_HOUR;
const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION = 15 * 60 * 1000;
const MAX_SESSION = 12 * ONE_HOUR;
const MAX_SESSION_REMEMBER = REMEMBER_ME;
const MFA_DELAY = 5 * 60 * 1000;

async function recordFailedLogin(user, req) {
  const updated = await User.findByIdAndUpdate(user._id, { $inc: { failedLogins: 1 } }, { returnDocument: "after" }).select("+failedLogins");
  if (updated.failedLogins >= MAX_FAILED_LOGINS) {
    await User.updateOne({ _id: user._id }, { failedLogins: 0, lockUntil: new Date(Date.now() + LOCK_DURATION) });
    log.alert("auth.account.locked", { ip: req.ip, username: user.username, minutes: LOCK_DURATION / 60000 });
  }
}

async function register(req, res) {
  const { errors, data } = validateRegistration(req.body);
  if (errors.length > 0) return res.status(400).json({ error: errors[0], errors });

  let applyTeam = null;
  if (req.body.teamMode !== undefined) {
    try {
      applyTeam = await prepareTeamChoice(req.body);
    } catch (err) {
      if (err instanceof TeamError) return res.status(err.status).json({ error: err.message });
      throw err;
    }
  }

  const existing = await User.findOne({ $or: [{ username: data.username }, { email: data.email }] });
  if (existing) {
    log.warn("auth.register.duplicate", { ip: req.ip, username: data.username });
    return res.status(409).json({ error: "This username or e-mail address is already used." });
  }

  let user;
  try {
    user = await User.create({
      username: data.username,
      email: data.email,
      passwordHash: await hashPassword(data.password),
      role: "user",
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "This username or e-mail address is already used." });
    }
    throw err;
  }

  log.info("auth.register.success", { ip: req.ip, username: user.username });
  if (applyTeam) {
    try {
      await applyTeam(user);
    } catch (err) {
      if (err instanceof TeamError) return res.status(201).json({ ok: true, teamError: err.message });
      throw err;
    }
  }
  res.status(201).json({ ok: true });
}

async function login(req, res) {
  const credentials = validateLogin(req.body);
  if (!credentials) {
    log.warn("auth.login.invalid_input", { ip: req.ip });
    return res.status(400).json({ error: LOGIN_ERROR });
  }

  const user = await User.findOne({ username: credentials.username }).select("+passwordHash +failedLogins +lockUntil");
  const valid = await verifyPassword(user ? user.passwordHash : await dummyHashPromise, credentials.password);
  const locked = Boolean(user?.lockUntil && user.lockUntil > new Date());

  if (!user || !valid || locked) {
    const reason = !user ? "unknown_user" : locked ? "account_locked" : "bad_password";
    log.warn("auth.login.failure", { ip: req.ip, username: credentials.username, reason });
    if (user && !valid && !locked) await recordFailedLogin(user, req);
    return res.status(401).json({ error: LOGIN_ERROR });
  }
  if (user.failedLogins > 0 || user.lockUntil) {
    await User.updateOne({ _id: user._id }, { failedLogins: 0, lockUntil: null });
  }

  if (user.role === "admin" && !user.mfaEnabled) {
    log.alert("auth.admin.mfa_missing", { ip: req.ip, username: user.username });
    return res.status(401).json({ error: LOGIN_ERROR });
  }

  if (user.mfaEnabled) {
    return req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: "An internal error occurred." });
      req.session.mfa = { userId: user._id.toString(), at: Date.now(), remember: credentials.remember };
      req.session.save(() => res.json({ mfaRequired: true }));
    });
  }
  openSession(req, res, user, credentials.remember);
}

function openSession(req, res, user, remember, extra = {}) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "An internal error occurred." });
    req.session.userId = user._id.toString();
    req.session.loginAt = Date.now();
    req.session.maxLifetime = remember ? MAX_SESSION_REMEMBER : MAX_SESSION;
    if (remember) req.session.cookie.maxAge = REMEMBER_ME;
    log.info("auth.login.success", { ip: req.ip, username: user.username, remember, ...extra });
    req.session.save(() => res.json({ ok: true }));
  });
}

async function verifyMfa(req, res) {
  const pending = req.session?.mfa;
  if (!pending || Date.now() - pending.at > MFA_DELAY) {
    return res.status(401).json({ error: "Session expired. Log in again." });
  }
  const user = await User.findById(pending.userId).select("+mfaSecret +mfaLastStep +failedLogins +lockUntil");
  if (!user || (user.lockUntil && user.lockUntil > new Date())) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: "Session expired. Log in again." });
  }

  const step = verifyTotp(decrypt(user.mfaSecret), req.body?.code, { lastStep: user.mfaLastStep });
  const saved = step !== null && (await User.updateOne({ _id: user._id, mfaLastStep: mongoose.trusted({ $lt: step }) }, { mfaLastStep: step })).modifiedCount === 1;
  if (!saved) {
    log.warn("auth.mfa.failure", { ip: req.ip, username: user.username });
    await recordFailedLogin(user, req);
    return res.status(401).json({ error: "Invalid code." });
  }
  openSession(req, res, user, pending.remember, { mfa: true });
}

function logout(req, res) {
  if (req.session?.userId) log.info("auth.logout", { ip: req.ip, userId: req.session.userId });
  req.session.destroy(() => {
    res.clearCookie(COOKIE_NAME);
    res.status(204).end();
  });
}

async function me(req, res) {
  const { username, email, role } = req.user;
  const team = req.user.team ? await Team.findById(req.user.team, "name").lean() : null;
  res.json({ username, email, role, team: team ? team.name : null });
}

module.exports = { register, login, verifyMfa, logout, me };
