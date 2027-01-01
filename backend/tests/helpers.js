// Test helpers (require first): test secrets, mini server, log capture.
process.env.SESSION_SECRET ||= "test-session-secret-0123456789abcdef0123456789";
process.env.FLAG_SECRET ||= "test-flag-secret-0123456789abcdef0123456789abcd";
process.env.MFA_KEY ||= "test-mfa-key-0123456789abcdef0123456789abcdef0123";
process.env.MONGO_APP_USERNAME ||= "test";
process.env.MONGO_APP_PASSWORD ||= "test";

const { once } = require("node:events");

async function serve(app) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function captureLogs(t) {
  const lines = [];
  const keep = (...args) => lines.push(args.join(" "));
  t.mock.method(console, "log", keep);
  t.mock.method(console, "error", keep);
  return {
    lines,
    events: () => lines.filter((l) => l.startsWith("{")).map((l) => JSON.parse(l)),
  };
}

module.exports = { serve, captureLogs };
