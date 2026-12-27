// Express app: security middlewares and routes, all under /api.
const express = require("express");
const helmet = require("helmet");
const env = require("./config/env");
const { globalLimiter } = require("./middleware/rateLimit");
const { csrfProtection } = require("./middleware/csrf");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { isDBConnected } = require("./config/db");
const { sessionMiddleware } = require("./config/session");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.trustProxy ? 1 : false);

app.use(
  helmet({
    contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    frameguard: { action: "deny" },
  }),
);

app.use("/api", globalLimiter);

app.use(csrfProtection(env.allowedOrigins));

app.use(express.json({ limit: "10kb" }));

app.use(sessionMiddleware());

app.get("/api/health", (req, res) => {
  const database = isDBConnected() ? "up" : "down";
  res.status(database === "up" ? 200 : 503).json({ status: database === "up" ? "ok" : "degraded", database });
});

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/challenges", require("./routes/challenges.routes"));
app.use("/api/teams", require("./routes/teams.routes"));
app.use("/api/scoreboard", require("./routes/scoreboard.routes"));
app.use("/api/admin", require("./routes/admin.routes"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
