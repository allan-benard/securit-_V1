// Playwright config: real browser on https://localhost.
const fs = require("node:fs");
const { defineConfig } = require("@playwright/test");

const SYSTEM_CHROMIUM = process.env.CI ? null : ["/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));

module.exports = defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 30000,
  reporter: [["list"], ["html", { open: "never", outputFolder: "report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "https://localhost",
    ignoreHTTPSErrors: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: SYSTEM_CHROMIUM ? { executablePath: SYSTEM_CHROMIUM } : {},
  },
});
