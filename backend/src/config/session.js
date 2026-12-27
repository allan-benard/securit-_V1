// Server-side sessions stored in MongoDB, hardened cookie.
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const mongoose = require("mongoose");
const env = require("./env");

const ONE_HOUR = 60 * 60 * 1000;
const COOKIE_NAME = env.isProduction ? "__Host-sid" : "sid";

function sessionMiddleware() {
  return session({
    name: COOKIE_NAME,
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store: MongoStore.create({
      client: mongoose.connection.getClient(),
      collectionName: "sessions",
      ttl: ONE_HOUR / 1000,
    }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.isProduction,
      maxAge: ONE_HOUR,
    },
  });
}

module.exports = { sessionMiddleware, ONE_HOUR, COOKIE_NAME };
