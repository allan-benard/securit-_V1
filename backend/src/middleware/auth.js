// Access control: logged-in check and role permissions.
const User = require("../models/User");
const ac = require("../config/roles");
const log = require("../utils/logger");

function loginRequired({ logRefusal }) {
  return async (req, res, next) => {
    const userId = req.session?.userId;
    if (!userId) {
      if (logRefusal) log.warn("access.unauthenticated", log.from(req));
      return res.status(401).json({ error: "You must be logged in." });
    }
    if (!req.session.loginAt || Date.now() - req.session.loginAt > req.session.maxLifetime) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: "Session expired. Log in again." });
    }

    const user = await User.findById(userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: "You must be logged in." });
    }
    req.user = user;
    next();
  };
}

const allowIfLoggedin = loginRequired({ logRefusal: true });

const checkLoggedin = loginRequired({ logRefusal: false });

function grantAccess(action, resource) {
  return (req, res, next) => {
    if (req.user.role === "admin" && !req.user.mfaEnabled) {
      log.alert("access.admin_without_mfa", log.from(req));
      return res.status(403).json({ error: "Access denied." });
    }
    const permission = ac.can(req.user.role)[action](resource);
    if (!permission.granted) {
      log.warn("access.denied", { ...log.from(req), role: req.user.role, action, resource });
      return res.status(403).json({ error: "Access denied." });
    }
    next();
  };
}

module.exports = { allowIfLoggedin, checkLoggedin, grantAccess };
