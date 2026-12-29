import { proxyDiagnostics } from "./diagnostics";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, LEGACY_COOKIES, backendOrigin, cookieOptions, clearSession, sameOriginMutation, verifiedUser } from "@/lib/server-auth";
import { STAFF_BLOCKED_CODE, STAFF_BLOCKED_MESSAGE, isStaffRole, isStaffToken } from "@/lib/staff-account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };

function staffBlocked(status: 401 | 403) {
  const response = NextResponse.json({ code: STAFF_BLOCKED_CODE, message: STAFF_BLOCKED_MESSAGE }, { status });
  response.headers.set("Cache-Control", "no-store");
  clearSession(response);
  return response;
}

async function forward(request: NextRequest, context: Context) {
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !sameOriginMutation(request)) {
    return NextResponse.json({ message: "Invalid request origin" }, { status: 403 });
  }
  const { path } = await context.params;
  if (path.some((segment) => !segment || segment === "." || segment === ".." || /[\\/:%?#]/.test(segment))) {
    return NextResponse.json({ message: "Invalid API path" }, { status: 400 });
  }
  const endpoint = "/" + path.join("/");
  if (!(endpoint.startsWith("/api/v1/") || endpoint.startsWith("/admin/v1/"))) return NextResponse.json({ message: "Not found" }, { status: 404 });
  const isLogin = endpoint.toLowerCase() === "/api/v1/iam/auth/login";
  const isPositionAlertStream = request.method === "GET" &&
    /^\/api\/v1\/positioning\/events\/[\da-f-]{36}\/alerts$/i.test(endpoint);
  if (isLogin && request.method !== "POST") return new NextResponse(null, { status: 405 });
  const headers = new Headers();
  for (const name of ["content-type", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  // Ends sessions opened before staff accounts were blocked here.
  if (!isLogin && isStaffToken(token)) return staffBlocked(401);
  if (token && !isLogin) headers.set("Authorization", "Bearer " + token);
  const origin = backendOrigin();
  const diagnostics = process.env.NODE_ENV === "development"
    ? proxyDiagnostics(request, endpoint, origin) : null;
  let stage = "request-body";
  let upstreamStatus: number | null = null;
  function finish(response: NextResponse, error?: unknown) {
    if (diagnostics) {
      response.headers.set("X-Request-ID", diagnostics.requestId);
      diagnostics.log(stage, upstreamStatus, response.status, error);
    }
    return response;
  }

  try {
    const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
    stage = "upstream-fetch";
    const upstream = await fetch(origin + endpoint + request.nextUrl.search, {
      method: request.method, headers, cache: "no-store", redirect: "manual", body,
      signal: isPositionAlertStream ? request.signal : AbortSignal.timeout(60000),
    });
    upstreamStatus = upstream.status;
    stage = "upstream-headers";
    if (isLogin && upstream.ok) {
      stage = "login-body";
      const result = await upstream.json();
      stage = "login-verification";
      const account = result.accessToken ? await verifiedUser(result.accessToken) : null;
      if (!account) {
        return finish(NextResponse.json({ message: "Unable to establish authenticated session" }, { status: 401 }));
      }
      if (isStaffRole(account.roleName)) return finish(staffBlocked(403));
      // The backend has validated this JWT. Only its expiration is read here.
      const payload = JSON.parse(Buffer.from(result.accessToken.split(".")[1], "base64url").toString("utf8"));
      if (!Number.isFinite(payload.exp) || payload.exp * 1000 <= Date.now()) {
        return finish(NextResponse.json({ message: "Session expired" }, { status: 401 }));
      }
      const response = NextResponse.json({ mustChangePassword: Boolean(result.mustChangePassword) });
      response.cookies.set(SESSION_COOKIE, result.accessToken, { ...cookieOptions, expires: new Date(payload.exp * 1000) });
      for (const name of LEGACY_COOKIES) response.cookies.set(name, "", { path: "/", maxAge: 0 });
      response.headers.set("Cache-Control", "no-store");
      return finish(response);
    }
    // Do not forward gateway redirects or cookies to the browser.
    if (upstream.status >= 300 && upstream.status < 400) {
      stage = "upstream-redirect";
      return finish(NextResponse.json({ message: "Unexpected API redirect" }, { status: 502 }));
    }
    // The role may have changed to staff after this token was issued.
    if (request.method === "GET" && endpoint.toLowerCase() === "/api/v1/iam/me" && upstream.ok) {
      stage = "profile-body";
      const profile = await upstream.json();
      if (isStaffRole(profile?.roleName)) return finish(staffBlocked(401));
      return finish(NextResponse.json(profile, { headers: { "Cache-Control": "no-store" } }));
    }
    const responseBody = diagnostics && upstream.body && !isPositionAlertStream
      ? diagnostics.observe(upstream.body, upstream.status) : upstream.body;
    const response = new NextResponse(responseBody, { status: upstream.status, headers: { "Cache-Control": "no-store" } });
    if (isPositionAlertStream) response.headers.set("X-Accel-Buffering", "no");
    for (const name of ["content-type", "content-disposition"]) {
      const value = upstream.headers.get(name);
      if (value) response.headers.set(name, value);
    }
    if (upstream.status === 401 && !isLogin) clearSession(response);
    return finish(response);
  } catch (error) {
    if (request.signal.aborted && (error === request.signal.reason ||
        (error instanceof Error && error.name === "AbortError"))) {
      return finish(new NextResponse(null, { status: 499 }), error);
    }
    return finish(NextResponse.json({ message: "Backend temporarily unavailable" }, { status: 502 }), error);
  }
}
export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE, forward as HEAD };
