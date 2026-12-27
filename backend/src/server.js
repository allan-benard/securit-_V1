// Entry point: checks the config, connects to MongoDB, starts the server.
const env = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const log = require("./utils/logger");

for (const event of ["uncaughtException", "unhandledRejection"]) {
  process.on(event, (err) => {
    log.error("server.crash", { event, error: err?.message ?? String(err) });
    process.exit(1);
  });
}

async function start() {
  try {
    await connectDB(env.mongoUri);
  } catch (err) {
    console.error("Cannot connect to MongoDB. Is the container running? (docker compose up -d mongo)");
    console.error(`Reason: ${err.name}`);
    process.exit(1);
  }

  const app = require("./app");
  const server = app.listen(env.port, env.host, () => {
    console.log(`API listening on http://${env.host}:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down…`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start();
