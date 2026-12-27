// End-to-end tests: two players on the real platform.
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const DEMO = JSON.parse(fs.readFileSync(path.join(__dirname, "../../backend/db/demo-challenges.json"), "utf8"));
const FLAG = DEMO.find((c) => c.slug === "cookie-monster").flag;
const RUN = Date.now().toString(36).slice(-5);
const OWNER = `t_e2e_${RUN}a`;
const MATE = `t_e2e_${RUN}b`;
const TEAM = `t_e2e_${RUN}`;
const PASSWORD = "correct horse battery staple";

test.describe.configure({ mode: "serial" });

let inviteCode;

test.beforeEach(async ({ page }) => {
  page.problems = [];
  page.on("pageerror", (err) => page.problems.push(`page error: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Content Security Policy|Refused to/i.test(msg.text())) page.problems.push(msg.text());
  });
});
test.afterEach(async ({ page }) => {
  expect(page.problems, "console problems").toEqual([]);
});

async function register(page, username, team) {
  await page.goto("/register");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("E-mail").fill(`${username}@test.local`);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  if (team.create) {
    await page.getByLabel("Team name").fill(team.create);
  } else {
    await page.getByText("Join a team").click();
    await page.getByLabel("Invite code").fill(team.join);
  }
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login\?registered=1$/);
  await expect(page.getByText("Account created. Log in to start.")).toBeVisible();
}

async function login(page, username, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("HTTP is redirected to HTTPS, with the security headers", async ({ page, request }) => {
  const res = await request.get("http://localhost/scoreboard", { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toBe("https://localhost/scoreboard");

  const home = await page.goto("/");
  const headers = home.headers();
  expect(headers["strict-transport-security"]).toContain("max-age=31536000");
  expect(headers["content-security-policy"]).toContain("script-src 'self'");
  expect(headers["x-frame-options"]).toBe("DENY");
  await expect(page.getByRole("heading", { name: "ISEP CTF Arena" })).toBeVisible();
});

test("anonymous visitor: the dashboard sends to the login page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("player 1 registers and creates a team", async ({ page }) => {
  await register(page, OWNER, { create: TEAM });
});

test("wrong password: generic message, no session", async ({ page }) => {
  await login(page, OWNER, "not the right password");
  await expect(page.getByText("Invalid username or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("player 1 logs in and sees his team and invite code", async ({ page, context }) => {
  await login(page, OWNER);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: `Welcome back, ${OWNER}` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `My team: ${TEAM}` })).toBeVisible();
  inviteCode = (await page.locator(".invite").textContent()).trim();
  expect(inviteCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const cookie = (await context.cookies()).find((c) => c.name === "__Host-sid");
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.secure).toBe(true);
  expect(cookie.sameSite).toBe("Lax");
  expect(await page.evaluate(() => document.cookie)).not.toContain("sid");
});

test("player 1 buys a hint, then solves a challenge", async ({ page }) => {
  await login(page, OWNER);
  await page.goto("/challenges/cookie-monster");
  await expect(page.getByRole("heading", { name: "Cookie Monster" })).toBeVisible();

  await page.getByText("Hint 1").click();
  await page.getByRole("button", { name: "Unlock hint" }).click();
  await page.getByRole("button", { name: "Unlock for 10 points" }).click();
  await expect(page.getByText("developer tools")).toBeVisible();

  const flagInput = page.getByPlaceholder("ISEP{...}");
  await flagInput.fill("ISEP{wrong_guess}");
  await page.getByRole("button", { name: "Submit flag" }).click();
  await expect(page.getByText("Wrong flag. Check it and try again.")).toBeVisible();

  await flagInput.fill(FLAG);
  await page.getByRole("button", { name: "Submit flag" }).click();
  await expect(page.getByText("Flag accepted. +100 points.")).toBeVisible();
});

test("the scoreboard shows the team with 100 − 10 = 90 points", async ({ page }) => {
  await page.goto("/scoreboard");
  const row = page.getByRole("row").filter({ hasText: TEAM });
  await expect(row).toContainText("90");
});

test("player 2 joins the team with the invite code and sees the solve", async ({ page }) => {
  await register(page, MATE, { join: inviteCode.toLowerCase() });
  await login(page, MATE);
  await expect(page.getByRole("heading", { name: `My team: ${TEAM}` })).toBeVisible();
  await expect(page.getByRole("list", { name: "Members" })).toContainText(OWNER);
  await expect(page.getByRole("link", { name: "Cookie Monster" })).toBeVisible();

  await page.goto("/challenges/cookie-monster");
  await expect(page.getByText("Your team already solved this challenge.")).toBeVisible();
});

test("flag brute force: the server blocks the 6th attempt", async ({ page }) => {
  await login(page, MATE);
  await page.goto("/challenges/robots-know-best");
  const flagInput = page.getByPlaceholder("ISEP{...}");
  for (let i = 0; i < 5; i++) {
    await flagInput.fill(`ISEP{guess_${i}}`);
    await page.getByRole("button", { name: "Submit flag" }).click();
    await expect(page.getByText("Wrong flag. Check it and try again.")).toBeVisible();
  }
  await flagInput.fill("ISEP{guess_5}");
  await page.getByRole("button", { name: "Submit flag" }).click();
  await expect(page.getByText(/Too many attempts\. Try again in \d+ s\./)).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit flag" })).toBeDisabled();
});

test("logout destroys the session", async ({ page }) => {
  await login(page, MATE);
  await page.getByRole("button", { name: `Account menu for ${MATE}` }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("XSS: a script typed in the search is shown as text, never run", async ({ page }) => {
  let dialog = false;
  page.on("dialog", async (d) => {
    dialog = true;
    await d.dismiss();
  });
  await page.goto("/challenges");
  await page.getByLabel("Search challenges").fill('<img src=x onerror="alert(1)">');
  await expect(page.getByText('No challenge matches “<img src=x onerror="alert(1)">”')).toBeVisible();
  expect(dialog).toBe(false);
});
