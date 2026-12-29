import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";

const runtimeRequire = createRequire(import.meta.url);
const { NextRequest } = runtimeRequire("next/server");
const ORIGIN = "http://localhost:3000";
const STAFF = ["Race-staff", "Photographer", "Coordinator", "Volunteer"];
const ALLOWED = ["User", "Organizer"];

/** Loads a source file with its "@/" and "./" imports, against a fake backend. */
function loader(fetch) {
  const cache = new Map();
  const context = vm.createContext({
    fetch, process: { env: { NODE_ENV: "test", BACKEND_API_URL: "http://backend.test" } },
    console, URL, Headers, Response, AbortSignal, Buffer, TextDecoder, Uint8Array, atob, Error,
  });
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const exports = {};
    cache.set(file, exports);
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const require = (name) => {
      if (!name.startsWith("@/") && !name.startsWith(".")) return runtimeRequire(name);
      const base = name.startsWith("@/") ? path.join("src", name.slice(2)) : path.join(path.dirname(file), name);
      return load(base + ".ts");
    };
    vm.runInContext(`(function (exports, require) {${code}\n})`, context)(exports, require);
    return exports;
  }
  return load;
}

function jwt(role) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return [part({ alg: "HS256" }), part({ sub: "u1", role, exp: Math.floor(Date.now() / 1000) + 3600 }), "sig"].join(".");
}

/** tokenRole: role when the JWT was issued; role: the current role in IAM. */
function setup(role, tokenRole = role) {
  const token = jwt(tokenRole);
  const calls = [];
  const load = loader(async (url) => {
    const { pathname } = new URL(url);
    calls.push(pathname);
    if (pathname === "/api/v1/iam/auth/login") return Response.json({ accessToken: token });
    if (pathname === "/api/v1/iam/me") return Response.json({ id: "u1", roleName: role });
    return Response.json({ ok: true });
  });
  const bff = load("src/app/api/backend/[...path]/route.ts");
  const call = (method, target, signedIn = true) => bff[method](
    new NextRequest(`${ORIGIN}/api/backend${target}`, {
      method,
      headers: { origin: ORIGIN, ...(signedIn ? { cookie: `raceday_user_session=${token}` } : {}) },
      ...(method === "POST" ? { body: "{}" } : {}),
    }),
    { params: Promise.resolve({ path: target.slice(1).split("/") }) },
  );
  const visit = (target) => load("src/proxy.ts").proxy(
    new NextRequest(ORIGIN + target, { headers: { cookie: `raceday_user_session=${token}` } }),
  );
  return { call, visit, calls };
}
const sessionCookie = (response) => response.headers.getSetCookie().find((c) => c.startsWith("raceday_user_session="));

for (const role of STAFF) {
  test(`${role} cannot sign in and gets no session`, async () => {
    const response = await setup(role).call("POST", "/api/v1/iam/auth/login", false);
    assert.equal(response.status, 403);
    const body = await response.json();
    assert.equal(body.code, "STAFF_ACCOUNT_BLOCKED");
    assert.match(body.message, /trang vận hành/);
    assert.match(sessionCookie(response), /^raceday_user_session=;.*Max-Age=0/);
  });

  test(`an open ${role} session ends on the next API call without reaching the backend`, async () => {
    const { call, calls } = setup(role);
    for (const [method, target] of [["GET", "/api/v1/iam/me"], ["POST", "/api/v1/event/check-in"]]) {
      const response = await call(method, target);
      assert.equal(response.status, 401);
      assert.match(sessionCookie(response), /Max-Age=0/);
    }
    assert.deepEqual(calls, []);
  });

  test(`${role} is sent from a private page to login, and can open the login page`, async () => {
    const { visit } = setup(role);
    const response = await visit("/profile");
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location")).pathname, "/login");
    assert.equal((await visit("/login")).status, 200);
  });
}

test("a role changed to staff after sign-in ends the session at /me", async () => {
  const response = await setup("Photographer", "User").call("GET", "/api/v1/iam/me");
  assert.equal(response.status, 401);
  assert.match(sessionCookie(response), /Max-Age=0/);
});

for (const role of ALLOWED) {
  test(`${role} still signs in and uses UserWeb`, async () => {
    const { call, visit } = setup(role);
    const login = await call("POST", "/api/v1/iam/auth/login", false);
    assert.equal(login.status, 200);
    assert.match(sessionCookie(login), /^raceday_user_session=ey/);
    const me = await call("GET", "/api/v1/iam/me");
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), { id: "u1", roleName: role });
    assert.equal((await call("POST", "/api/v1/event/check-in")).status, 200);
    assert.equal((await visit("/profile")).status, 200);
  });
}
