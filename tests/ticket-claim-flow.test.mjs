import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

// Run after npm run build. All API requests go to this local fixture, never to real email/payment services.
test("ticket invitations continue through the shared authentication forms", { timeout: 240_000 }, async (t) => {
  const token = "a".repeat(32) + "." + "b".repeat(64);
  const calls = [];
  let account = "new";
  let fullName = "Nguyễn Văn An";
  let phone = "0901234567";
  const sessions = new Map();
  const backend = createServer(async (request, response) => {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    const path = new URL(request.url, "http://localhost").pathname;
    const user = sessions.get(request.headers.authorization);
    calls.push({ path, body, user });
    const send = (data, status = 200) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(data));
    };
    if (path === "/api/v1/iam/me") return user ? send(user) : send({}, 401);
    if (path === "/api/v1/event/notifications/me") return send({ unreadCount: 0, totalCount: 0, page: 1, pageSize: 20, items: [] });
    if (path.endsWith("/ticket-claims/context")) {
      if (body.token !== token) return send({ message: "Link nhận vé đã hết hạn." }, 400);
      return send({ email: "runner@example.com", fullName, phone, account });
    }
    if (path.endsWith("/ticket-claims/register")) {
      fullName = body.fullName;
      phone = body.phone;
      account = "pending";
      return send({});
    }
    if (path.endsWith("/auth/verify-email")) {
      account = "existing";
      return send({});
    }
    if (path.endsWith("/auth/login")) {
      const user = {
        id: body.username === "other" ? "other" : "runner",
        email: body.username === "other" ? "other@example.com" : "runner@example.com",
        username: body.username, fullName, roleName: "User",
      };
      const accessToken = "fixture." + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: user.id })).toString("base64url") + ".fixture";
      sessions.set("Bearer " + accessToken, user);
      return send({ accessToken });
    }
    if (path.endsWith("/ticket-claims/accept")) {
      if (user?.email !== "runner@example.com") return send({ message: "Sai tài khoản." }, 400);
      return send({ registrationId: "ticket-1" });
    }
    if (path === "/api/v1/event/registrations/ticket-1") return send({
      id: "ticket-1", eventId: "event-1", distanceId: "distance-1",
      fullName: "Tên trên vé", email: "runner@example.com", phone: "0901234567",
      status: "pending_approval", requiresTicketClaim: true, price: 100000,
    });
    if (path === "/api/v1/event/event-1") return send({ id: "event-1", name: "Giải chạy thử", distances: [] });
    return send([]);
  });
  backend.listen(0, "127.0.0.1");
  await once(backend, "listening");
  const reservation = createServer();
  reservation.listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const origin = "http://localhost:" + port;
  let output = "";
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    windowsHide: true,
    env: { ...process.env, BACKEND_API_URL: "http://127.0.0.1:" + backend.address().port, AUTH_APP_ORIGIN: origin },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => { output += chunk; });
  server.stderr.on("data", (chunk) => { output += chunk; });
  let browser;
  const artifacts = await mkdtemp(join(tmpdir(), "raceday-ticket-claim-"));
  try {
    let ready = false;
    for (let i = 0; i < 150; i++) {
      if (server.exitCode !== null) throw new Error(output);
      try { ready = (await fetch(origin + "/login")).ok; } catch {}
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    assert(ready, output);
    browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || "msedge", headless: true });
    const newPage = async () => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      await page.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      return { context, page };
    };
    const login = async (page, username = "runner") => {
      await page.locator("#login-username").fill(username);
      await page.locator("#login-password").fill("Password123!");
      await page.locator("#btn-login-submit").click();
    };

    await t.test("new recipient gets editable prefill, locked email, OTP, login and automatic ticket acceptance", async () => {
      account = "new";
      fullName = "Nguyễn Văn An";
      phone = "0901234567";
      calls.length = 0;
      const { context, page } = await newPage();
      try {
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(origin + "/claim-ticket#" + token);
        await expect(page).toHaveURL(origin + "/register?claim=1");
        await expect(page.locator("#reg-fullname")).toHaveValue(fullName);
        await expect(page.locator("#reg-phone")).toHaveValue(phone);
        await expect(page.locator("#reg-email")).toHaveValue("runner@example.com");
        await expect(page.locator("#reg-email")).toHaveAttribute("readonly", "");
        for (const width of [375, 768, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "form overflows at " + width);
          await page.screenshot({ path: join(artifacts, "register-" + width + ".png"), fullPage: true });
        }
        await page.locator("#reg-fullname").fill("Tên đã chỉnh sửa");
        await page.locator("#reg-phone").fill("");
        await page.locator("#reg-username").fill("runner");
        await page.locator("#reg-password").fill("Password123!");
        await page.locator("#reg-confirm-password").fill("Different123!");
        await page.locator("#btn-register-submit").click();
        await expect(page.locator("#reg-confirm-password-error")).toBeVisible();
        assert(!calls.some((c) => c.path.endsWith("/ticket-claims/register")));
        await page.locator("#reg-confirm-password").fill("Password123!");
        await page.locator("#btn-register-submit").click();
        await expect(page).toHaveURL(origin + "/verify-email?claim=1");
        assert.deepEqual(calls.find((c) => c.path.endsWith("/ticket-claims/register")).body, {
          token, username: "runner", password: "Password123!", fullName: "Tên đã chỉnh sửa", phone: "",
        });
        await expect(page.getByTitle("Đổi địa chỉ email")).toHaveCount(0);
        await page.reload();
        await expect(page.getByText("runner@example.com", { exact: true })).toBeVisible();
        for (let i = 0; i < 6; i++) await page.getByLabel("Digit " + (i + 1) + " of 6").fill(String(i + 1));
        await expect(page).toHaveURL(origin + "/login?from=%2Fclaim-ticket");
        await login(page);
        await expect(page).toHaveURL(origin + "/my-registrations/ticket-1");
        await expect(page.getByRole("heading", { name: "Đang chờ BTC duyệt", exact: true })).toBeVisible();
        assert(calls.some((c) => c.path.endsWith("/ticket-claims/accept") && c.user?.email === "runner@example.com"));
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    });

    await t.test("pending account verifies without recreating credentials", async () => {
      account = "pending";
      calls.length = 0;
      const { context, page } = await newPage();
      try {
        await page.goto(origin + "/claim-ticket#" + token);
        await expect(page).toHaveURL(origin + "/verify-email?claim=1");
        for (let i = 0; i < 6; i++) await page.getByLabel("Digit " + (i + 1) + " of 6").fill(String(i + 1));
        await expect(page).toHaveURL(origin + "/login?from=%2Fclaim-ticket");
        assert(!calls.some((c) => c.path.endsWith("/ticket-claims/register")));
      } finally { await context.close(); }
    });

    await t.test("wrong account is blocked and switching account retains the invitation", async () => {
      account = "existing";
      const { context, page } = await newPage();
      try {
        await page.goto(origin + "/login");
        await login(page, "other");
        await expect(page).toHaveURL(origin + "/");
        calls.length = 0;
        await page.goto(origin + "/claim-ticket#" + token);
        await expect(page.getByText("Bạn đang đăng nhập bằng email khác.", { exact: false })).toBeVisible();
        assert(!calls.some((c) => c.path.endsWith("/ticket-claims/accept")));
        await page.getByRole("button", { name: "Đổi tài khoản" }).click();
        await expect(page).toHaveURL(origin + "/login?from=%2Fclaim-ticket");
        await login(page);
        await expect(page).toHaveURL(origin + "/my-registrations/ticket-1");
      } finally { await context.close(); }
    });

    await t.test("locked and expired invitations do not offer signup or acceptance", async () => {
      account = "locked";
      const { context, page } = await newPage();
      try {
        calls.length = 0;
        await page.goto(origin + "/claim-ticket#" + token);
        await expect(page.getByText("Tài khoản đang bị khóa.", { exact: false })).toBeVisible();
        await page.goto(origin + "/claim-ticket#" + "c".repeat(32) + "." + "d".repeat(64));
        await expect(page.locator("p[role=alert]")).toContainText("hết hạn");
        assert(!calls.some((c) => /ticket-claims\/(accept|register)$/.test(c.path)));
      } finally { await context.close(); }
    });

    await t.test("ordinary signup remains empty and editable", async () => {
      const { context, page } = await newPage();
      try {
        await page.goto(origin + "/register");
        await expect(page.locator("#reg-email")).toHaveValue("");
        assert.equal(await page.locator("#reg-email").getAttribute("readonly"), null);
        await page.locator("#reg-email").fill("normal@example.com");
        await expect(page.locator("#reg-email")).toHaveValue("normal@example.com");
      } finally { await context.close(); }
    });
    console.log("Screenshots: " + artifacts);
  } finally {
    await browser?.close();
    server.kill();
    backend.closeAllConnections();
    await new Promise((resolve) => backend.close(resolve));
  }
});

